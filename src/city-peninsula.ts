import {z} from 'zod';
import {deck} from '../packages/sdk/src/index.ts';
import {anchored, angle, bounds, color, coordinate, eastWest, foot, label, northSouth, point, pose, size, visibility, way, ways} from './city-shapes.ts';

const slope = z.number().min(-1).max(1);
const edge = northSouth.safeExtend({origin: point, slope});
// SFE1 uses 20 m cells. The outer terrain mesh groups them into 100 m tiles.
const samples = z.int().min(6).max(4096).refine(n => (n-1)%5 === 0);
const grid = z.strictObject({west: coordinate, north: coordinate, pitch: z.literal(20), columns: samples, rows: samples});
const headlands = z.strictObject({corner: point, landTo: coordinate, west: point, east: point})
  .refine(({west,east,corner,landTo}) => west.x < east.x && east.x <= corner.x && corner.x <= landTo &&
    east.z < west.z && west.z <= corner.z, 'Invalid headland cut');
export const terrain = z.strictObject({
  grid, grade: z.array(z.tuple([coordinate,coordinate,z.int().min(-32768).max(32767)])).max(32),
  ocean: eastWest, beaches: z.array(edge).max(16), headlands, park: northSouth.safeExtend({east: coordinate}), presidio: point,
}).refine(({grid:{west,north,pitch,columns,rows},grade}) => {
  if (west%100 || north%100) return false;
  const cells = new Set<number>();
  for (const [x,z] of grade) {
    const i = (x-west)/pitch, j = (z-north)/pitch;
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= columns || j >= rows) return false;
    cells.add(i+j*columns);
  }
  return cells.size === grade.length;
}, 'Invalid relief grid or duplicate grade sample');

const portal = point.extend({node: z.int().min(0).max(0xffffffff), rail: point});
const incline = slope.positive().max(.2);
const profile = z.strictObject({
  south: z.strictObject({start: coordinate, height: size, slope: incline}),
  north: z.strictObject({slope: incline, bend: coordinate, extra: incline}),
});
const roadway = z.strictObject({
  joint: z.strictObject({p: point, r: point.refine(r => Math.abs(Math.hypot(r.x,r.z)-1) < .15)}),
  southRun: size, northEnd: coordinate, trestles: northSouth, fort: northSouth,
  arch: z.strictObject({station: coordinate, half: size}),
});
const toll = z.strictObject({plaza: point, split: point, merge: point, replace: z.array(foot).min(1).max(64)})
  .refine(t => Math.hypot(t.split.x-t.merge.x,t.split.z-t.merge.z) > 1, 'Invalid toll axis');
export const span = z.strictObject({
  walk: z.strictObject({count: z.int(), halfWidth: size, margin: size, lip: size, landing: size, through: size}),
  mouth: z.strictObject({offset: size, width: size, first: size, last: z.number().min(-50).negative()}),
  carriageway: z.strictObject({offset: size, drop: size}),
  labels: z.strictObject({start: label, end: label, plaza: label, trail: label}),
  center: point, name: label, south: point, north: point, sideSpan: size, crest: size, rise: size,
  eastWalk: ways, gap: z.strictObject({before: way, distance: size, via: z.array(point).min(1).max(32)}),
  approach: ways, vista: ways, vistaStop: way, portals: z.strictObject({south: portal, north: portal}),
  profile, roadway, approaches: northSouth, toll, cafe: anchored.extend({angle}), overlook: pose.extend({focus: point}),
  vistaRoofs: z.strictObject({feet: z.array(foot).max(32), height: size}),
}).refine(s => {
  const {south,north} = s.portals, {northEnd,trestles,fort} = s.roadway;
  const ramp = s.profile.south;
  const joints = [north.z,northEnd,trestles.north,s.north.z,s.south.z,trestles.south,fort.north,fort.south,south.z];
  return joints.every((z,i) => !i || z > joints[i-1]!) && north.node !== south.node && s.crest > s.rise &&
    Math.abs(ramp.height+(ramp.start-s.south.z)*ramp.slope-(s.crest-s.rise)) < .05 &&
    s.profile.north.bend > north.z && s.profile.north.bend < s.north.z &&
    s.eastWalk.indexOf(s.gap.before) >= 1 && s.vista.at(-1) === s.vistaStop;
}, 'Invalid bridge alignment')
  .refine(s => s.walk.through >= s.walk.halfWidth+s.walk.margin &&
    Math.abs(s.carriageway.offset+s.walk.halfWidth-s.mouth.offset)<.001 &&
    s.mouth.width<s.carriageway.offset, 'Invalid deck clearance')
  .transform(({profile,walk,crest,rise,...s},ctx) => {
    const {through,...contact} = walk;
    const ends = [s.portals.south,s.portals.north].map(({x,z}) => ({x,z}));
    const result = deck.safeParse({...contact,id:'east-walk',contact:'span',axis:{x:0,z:1},ends,
      profile:{kind:'crown',from:s.north.z,to:s.south.z,crest,rise,before:profile.north,after:profile.south}});
    if (!result.success) {
      ctx.addIssue({code:'custom',message:result.error.issues[0]!.message});
      return z.NEVER;
    }
    return {...s,through,walk:result.data};
  });
