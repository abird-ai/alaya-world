import {z} from 'zod';
import {CourtError, slug} from './court.ts';
import {angle, pose, color, way, ways, group, coordinate, fade, point, size, index, foot, label, northSouth, axis,
  vicinity, bounds, planting, outline, clearings, anchored, segment, rectangle, validSegment} from './city-shapes.ts';
import {coast, coastFootprints} from './city-coast.ts';
import {marina, marinaFootprints} from './city-marina.ts';
import {peninsula, peninsulaFootprints} from './city-peninsula.ts';

const opening = foot.extend({first: index, last: index})
  .refine(c => c.first + 1 < c.last && c.last < c.count, 'Invalid frontage cut');
const line = z.array(z.tuple([coordinate,coordinate])).min(2).max(64);
const node = z.int().min(0).max(0xffffffff);
const offset = z.number().min(-4).max(4);
const trail = z.strictObject({
  center: point, range: z.number().positive().max(5000), closed: z.boolean(),
  paths: z.array(z.union([ways,group])).min(1).max(16),
  ends: z.strictObject({from: node, to: node}).optional(),
  offsets: z.array(z.strictObject({node, x: offset, z: offset})).max(128),
}).refine(({closed,ends}) => !ends || !closed && ends.from !== ends.to, 'Invalid open trail endpoints');
const hall = z.strictObject({
  id: z.int().min(1).max(4), place: slug, u: coordinate, v: coordinate, facing: z.enum(['north','east','west']),
  width: size, depth: size.min(20), height: size, openings: z.array(opening).min(1).max(8),
});
// The two Jewel walks advance along different axes in the city frame.
function increasing(points: z.infer<typeof line>, u: number, v: number) {
  return points.every(([x,z],i) => !i || (x-points[i-1]![0])*u+(z-points[i-1]![1])*v > 0);
}
const airport = z.strictObject({
  origin: point, east: point, halls: z.array(hall).length(4), tower: foot, atrium: foot,
  overlaps: z.array(foot).max(32), north: line, south: line, aisle: z.strictObject({front: size, rear: size}),
}).refine(({east:{x,z},north,south,aisle,halls}) =>
  x > 0 && Math.abs(Math.hypot(x,z)-1) <= .00001 && increasing(north,z,x) && increasing(south,x,-z) &&
  halls.every(h => h.facing === 'north' || h.depth > aisle.front + aisle.rear), 'Invalid airport axis or aisle');
const frontage = z.discriminatedUnion('form', [
  z.strictObject({foot, form: z.enum(['arcade','overlap'])}),
  z.strictObject({foot, form: z.literal('podium'), height: size.min(9), tint: color}),
  z.strictObject({foot, form: z.enum(['office','residential']), height: size, base: size, crown: size.min(1)}),
  z.strictObject({foot, form: z.literal('sail'), base: size, crown: size.min(1)}),
]);
const exit = z.strictObject({
  foot, name: label, letter: z.string().regex(/^[A-Z0-9]{1,3}$/),
  side: index, portal: z.enum(['left','right','standard','narrow']), node: point.optional(), height: size.min(4),
});
export const downtown = z.strictObject({
  market: anchored.extend({way, ridge: size.min(8.5).max(9.35), finial: size.min(23),
    spokes: z.array(point.extend({index})).length(8)})
    .refine(({foot,spokes,center}) => spokes.every((v,i) => validSegment(v,center) && v.index < foot.count &&
      (!i || v.index > spokes[i-1].index)), 'Invalid market spokes'),
  temple: z.strictObject({way, foot, second: point, depth: size, tiers: z.int().min(1).max(8),
    step: size.min(5), inset: z.strictObject({x:size,z:size}), lift:size, height: size})
    .refine(t => validSegment(t.foot,t.second) && Math.hypot(t.second.x-t.foot.x,t.second.z-t.foot.z) >
      2*((t.tiers-1)*t.inset.x+7) && t.depth > 2*((t.tiers-1)*t.inset.z+1.4), 'Invalid temple edge'),
  ion: anchored.extend({way, height: size}),
  chinatown: bounds.safeExtend({below: size}),
}).refine(({market,temple,ion}) => new Set([market.way,temple.way,ion.way]).size === 3, 'Duplicate downtown way');
const bandstand = z.strictObject({center: point, spur: point})
  .refine(({center:a,spur:b}) => Math.hypot(a.x-b.x,a.z-b.z) >= 1, 'Invalid bandstand approach');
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
  view: fade.safeExtend({west: coordinate, east: coordinate, z: coordinate}).refine(v => v.west < v.east),
  course: point, sightline: point, quay: point, dam,
});
const oriented = z.strictObject({center: point, axis});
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
const layout = z.strictObject({
  schema: z.literal(1), frame: slug, ways: z.record(group,way), groups: z.record(group,ways),
  trails: z.record(group,trail).optional(), frontages: z.array(frontage).max(128).optional(),
  stations: z.array(exit).max(128).optional(), marina: marina.optional(),
  bus: z.strictObject({dwell: z.int().min(5).max(60), headway: z.int().min(30).max(3600), cruise: size.min(3).max(25)}).optional(),
  airport: airport.optional(),
  downtown: downtown.optional(), coast: coast.optional(), bandstand: bandstand.optional(), customs: opening.optional(),
  hill: hill.optional(), reservoir: reservoir.optional(),
  lakeside: lakeside.optional(), fort: fort.optional(), botanic: botanic.optional(),
  peninsula: peninsula.optional(),
});

