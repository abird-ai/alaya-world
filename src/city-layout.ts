import {z} from 'zod';
import {CourtError, slug} from './court.ts';

export const color = z.string().regex(/^#[a-fA-F0-9]{6}$/).transform(s => Number.parseInt(s.slice(1), 16));
export const way = z.int().positive().max(0xffffffff);
export const group = z.string().max(48).regex(/^[a-z][a-zA-Z]+$/);
const ways = z.array(way).min(1).max(512);
const coordinate = z.number().min(-40000).max(40000);
const point = z.strictObject({x: coordinate, z: coordinate});
const size = z.number().positive().max(500);
const index = z.int().min(0).max(4095);
const foot = point.extend({count: z.int().min(3).max(4096)});
const opening = foot.extend({first: index, last: index})
  .refine(c => c.first + 1 < c.last && c.last < c.count, 'Invalid frontage cut');
const line = z.array(z.tuple([coordinate,coordinate])).min(2).max(64);
const offset = z.number().min(-4).max(4);
const trail = z.strictObject({
  center: point, range: z.number().positive().max(5000), closed: z.boolean(),
  paths: z.array(z.union([ways,group])).min(1).max(16),
  offsets: z.array(z.strictObject({node: z.int().min(0).max(0xffffffff), x: offset, z: offset})).max(128),
});
const hall = z.strictObject({
  id: z.int().min(1).max(4), place: slug, u: coordinate, v: coordinate, facing: z.enum(['north','east','west']),
  width: size, depth: size.min(20), height: size, openings: z.array(opening).min(1).max(8),
});
const frontage = z.discriminatedUnion('form', [
  z.strictObject({foot, form: z.enum(['arcade','overlap'])}),
  z.strictObject({foot, form: z.literal('podium'), height: size.min(9), tint: color}),
  z.strictObject({foot, form: z.enum(['office','residential']), height: size, base: size, crown: size.min(1)}),
  z.strictObject({foot, form: z.literal('sail'), base: size, crown: size.min(1)}),
]);
const label = z.string().regex(/^[^\x00-\x1f\x7f]{1,48}$/);
const exit = z.strictObject({
  foot, name: label, letter: z.string().regex(/^[A-Z0-9]{1,3}$/),
  side: index, portal: z.enum(['left','right','standard','narrow']), node: point.optional(), height: size.min(4),
});
const angle = z.number().min(-Math.PI).max(Math.PI);
const model = z.strictObject({way, center: point});
const rotated = model.extend({angle});
const vicinity = z.strictObject({center: point, radius: size});
const skyline = z.strictObject({
  pyramid: rotated, lookout: model, rotunda: model, clock: rotated.extend({height: size}),
  glasshouse: rotated, twisted: rotated, arena: model, steeple: rotated,
  tapered: model.extend({sections: z.array(z.tuple([size, z.number().positive().max(2)])).min(1).max(32)}),
  hall: vicinity.extend({angle, height: size}),
  radio: vicinity.extend({shaft: z.array(z.tuple([z.number().min(0).max(500),size,size,size])).min(1).max(16)}),
  lighthouse: z.strictObject({center: point}), stadium: vicinity, vista: vicinity.extend({height: size}),
  pagoda: vicinity.extend({anchor: point, height: size}),
});
const span = z.strictObject({
  center: point, name: z.string().min(1).max(64), south: point, north: point, sideSpan: size, crest: size, rise: size,
  eastWalk: ways, gap: z.strictObject({before: way, distance: size, via: z.array(point).min(1).max(32)}),
  approach: ways, vista: ways, vistaStop: way, plaza: point, split: point, merge: point,
  grade: z.array(z.tuple([coordinate,coordinate,z.int().min(-32768).max(32767)])).max(32),
});
const pose = z.strictObject({center: point, angle});
const marquee = pose.extend({text: label, width: size.min(2).max(40), bottom: size.min(2).max(20)});
const districts = z.strictObject({
  pier: marquee, wharf: marquee, gate: pose.extend({focus: point}),
  tram: pose.extend({focus: point, track: size.max(30), bays: z.int().min(1).max(128), radius: size}),
  column: pose, flags: z.strictObject({focus: point, poles: z.array(point).max(32)}),
  bends: point, clearings: z.array(z.strictObject({center: point, halfWidth: size, halfDepth: size})).max(64),
  forest: z.strictObject({westOf: coordinate, northOf: coordinate, belt: z.number().positive().max(2000)}),
  overlook: pose.extend({focus: point}), cafe: pose.extend({radius: size.max(25)}),
  rails: z.strictObject({north: point, south: point}),
  approaches: z.strictObject({north: coordinate, south: coordinate}).refine(a => a.north < a.south),
});
const axis = point.refine(p => Math.abs(Math.hypot(p.x,p.z)-1) < .001, 'Expected unit axis');
const arcade = z.strictObject({
  foot, open: z.array(index).max(64), signs: z.array(z.tuple([index,size])).max(16),
});
const hip = z.strictObject({
  a: index, b: index, width: size, from: z.number().min(0).max(1).default(0),
  to: z.number().min(0).max(1).default(1), hall: z.boolean().default(false),
});
const coast = z.strictObject({
  start: point, end: point, land: point.extend({count: z.int().min(3).max(65535)}), park: foot,
  name: label, axis, lawn: vicinity, playground: vicinity.extend({axis}), picnic: point,
  signs: z.array(z.strictObject({at: point, title: label, sub: label})).max(32),
  shelters: z.array(z.strictObject({foot, center: point})).max(32),
  shade: z.array(point.extend({scale: size.min(.2).max(3)})).max(128),
  jetty: z.strictObject({
    half: size.min(2).max(8), head: size.min(3).max(12), reach: size.max(60),
    rods: z.array(coordinate).max(32),
  }).refine(j => j.reach > j.half && j.rods.every(z => Math.abs(z) < j.reach), 'Invalid fishing deck'),
  terraces: z.array(arcade.extend({height: size.min(4.16), roofs: z.array(z.tuple([index,index,size.min(4.32)])).max(32)})).max(32),
  markets: z.array(arcade.extend({roofs: z.array(hip).max(32)})).max(32),
});
const bandstand = z.strictObject({center: point, spur: point})
  .refine(({center:a,spur:b}) => Math.hypot(a.x-b.x,a.z-b.z) >= 1, 'Invalid bandstand approach');
const row = z.array(coordinate).min(1).max(64);
const layout = z.strictObject({
  schema: z.literal(1), frame: slug, ways: z.record(group,way), groups: z.record(group,ways),
  trails: z.record(group,trail).optional(), frontages: z.array(frontage).max(128).optional(),
  stations: z.array(exit).max(128).optional(), museum: foot.optional(), roofs: z.array(foot).max(64).optional(),
  shores: z.array(z.strictObject({way, bank: group, inland: z.union([z.literal(-1),z.literal(1)]),
    shade: z.array(coordinate).max(64)})).max(128).optional(),
  parkway: z.strictObject({center: point, range: z.number().positive().max(5000),
    channel: row, basin: row, river: row, raisedNode: way}).optional(),
  helix: z.strictObject({center: point, deckHalf: size, viewHalf: size, length: size, inner: size, outer: size,
    axis: size, north: size, south: size, spurLimit: coordinate}).optional(),
  gardens: z.strictObject({center: point, grove: point, north: point, golden: z.array(z.strictObject({way,height:size})).length(3),
    boundary: z.array(point).min(3).max(256)}).optional(),
  bus: z.strictObject({dwell: z.int().min(5).max(60), headway: z.int().min(30).max(3600), cruise: size.min(3).max(25)}).optional(),
  airport: z.strictObject({origin: point, east: point, halls: z.array(hall).length(4), tower: foot, atrium: foot,
    overlaps: z.array(foot).max(32), north: line, south: line}).optional(),
  districts: districts.optional(), coast: coast.optional(), bandstand: bandstand.optional(), customs: opening.optional(),
  span: span.optional(), skyline: skyline.optional(), stucco: z.array(color).min(1).max(32).optional(),
});

export function compileLayout(source: unknown, frame: string, places: ReadonlyMap<string,unknown>,
  groups: Record<string,number[]> | undefined, buses: boolean) {
  const parsed = layout.safeParse(source);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new CourtError('layout.json: '+issue.path.join('.')+': '+issue.message);
  }
  const data = parsed.data;
  const {bus,airport,skyline,helix,span,coast} = data;
  if (data.frame !== frame) throw new CourtError('Wrong layout frame');
  if (bus && (!buses || bus.headway <= bus.dwell)) throw new CourtError('Invalid bus interval or missing pack');
  if (airport && (Math.abs(Math.hypot(airport.east.x,airport.east.z)-1) > .00001 ||
    airport.halls.some((h,i) => h.id !== i+1 || !places.has(h.place)))) throw new CourtError('Invalid terminal or axis');
  if (data.stations?.some(s => s.side >= s.foot.count) ||
    data.frontages?.some(f => 'height' in f && 'base' in f && f.height <= f.base+f.crown))
    throw new CourtError('Invalid frontage');
  const footprints = [...data.stations??[], ...data.frontages??[]].map(f => f.foot);
  if (airport) footprints.push(airport.tower, airport.atrium, ...airport.overlaps, ...airport.halls.flatMap(h => h.openings));
  if (data.customs) footprints.push(data.customs);
  if (coast) {
    for (const {foot,open,signs} of [...coast.terraces, ...coast.markets]) {
      if (open.some(i => i >= foot.count) || signs.some(([i]) => i >= foot.count)) throw new CourtError('Invalid arcade edge');
      footprints.push(foot);
    }
    footprints.push(...coast.shelters.map(s => s.foot));
    if (coast.terraces.some(t => t.roofs.some(([a,b,y]) => a === b || Math.max(a,b) >= t.foot.count || y > t.height)) ||
      coast.markets.some(m => m.roofs.length === 0 ? m.foot.count !== 4 :
        m.roofs.some(({a,b,from,to,hall,width}) => a === b || Math.max(a,b) >= m.foot.count || from >= to || hall && width <= 8.9)))
      throw new CourtError('Invalid arcade roof');
  }
  const keys = footprints.map(f => [f.x,f.z,f.count].join(':'));
  if (new Set(keys).size !== keys.length) throw new CourtError('Duplicate footprint');
  if (helix && (helix.inner >= helix.outer || helix.south <= helix.north || helix.south > helix.length))
    throw new CourtError('Invalid deck');
  if (span && (span.north.z >= span.south.z || span.crest <= span.rise || span.eastWalk.indexOf(span.gap.before) < 1 ||
    span.vista.at(-1) !== span.vistaStop || span.split.x === span.merge.x && span.split.z === span.merge.z))
    throw new CourtError('Invalid bridge alignment');
  if (skyline) {
    const ids = Object.values(skyline).flatMap(m => 'way' in m ? [m.way] : []);
    if (new Set(ids).size !== ids.length || skyline.tapered.sections.some(([y],i,a) => i && y <= a[i-1]![0]) ||
      skyline.radio.shaft.some(([lo,hi],i,a) => lo >= hi || i && lo !== a[i-1]![1])) throw new CourtError('Invalid skyline');
  }
  let segments = 0;
  const trails = data.trails && Object.fromEntries(Object.entries(data.trails).map(([key,route]) => {
    if (new Set(route.offsets.map(o => o.node)).size !== route.offsets.length) throw new CourtError('Duplicate trail offset');
    const paths = route.paths.map(path => {
      if (typeof path !== 'string') return path;
      if (!groups || !Object.hasOwn(groups,path)) throw new CourtError('Unknown trail group: '+path);
      return groups[path]!;
    });
    for (const path of paths) segments += path.length;
    if (segments > 4096) throw new CourtError('Too many trail segments');
    return [key,{...route,paths}];
  }));
  return {...data,trails};
}
