import {z} from 'zod';
import {CourtError, slug} from '../compiler.ts';
import {digest} from './compile.ts';
import {svy21} from '../earth/svy21.ts';
import type {Point} from '../earth/frame.ts';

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

export const round = (m: number) => Math.round(m * 10000) / 10000;
export const distance = (a: Point, b: Point) => Math.hypot(b.x-a.x, b.z-a.z);
export const within = (p: Point, m: number) => Math.max(Math.abs(p.x), Math.abs(p.z)) <= m;
export const perimeter = (r: Point[]) => r.reduce((m,p,i) => m + distance(p,r[(i+1)%r.length]), 0);
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new CourtError(message);
}

export function mapDigest(bytes: Uint8Array) {
  check(bytes.length <= 65536, 'osm.geojson: expected at most 64 KiB');
  return digest(bytes);
}

export function projectLayer(region:string, district:string, frame:z.infer<typeof identity.frame>, mapSha256:string, bytes:Uint8Array, actual:string) {
  check(bytes.length <= 65536 && actual === mapSha256,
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