// Two cable runs meet at the common anchorage. Truss bays close at both ends.
export const bay = z.strictObject({start:point, end:point, visibility:z.number().positive().max(12000),
  length:z.int().min(2800).max(5000), anchor:coordinate, halfRun:z.int().min(100).max(1250), halfMain:size,
  pitch:z.int().min(10).max(100), width:size.min(10), decks:z.tuple([size,size]), braces:z.array(size).min(1).max(16),
  cable:z.strictObject({low:size,high:size,end:size,power:z.number().min(1).max(3)}),
}).refine(({start,end,length,anchor,halfRun,halfMain,pitch,decks:[lower,upper],braces,cable}) =>
  Math.abs(Math.hypot(end.x-start.x,end.z-start.z)-length) < 10 && halfMain < halfRun &&
  anchor >= 2*halfRun && anchor+2*halfRun <= length && !(length%pitch) && !(halfRun%pitch) &&
  length/pitch<=256 && lower<upper && upper<Math.min(cable.low,cable.end) && cable.high>Math.max(cable.low,cable.end) &&
  braces.every((h,i) => h+22<=cable.high && (!i || h>=braces[i-1]+22)), 'Invalid bay crossing');

const row = z.strictObject({
  start: point, step: point, angle, colors: z.array(color).min(1).max(16),
  sway: z.strictObject({amplitude: z.number().min(-500).max(500), frequency: size}).optional(),
}).refine(({step}) => Math.abs(step.x) >= 5 && Math.hypot(step.x,step.z) <= 500, 'Invalid mooring spacing');
const fleet = z.strictObject({sail: z.boolean(), count: z.int().min(1).max(64), turn: angle, rows: z.array(row).min(1).max(8)});
const harbor = z.strictObject({
  fleets: z.array(fleet).max(8).refine(a => a.reduce((n,f) => n+f.count*f.rows.length,0) <= 256, 'Too many boats'),
  floats: z.strictObject({start: point, interval: size.min(8), count: z.int().min(1).max(32), angle}),
});
const marquee = pose.extend({text: label, width: size.min(2).max(40), bottom: size.min(2).max(20)});
const districts = z.strictObject({
  pier: marquee, wharf: marquee, gate: pose.extend({focus: point}),
  tram: pose.extend({focus: point, track: size.max(30), bays: z.int().min(1).max(128), radius: size}),
  column: pose, flags: z.strictObject({focus: point, poles: z.array(point).max(32)}),
  bends: point, clearings: z.array(z.strictObject({center: point, halfWidth: size, halfDepth: size})).max(64),
  forest: z.strictObject({westOf: coordinate, northOf: coordinate, belt: z.number().positive().max(2000)}),
});
const frontages = z.strictObject({
  steiner: z.strictObject({angle, houses: z.array(anchored).length(7)}), alcatraz: bounds,
  mission: edge.safeExtend({half: size}),
  haight: eastWest.safeExtend({origin: point, slope, half: size}),
  shops: z.array(bounds).max(32),
});
const model = z.strictObject({way, center: point});
const mapped = model.extend({foot});
const rotated = mapped.extend({angle});
const odd = z.int().min(1).max(41).refine(n => n%2 === 1, 'Expected an odd count');
const pyramid = rotated.extend({
  base: size, shoulder: size, tip: size, arcade: size, crown: size, height: size,
  levels: z.int().min(1).max(120), bays: z.int().min(1).max(48),
  wings: z.strictObject({offset: size, width: size, depth: size, base: size, top: size}),
}).refine(t => t.tip < t.shoulder && t.shoulder < t.base && t.arcade < t.wings.base &&
  t.wings.base < t.wings.top && t.wings.top <= t.crown && t.crown < t.height, 'Invalid pyramid profile');
