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
const northSouth = z.strictObject({north: coordinate, south: coordinate}).refine(a => a.north < a.south);
const districts = z.strictObject({
  pier: marquee, wharf: marquee, gate: pose.extend({focus: point}),
  tram: pose.extend({focus: point, track: size.max(30), bays: z.int().min(1).max(128), radius: size}),
  column: pose, flags: z.strictObject({focus: point, poles: z.array(point).max(32)}),
  bends: point, clearings: z.array(z.strictObject({center: point, halfWidth: size, halfDepth: size})).max(64),
  forest: z.strictObject({westOf: coordinate, northOf: coordinate, belt: z.number().positive().max(2000)}),
  overlook: pose.extend({focus: point}), cafe: pose.extend({radius: size.max(25)}),
  rails: z.strictObject({north: point, south: point}),
  approaches: northSouth,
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
const bounds = z.strictObject({west: coordinate, north: coordinate, east: coordinate, south: coordinate})
  .refine(b => b.west < b.east && b.north < b.south, 'Empty bounds');
const planting = bounds.safeExtend({
  step: z.int().min(5).max(100), inset: z.number().min(0), jitter: size,
}).refine(b => b.inset+b.jitter <= b.step &&
  Math.ceil((b.east-b.west)/b.step)*Math.ceil((b.south-b.north)/b.step) <= 40000, 'Invalid planting grid');
const outline = z.array(point).min(3).max(256);
const clearings = z.array(vicinity.extend({end: point.optional()})).max(32);
const hill = z.strictObject({
  west: coordinate, north: coordinate, pitch: z.int().min(16).max(100),
  terraces: z.array(z.array(z.number().min(0).max(150)).min(3).max(64)).min(3).max(64),
  paving: bounds, park: foot, gate: foot.extend({count: z.literal(6)}), summit: outline,
  well: point.extend({inner: size.min(1), outer: size, walk: size, landing: angle.min(.6).max(2), tree: point, exit: point}),
  planting, palms: bounds, clearings,
});
function checkHill({west,north,pitch,terraces,paving,well}: z.infer<typeof hill>) {
  const rows = terraces.length, cols = terraces[0]!.length;
  const width = (cols-1)*pitch, depth = (rows-1)*pitch;
  // Pavement cuts use the street grid. The surrounding streets are flat.
  if (west%pitch || north%pitch || Math.hypot(width,depth) > 1000 ||
    paving.west > west || paving.north > north || paving.east < west+width || paving.south < north+depth ||
    terraces.some((row,j) => row.length !== cols || row[0] || row[cols-1] || (!j || j===rows-1) && row.some(Boolean)))
    throw new CourtError('Invalid hill grid or edge');
  // The terrain mesh cuts one opening, in a single level cell.
  const x = well.x-west, z = well.z-north, i = Math.floor(x/pitch), j = Math.floor(z/pitch);
  const top = terraces[j]?.[i];
  if (!top || Math.min(x%pitch,z%pitch,pitch-x%pitch,pitch-z%pitch) <= well.outer ||
    well.walk-well.inner < .5 || well.outer-well.walk < .5 ||
    terraces[j]?.[i+1] !== top || terraces[j+1]?.[i] !== top || terraces[j+1]?.[i+1] !== top)
    throw new CourtError('Invalid well or landing');
}
const dam = z.strictObject({
  start: point, end: point, rise: size.max(20), ramp: size, leadIn: size, leadOut: size,
  half: size.min(3), bank: size, wet: size, lip: size.min(2.6),
  spillway: size, benches: z.array(size).max(32), clearance: size,
}).refine(d => {
  const length = Math.hypot(d.end.x-d.start.x,d.end.z-d.start.z);
  return d.leadIn+d.leadOut+2*d.ramp < length && length <= 500 &&
    d.lip < d.wet && d.half < d.bank && d.bank < d.clearance &&
    d.spillway > 8 && d.spillway < length-8 &&
    d.benches.every((s,i) => s > 8 && s < length-14 && (!i || s > d.benches[i-1]!+2));
}, 'Invalid dam profile or fixtures');
const reservoir = z.strictObject({
  bounds, park: foot, lake: foot, woods: outline, forest: planting, lawn: planting,
  course: point, sightline: point, quay: point, dam,
});
const anchored = z.strictObject({foot, center: point});
const oriented = z.strictObject({center: point, axis});
const segment = z.strictObject({start: point, end: point}).refine(({start:a,end:b}) => {
  const length = Math.hypot(a.x-b.x,a.z-b.z);
  return length >= 1 && length <= 200;
}, 'Invalid park segment');
const rectangle = foot.extend({count: z.literal(4)});
const board = z.strictObject({bearing: z.number().min(0).lt(360), width: size.min(1).max(6)});
const fairway = z.strictObject({tee: point, green: point, width: size.min(5).max(60), bend: z.number().min(-60).max(60)})
  .refine(({tee,green,width,bend}) => {
    const length = Math.hypot(green.x-tee.x,green.z-tee.z);
    return length >= Math.max(50, 2*width, 3*Math.abs(bend)) && length <= 600;
  }, 'Invalid fairway');
const lakeside = z.strictObject({
  fairways: z.array(fairway).max(36),
  crestBoards: z.array(board.extend({place: slug, along: size, offset: size})).max(16),
  boards: z.array(board.extend({text: label, at: point})).max(64),
  drawOff: anchored, lodge: rectangle, sheds: z.array(rectangle).max(32), shelter: anchored,
  lilies: z.strictObject({pond: bounds, count: z.int().min(0).max(512), channel: segment.safeExtend({radius: size})}),
  launch: z.strictObject({
    focus: point, jetty: oriented, kayaks: z.array(pose.extend({tint: color})).max(32),
    palms: z.strictObject({start: point, step: point, count: z.int().min(0).max(64)})
      .refine(({step}) => Math.hypot(step.x,step.z) >= 1 && Math.hypot(step.x,step.z) <= 20, 'Invalid palm spacing'),
    lanes: z.strictObject({start: point, spacing: size.max(50), interval: size.max(50),
      rows: z.int().min(1).max(8), buoys: z.int().min(1).max(64)}),
  }),
});
const aligned = anchored.extend({axis});
const fort = z.strictObject({
  centre: aligned, memorial: anchored, halls: z.array(foot).max(32), lighthouse: anchored,
  mast: aligned, bungalow: aligned, hotel: anchored.extend({base: size}),
  arches: z.array(oriented).max(16), domes: z.array(point).max(16),
  tablets: z.array(segment).max(16), hedge: segment,
  gates: z.strictObject({focus: point, north: point, south: point})
    .refine(({north,south}) => north.z < south.z && Math.hypot(north.x-south.x,north.z-south.z) <= 200, 'Invalid gates'),
  fountain: z.strictObject({focus: point, center: point}),
  approach: z.strictObject({west: coordinate, eastStart: coordinate, split: coordinate})
    .refine(a => a.west < a.eastStart && a.eastStart < a.split, 'Invalid fort approach'),
});
const botanic = z.strictObject({
  center: point, park: foot, orchids: foot, rain: foot, ginger: foot, lakes: z.array(foot).max(32),
  bandstand: anchored, stage: anchored.extend({skew: z.number().min(-1).max(1)}), hall: foot,
  sundial: z.strictObject({center: point, hedges: z.array(coordinate).max(8)}),
  gate: oriented, falls: point, flock: point, swans: z.array(pose.extend({black: z.boolean()})).max(32),
  planting, palms: bounds, forest: point, valley: vicinity.extend({end: point}),
  avenue: northSouth, arbors: northSouth, rainEnd: coordinate, thinBefore: coordinate,
  clearings, sightlines: z.array(point).max(32),
});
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
  hill: hill.optional(), reservoir: reservoir.optional(),
  lakeside: lakeside.optional(), fort: fort.optional(), botanic: botanic.optional(),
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
  if (data.hill) {
    checkHill(data.hill);
    footprints.push(data.hill.gate);
  }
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
  if (data.lakeside) {
    const {crestBoards,drawOff,lodge,sheds,shelter} = data.lakeside;
    if (!data.reservoir || !data.bandstand) throw new CourtError('Missing reservoir or bandstand');
    const {start,end,half,bank} = data.reservoir.dam;
    const length = Math.hypot(end.x-start.x,end.z-start.z);
    if (crestBoards.some(b => !places.has(b.place) || b.along >= length || b.offset < half || b.offset >= bank))
      throw new CourtError('Invalid crest board');
    footprints.push(drawOff.foot,lodge,...sheds,shelter.foot);
  }
  if (data.fort) {
    if (!data.hill) throw new CourtError('Missing hill');
    const {centre,memorial,halls,lighthouse,mast,bungalow,hotel} = data.fort;
    footprints.push(centre.foot,memorial.foot,...halls,lighthouse.foot,mast.foot,bungalow.foot,hotel.foot);
  }
  if (data.botanic) {
    const {bandstand,stage,hall} = data.botanic;
    footprints.push(bandstand.foot,stage.foot,hall);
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