export function compileLayout(source: unknown, frame: string, places: ReadonlyMap<string,unknown>,
  groups: Record<string,number[]> | undefined, buses: boolean) {
  const parsed = layout.safeParse(source);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new CourtError('layout.json: '+issue.path.join('.')+': '+issue.message);
  }
  const data = parsed.data;
  const {bus,airport,coast} = data;
  if (data.frame !== frame) throw new CourtError('Wrong layout frame');
  if (bus && (!buses || bus.headway <= bus.dwell)) throw new CourtError('Invalid bus interval or missing pack');
  if (airport?.halls.some((h,i) => h.id !== i+1 || !places.has(h.place))) throw new CourtError('Invalid terminal');
  const {scenic,promenade,coastTrack} = data.groups;
  if (data.marina && (!scenic || !promenade) || coast && (!coastTrack || !data.trails?.coast?.ends || data.trails.coast.paths.length !== 2))
    throw new CourtError('Missing waterfront ways or coastal walk');
  const routes = [...(scenic ?? []),...(promenade ?? []),...(coastTrack ?? [])];
  if (new Set(routes).size !== routes.length) throw new CourtError('Overlapping waterfront ways');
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
  if (coast) footprints.push(...coastFootprints(coast));
  if (data.downtown) {
    const {market,temple,ion} = data.downtown;
    footprints.push(market.foot,temple.foot,ion.foot);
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
  if (data.marina) {
    const main = data.groups.helixDeck;
    const decks = [data.ways.barrage,data.ways.rhuBridge];
    if (decks[0]===decks[1] || decks.some(w => !w || !groups?.marinaDeck?.includes(w)))
      throw new CourtError('Missing waterfront deck');
    const shared = new Set(data.marina.bayfront.runs.flatMap(r => r.parts.map(p => p.way)));
    for (const {way} of data.marina.parkway.runs) {
      if (shared.has(way)) throw new CourtError('Overlapping elevated ways');
      shared.add(way);
    }
    if (!main || new Set(main).size!==main.length || main.some(w => shared.has(w)) ||
      decks.some(w => shared.has(w) || main.includes(w)) ||
      data.marina.helix.arms.some(a => main.includes(a.way) || shared.has(a.way) || decks.includes(a.way)))
      throw new CourtError('Missing or overlapping bridge ways');
    footprints.push(...marinaFootprints(data.marina));
  }
  if (data.peninsula) {
    if (!data.ways.lombard || !data.groups.highway || !data.groups.tollLanes ||
        !data.groups.bayBridge || !data.groups.gateDeck)
      throw new CourtError('Missing peninsula ways');
    const deck = [...data.groups.gateDeck,...data.peninsula.span.eastWalk];
    if (new Set(deck).size !== deck.length) throw new CourtError('Duplicate bridge way');
    footprints.push(...peninsulaFootprints(data.peninsula));
  }
  const keys = footprints.map(f => [f.x,f.z,f.count].join(':'));
  if (new Set(keys).size !== keys.length) throw new CourtError('Duplicate footprint');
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
