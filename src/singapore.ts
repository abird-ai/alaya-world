import {z} from 'zod';
import {CourtError, slug} from './court.ts';

export const way = z.string().regex(/^way\/[1-9]\d{0,12}$/);
export const node = z.int().positive();
export const identity = {
  schema: z.literal(1), region: z.literal('earth/sg'), destination: slug,
  name: z.string().min(1).max(64).regex(/^[\p{L}\d ·'-]+$/u),
  frame: z.strictObject({id: slug, east: z.int().min(0).max(60000), north: z.int().min(0).max(60000)}),
  mapSha256: z.string().regex(/^[a-f0-9]{64}$/),
};

const credit = '© OpenStreetMap contributors · https://www.openstreetmap.org/copyright';
const license = 'https://opendatacommons.org/licenses/odbl/1-0/';
const coordinate = z.tuple([z.number().min(103.5).max(104.5), z.number().min(1.1).max(1.6)]);
const line = z.array(coordinate).min(2).max(256);
const layer = z.object({
  type: z.literal('FeatureCollection'), name: z.string(), attribution: z.literal(credit),
  license: z.literal(license), timestamp: z.iso.datetime(),
  features: z.array(z.object({
    id: z.string(), type: z.literal('Feature'),
    properties: z.object({version: node, nodes: z.array(node).optional(), highway: z.string().optional(),
      surface: z.string().optional(), landuse: z.string().optional(), amenity: z.string().optional(),
      building: z.string().optional(), 'building:levels': z.string().optional(), 'addr:housenumber': z.string().optional(),
      role: z.string().optional(), height: z.string().optional(), min_height: z.string().optional()}),
    geometry: z.discriminatedUnion('type', [
      z.object({type: z.literal('Point'), coordinates: coordinate}),
      z.object({type: z.literal('LineString'), coordinates: line}),
      z.object({type: z.literal('Polygon'), coordinates: z.tuple([line])}),
    ]),
  })).max(128),
});

const rad = Math.PI / 180, a = 6378137, f = 1 / 298.257223563, e = f * (2 - f);
function meridian(p: number) {
  return a * ((1-e/4-3*e**2/64-5*e**3/256)*p
    - (3*e/8+3*e**2/32+45*e**3/1024)*Math.sin(2*p)
    + (15*e**2/256+45*e**3/1024)*Math.sin(4*p) - 35*e**3/3072*Math.sin(6*p));
}
// EPSG:3414, WGS84 ellipsoid, unit scale. Transverse Mercator series
// restricted to Singapore. Return east, north (not native axis order).
export function svy21([lon, lat]: [number, number]) {
  const p = lat * rad, t = Math.tan(p), T = t*t, C = e/(1-e)*Math.cos(p)**2;
  const N = a / Math.sqrt(1-e*Math.sin(p)**2), A = (lon - (103 + 50/60))*rad*Math.cos(p);
  const east = 28001.642 + N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*e/(1-e))*A**5/120);
  const north = 38744.572 + meridian(p)-meridian((1+22/60)*rad) +
    N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*e/(1-e))*A**6/720);
  return {east, north};
}

export type Point = {x: number; z: number};
export const round = (m: number) => Math.round(m * 10000) / 10000;
export const distance = (a: Point, b: Point) => Math.hypot(b.x-a.x, b.z-a.z);
export const within = (p: Point, m: number) => Math.max(Math.abs(p.x), Math.abs(p.z)) <= m;
export const perimeter = (r: Point[]) => r.reduce((m,p,i) => m + distance(p,r[(i+1)%r.length]), 0);
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new CourtError(message);
}

export function projectLayer(region:string, district:string, frame:z.infer<typeof identity.frame>, mapSha256:string, bytes:Uint8Array) {
  check(bytes.length <= 65536 && new Bun.CryptoHasher('sha256').update(bytes).digest('hex') === mapSha256,
    'osm.geojson: source changed; review map revision and overrides');
  let value: unknown;
  try { value = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)); }
  catch { throw new CourtError('osm.geojson: invalid JSON'); }
  const result = layer.safeParse(value);
  check(result.success && result.data.name === region + '/' + district, 'osm.geojson: check region, rights and features');
  const {features, timestamp} = result.data;
  const entries = new Map(features.map(item => [item.id, item]));
  check(entries.size === features.length, 'Duplicate OSM identifier');
  const local = (ll: [number, number]) => {
    const {east, north} = svy21(ll);
    return {x: round(east-frame.east), z: round(frame.north-north)};
  };
  const refs = new Map<number, Point>();
  function shape(id: string, polygon = false) {
    const feature = entries.get(id);
    check(feature, 'Missing way ' + id);
    const {geometry, properties: tags} = feature;
    const coordinates = geometry.type === 'Polygon' && polygon ? geometry.coordinates[0] :
      geometry.type === 'LineString' && !polygon ? geometry.coordinates : null;
    const ids = tags.nodes;
    check(coordinates && ids && coordinates.length === ids.length, 'Invalid node references: ' + id);
    const points = coordinates.map((ll, i) => {
      const p = local(ll), previous = refs.get(ids[i]);
      check(!previous || !distance(previous, p), 'Inconsistent shared OSM node');
      refs.set(ids[i], p);
      return p;
    });
    if (polygon) {
      check(ids[0] === ids.at(-1), 'Unclosed polygon: ' + id);
      points.pop();
    }
    return {tags, ids, points};
  }
  return {entries, features, refs, local, shape, provenance:{credit, license, mapSha256, timestamp},
    projection:{...frame, crs:'EPSG:3414', axes:'east-up-south', units:'metres', ground:'design-zero'}};
}
