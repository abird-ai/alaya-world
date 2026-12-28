import {z} from 'zod';
import {pack} from './compile.ts';
import {registered} from '../compiler.ts';
import {check, distance, identity, mapDigest, node, perimeter, projectLayer, round, way, within} from './singapore.ts';

const xz = z.tuple([z.number().min(-300).max(300), z.number().min(-300).max(300)]);
export const waterfrontLayout = z.strictObject({
  ...identity, kind: z.literal('waterfront-layout'),
  walk: z.array(way).min(2).max(8), viewpoint: node, width: z.number().min(2).max(4),
  paving: z.string().regex(/^#[a-fA-F0-9]{6}$/), lawn: way,
  shore: z.strictObject({way, from: node, to: node}), backland: z.array(xz).min(1).max(8),
  furniture: z.array(z.string().regex(/^node\/[1-9]\d{0,12}$/)).max(24),
  skyline: z.array(way).min(1).max(12),
});

export function compileWaterfront(metadata: unknown, district: string, source: unknown, bytes: Uint8Array) {
  return pack(drawWaterfront(metadata, district, source, bytes, mapDigest(bytes)));
}

export function drawWaterfront(metadata: unknown, district: string, source: unknown, bytes: Uint8Array, actual: string) {
  const region = registered(metadata);
  const input = waterfrontLayout.safeParse(source);
  check(input.success, 'court.json: invalid waterfront layout');
  const layout = input.data, {destination, frame, width, name, mapSha256} = layout;
  check(region.id === layout.region && destination === 'sg-' + district, 'District identity mismatch');
  const {entries, features, refs, local, shape, provenance, projection} =
    projectLayer(region.id, district, frame, mapSha256, bytes, actual);
  const nodes: number[] = [];
  for (const way of layout.walk) {
    const {tags, ids} = shape(way);
    check(tags.highway === 'pedestrian' && tags.surface === 'paving_stones', 'Expected paved pedestrian route');
    check(!nodes.length || nodes.at(-1) === ids[0], 'Walk must join at shared OSM nodes');
    nodes.push(...ids.slice(nodes.length ? 1 : 0));
  }
  check(nodes.pop() === nodes[0] && nodes.length >= 4 && nodes.length <= 24 && new Set(nodes).size === nodes.length,
    'Expected one closed walk');
  const route = nodes.map(id => refs.get(id)!);
  const stop = nodes.indexOf(layout.viewpoint);
  check(stop > 0 && route.every(p => within(p,125)), 'Check viewpoint and local frame');
  const edges = route.map((p, i) => distance(p, route[(i+1)%route.length]));
  const length = (values: number[]) => round(values.reduce((a, b) => a+b, 0));
  check(edges.every(d => d >= 4) && length(edges) <= 800, 'Walk outside preview budget');
  const grass = shape(layout.lawn, true), coast = shape(layout.shore.way);
  const first = coast.ids.indexOf(layout.shore.from), last = coast.ids.indexOf(layout.shore.to);
  check(coast.tags.role === 'outer' && first >= 0 && last > first && grass.tags.landuse === 'grass', 'Check shoreline and lawn');
  const shore = coast.points.slice(first, last+1);
  const backland = layout.backland.map(([x,z]) => ({x,z}));
  check(grass.points.length >= 3 && grass.points.length <= 48 && grass.points.every(p => within(p,128)) &&
    perimeter(grass.points) <= 1000, 'Check lawn and local frame');
  check(shore.length <= 64 && shore.every(p => within(p,300)) &&
    perimeter(shore.concat(backland)) <= 2400, 'Bank outside preview budget');
  check(new Set(layout.furniture).size === layout.furniture.length && new Set(layout.skyline).size === layout.skyline.length,
    'Duplicate scenery reference');
  const furniture = layout.furniture.map(id => {
    const item = entries.get(id), type = item?.properties.amenity;
    check(item?.geometry.type === 'Point' && (type === 'bench' || type === 'waste_basket'), 'Unknown furniture');
    const p = local(item.geometry.coordinates);
    check(within(p,128), 'Furniture outside local frame');
    return {kind: type === 'bench' ? 'bench' : 'bin', ...p};
  });
  const skyline = layout.skyline.map(id => {
    const {points, tags} = shape(id, true);
    const low = Number(tags.min_height ?? '0'), high = Number(tags.height);
    check(low >= 0 && high >= low+.1 && high <= 300 && points.length >= 3 && points.length <= 48 &&
      points.every(p => within(p,1000) && Math.hypot(p.x,p.z) > 200), 'Check skyline height and footprint');
    return {points, low, high};
  });
  check(skyline.reduce((m,t) => m + perimeter(t.points), 0) <= 5000, 'Skyline outside preview budget');
  const body = JSON.stringify({schema: 1, reader: 2, kind: 'waterfront', destination, name,
    frame: projection,
    provenance, route, stop, width, paving: parseInt(layout.paving.slice(1), 16),
    lawn: grass.points, shore, backland, furniture, skyline});
  return {body, reader: 2, region: region.id, destination, frame: frame.id,
    inspection: {provenance, route, arrival: route[0], viewpoint: route[stop],
    legMetres: length(edges.slice(0,stop)), loopMetres: length(edges), width, nodes, features: features.map(f => f.id)}};
}