const flute = z.strictObject({base: size, top: size, fromHeight: size, toHeight: size, radius: size, color})
  .refine(f => f.fromHeight < f.toHeight, 'Inverted flute');
const lookout = mapped.extend({
  pedestal: z.strictObject({radius: size, height: size}), shaft: z.strictObject({base: size, top: size, height: size}),
  flutes: z.tuple([flute,flute]),
  cornice: z.strictObject({radius: size, depth: size, heights: z.array(size).min(1).max(16)}),
  lantern: z.strictObject({radius: size, width: size, depth: size, base: size, top: size, spring: size, arch: size}),
  cap: z.strictObject({radius: size, base: size, height: size}),
}).refine(({pedestal,shaft,lantern:l,cap,cornice,flutes}) =>
  pedestal.height < shaft.height && shaft.height === l.base && l.base < l.spring && l.spring < l.arch &&
  l.arch < l.top && l.top <= cap.base && cap.base < cap.height && flutes.every(f => f.toHeight <= cap.height) &&
  cornice.heights.every((y,i,a) => y <= cap.base && (!i || a[i-1]!+cornice.depth <= y)), 'Invalid lookout profile');
export const skyline = z.strictObject({
  pyramid, lookout, rotunda: mapped.extend({radius: size, columns: z.int().min(4).max(32)}),
  clock: rotated.extend({height: size.min(73), bays: odd, pitch: size, depth: size.min(8)}),
  glasshouse: rotated.extend({bays: odd.max(13), pitch: size, rise: size}), steeple: model.extend({angle}),
  tapered: mapped.extend({fritAbove: size, ribRange: visibility,
    sections: z.array(z.tuple([size, z.number().positive().max(2)])).min(1).max(32)}),
  hall: anchored.extend({angle, height: size.min(93), portico:z.strictObject({columns:odd, pitch:size, offset:size})}),
  radio: anchored.extend({braces: z.int().min(1).max(12), antenna: z.strictObject({count:z.int().min(1).max(16),pitch:size}),
    shaft: z.array(z.tuple([z.number().min(0).max(500),size,size,size])).min(1).max(16)}),
  lighthouse: anchored, stadium: foot, pagoda: anchored.extend({height: size}),
}).refine(s => {
  const ids = Object.values(s).flatMap(m => 'way' in m ? [m.way] : []);
  return new Set(ids).size === ids.length && s.tapered.sections.every(([y],i,a) => !i || y > a[i-1]![0]) &&
    s.radio.shaft.every(([lo,hi],i,a) => lo < hi && (!i || lo === a[i-1]![1]));
}, 'Invalid skyline');

export const peninsula = z.strictObject({terrain, span, bay, harbor, districts, frontages, skyline,
  stucco: z.array(color).min(1).max(32)});

export function peninsulaFootprints({span,frontages,skyline:s}: z.infer<typeof peninsula>) {
  return [...span.toll.replace,span.cafe.foot,...span.vistaRoofs.feet,...frontages.steiner.houses.map(h => h.foot),
    s.pyramid.foot,s.lookout.foot,s.rotunda.foot,s.clock.foot,s.glasshouse.foot,s.tapered.foot,
    s.hall.foot,s.radio.foot,s.lighthouse.foot,s.stadium,s.pagoda.foot];
}
