import {z} from 'zod';
import {building} from '../perimeter.ts';
import {readElevation,validSurvey} from '../streets/survey.ts';
import {slug} from '../../compiler.ts';
import {balustrade,deck} from '../../../packages/sdk/src/index.ts';
import {anchored, angle, bounds, color, coordinate, eastWest, foot, label, northSouth, point, pose, size, visibility, way, ways, wall, trace, surveyedWay} from '../shapes.ts';

const slope = z.number().min(-1).max(1);
const edge = northSouth.safeExtend({origin: point, slope});
const grid = z.strictObject({west: coordinate, north: coordinate, pitch:z.number(), columns:z.int(), rows:z.int()});
const headlands = z.strictObject({corner: point, landTo: coordinate, west: point, east: point})
  .refine(({west,east,corner,landTo}) => west.x < east.x && east.x <= corner.x && corner.x <= landTo &&
    east.z < west.z && west.z <= corner.z, 'Invalid headland cut');
const range = z.number().positive().max(10000);
const mass = z.strictObject({
  sky:z.tuple([range,size.max(80),range]).refine(([base,,limit])=>limit>base).optional(),
  cell:size.min(30),half:size,growth:size,cap:size,high:size,low:size,
  min:range,facade:range,middle:range,far:range,land:range,
}).refine(m=>m.half<=m.cap && 2*m.cap<=m.cell && m.low<m.high && m.min<m.facade && m.facade<m.middle &&
  m.middle<m.far && m.far<=m.land,'Invalid distant block profile');
export const terrain = z.strictObject({
  grid, grade: z.array(z.tuple([coordinate,coordinate,z.int().min(-32768).max(32767)])).max(32),
  ocean: eastWest, beaches: z.array(edge).max(16), headlands, park: northSouth.safeExtend({east: coordinate}), presidio: point,
}).refine(validSurvey, 'Invalid relief grid or duplicate grade sample');

const portal = point.extend({node: z.int().min(0).max(0xffffffff), rail: point});
const incline = slope.positive().max(.2);
const profile = z.strictObject({
  south: z.strictObject({start: coordinate, height: size, slope: incline}),
  north: z.strictObject({slope: incline, bend: coordinate, extra: incline}),
});
const interval = size.min(3).max(50);
const roadway = z.strictObject({
  steps:z.strictObject({road:interval,walk:interval,return:interval}),
  lamps:z.strictObject({first:size,pitch:size.min(10),detail:visibility}),
  joint: z.strictObject({p: point, r: point.refine(r => Math.abs(Math.hypot(r.x,r.z)-1) < .15)}),
  southRun: size, northEnd: coordinate, trestles: northSouth, fort: northSouth,
  arch: z.strictObject({station: coordinate, half: size}),
});
const sections = z.int().min(2).max(64);
const toll = z.strictObject({
  plaza: point, split: point, merge: point, replace: z.array(foot).min(1).max(64),
  apron:z.strictObject({entry:size,exit:size,before:sections,after:sections,hold:size,half:size.max(22),end:size,shift:size})
    .refine(a=>a.hold<Math.min(a.entry,a.exit) && a.end+a.shift<a.half,'Invalid toll taper'),
  booths:z.strictObject({canopy:slug,island:slug,signal:slug,pairs:z.int().min(1).max(6),pitch:size.min(3),roof:size}),
}).refine(({apron:a,booths:b})=>b.pairs*b.pitch+.55<=Math.min(20,a.half),'Booths outside canopy')
  .refine(t => Math.hypot(t.split.x-t.merge.x,t.split.z-t.merge.z) > 1, 'Invalid toll axis');
// Scenic lanes follow the already checked sections, not the driving graph.
const traffic = z.strictObject({
  range:size.min(200),margin:size.min(100),near:size,seed:z.int().min(16).max(65535),
  lanes:z.array(z.strictObject({offset:size.min(1.5).max(9),speed:size.min(3).max(40),spacing:size.min(30)})).min(1).max(4),
}).refine(t=>t.near<t.margin && t.margin<t.range &&
  t.lanes.every(({offset},i,a)=>!i || offset>=a[i-1].offset+2.5),'Invalid bridge traffic');
const finish = z.strictObject({
  range:z.number().positive().max(12000),
  road:z.strictObject({half:size.max(30),approach:size.min(6),asphalt:color,divider:color,kerb:color}),
  lines:z.strictObject({offsets:z.array(size).min(2).max(8),half:size.max(.2),dash:size.max(10),median:color,lane:color}),
  lamp:z.strictObject({post:size,model:slug,glow:color}),
  truss:z.strictObject({offset:size,depth:size.min(2).max(15),clearance:size.min(2.5),trestleEvery:z.int().min(2).max(12),leg:size,brace:size.min(5)}),
  arch:z.strictObject({offset:size,crest:size,fall:size,steps:z.int().min(4).max(32),radius:size.max(2),foot:color}),
  walk:z.strictObject({detail:z.tuple([visibility,visibility]),camera:visibility,paving:color,joints:color}),
  rail:balustrade,
}).refine(({road,lines,lamp,truss,arch,walk})=>road.approach<=road.half && lamp.post<road.approach &&
  arch.crest>arch.fall &&
  truss.offset<road.half && truss.leg<road.half && arch.offset<road.half && walk.camera<=walk.detail[0] &&
  lines.offsets.every((n,i)=>n+lines.half<lamp.post && (!i||n-lines.offsets[i-1]>2*lines.half)),'Invalid span finish');

const signedWay=z.int().min(-0xffffffff).max(0xffffffff).refine(n=>n!==0);
const approachOrder=z.array(signedWay).min(1).max(64);
const connection=z.strictObject({
  schema:z.literal(1),south:approachOrder,north:approachOrder,stop:z.int().min(1).max(128),
  pairs:z.array(z.tuple([way,way])).min(1).max(32),
  extent:z.tuple([range.max(1000),range.max(4000)]),
  labels:z.tuple([size.max(60),size.max(90),size.max(6)]),
  plaza:z.tuple([size.max(250),range.max(900),range.max(900)]),
  clear:z.tuple([size.max(48),size.max(48),size.max(48)]),
});
export const span = z.strictObject({
  connection:connection.optional(),
  finish,
  place:slug,traffic,
  walk: z.strictObject({count: z.int(), halfWidth: size, margin: size, lip: size, landing: size, through: size}),
  mouth: z.strictObject({offset: size, width: size, first: size, last: z.number().min(-50).negative()}),
  carriageway: z.strictObject({offset: size, drop: size}),
  signs:z.strictObject({plaza:label,cafe:label,walk:label,north:label,south:label}),
  labels: z.strictObject({start: label, end: label, plaza: label, trail: label}),
  center: point, name: label, south: point, north: point, sideSpan: size, crest: size, rise: size,
  eastWalk: ways, gap: z.strictObject({before: way, distance: size, via: z.array(point).min(1).max(32)}),
  approach: ways.optional(), vista: ways.optional(), vistaStop: way.optional(), portals: z.strictObject({south: portal, north: portal}),
  profile, roadway, approaches: northSouth, toll, cafe: anchored.extend({angle,eaves:slug}), overlook: pose.extend({focus: point,viewer:slug}),
  vistaRoofs: z.strictObject({feet: z.array(foot).max(32), height: size}),
}).transform((s,ctx)=>{
  const c=s.connection;
  if (c ? s.approach || s.vista || s.vistaStop : !s.approach || !s.vista || !s.vistaStop) {
    ctx.addIssue({code:'custom',message:'Expected one approach selection'});
    return z.NEVER;
  }
  const approach=c?c.south.map(Math.abs):s.approach!,vista=c?c.north.map(Math.abs):s.vista!;
  return {...s,approach,vista,vistaStop:c?vista.at(-1)!:s.vistaStop!};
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
  range:visibility,
  fleets: z.array(fleet).max(8).refine(a => a.reduce((n,f) => n+f.count*f.rows.length,0) <= 256, 'Too many boats'),
  floats: z.strictObject({range:visibility,sway:size.max(12),width:size.min(7),depth:size.min(5).max(16),
    start: point, interval: size.min(8), count: z.int().min(1).max(32), angle})
    .refine(f=>f.interval>=f.width,'Overlapping floats'),
});
const marquee = pose.extend({text: label, width: size.min(2).max(40), bottom: size.min(2).max(20)});
const districts = z.strictObject({
  range:visibility,
  bunting:z.strictObject({count:sections,pitch:interval,half:size.max(20),pennants:sections}).optional(),
  lanterns:z.strictObject({count:sections,pitch:interval,start:size,pairs:z.int().min(1).max(8),spacing:size.min(1)})
    .refine(l=>l.pairs*l.spacing<6,'Lantern outside wire').optional(),
  border:z.strictObject({pitch:size.min(1),offset:size.max(12),clear:size,margin:size.max(4),tint:color})
    .refine(b=>b.clear<b.offset,'Border inside road').optional(),
  pier: marquee.optional(), wharf: marquee.optional(), gate: pose.extend({focus: point}).optional(),
  tram: pose.extend({range:visibility,offset:size.max(4),gauge:size.max(1),focus: point, track: size.max(30), bays: z.int().min(1).max(128), radius: size}).optional(),
  column: pose.optional(), flags: z.strictObject({focus: point, poles: z.array(point).max(32)}).optional(),
  bends: point.optional(), clearings: z.array(z.strictObject({center: point, halfWidth: size, halfDepth: size})).max(64).optional(),
  forest: z.strictObject({westOf: coordinate, northOf: coordinate, belt: z.number().positive().max(2000),
    step:z.int().min(10).max(50),jitter:size,range:size,threshold:slope})
    .refine(f=>f.jitter*2<f.step,'Overlapping planting grid').optional(),
});
const legacyFrontages = z.strictObject({
  row:z.strictObject({min:size,max:size.max(60),floor:size.min(2),bay:size.min(2),base:size,
    shop:size.min(2),detail:visibility,mural:size}).refine(r=>r.base<r.min && r.min<r.max,'Invalid shop band'),
  gables:z.strictObject({angle,first:size.min(10),height:size.min(10),rise:size.min(2),depth:size.min(8),
    houses:z.array(anchored).min(1).max(8)}).optional(),
  compound:bounds,
  corridors:z.array(z.strictObject({axis:z.enum(['x','z']),from:coordinate,to:coordinate,origin:point,slope,half:size,
    murals:z.boolean(),solid:z.boolean()}).refine(c=>c.from<c.to,'Invalid frontage corridor')).max(16),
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
const profiles = z.strictObject({
  pyramid, lookout, rotunda: mapped.extend({radius: size, columns: z.int().min(4).max(32)}),
  clock: rotated.extend({height: size.min(73), bays: odd, pitch: size, depth: size.min(8)}),
  glasshouse: rotated.extend({bays: odd.max(13), pitch: size, rise: size}),
  tapered: mapped.extend({fritAbove: size, ribRange: visibility,
    sections: z.array(z.tuple([size, z.number().positive().max(2)])).min(1).max(32)}),
  hall: anchored.extend({angle, height: size.min(93), portico:z.strictObject({columns:odd, pitch:size, offset:size})}),
  radio: anchored.extend({braces: z.int().min(1).max(12), antenna: z.strictObject({count:z.int().min(1).max(16),pitch:size}),
    shaft: z.array(z.tuple([z.number().min(0).max(500),size,size,size])).min(1).max(16)}),
});
const legacy=profiles.extend({
  steeple:rotated,lighthouse: anchored, stadium: foot, pagoda: anchored.extend({height:size.min(28),tiers:z.int().min(1).max(8),
    first:size.min(3),pitch:size.min(2.6),radius:size,taper:size})
    .refine(p=>p.radius-(p.tiers-1)*p.taper>1.46 && p.first+(p.tiers-1)*p.pitch<23,'Invalid pagoda tiers'),
});
export const skyline=z.union([profiles.extend({buildings:z.array(building).min(1).max(24)}),legacy]).refine(s => {
  const ids = Object.values(s).flatMap(m => 'way' in m ? [m.way] : []);
  return new Set(ids).size === ids.length && s.tapered.sections.every(([y],i,a) => !i || y > a[i-1]![0]) &&
    s.radio.shaft.every(([lo,hi],i,a) => lo < hi && (!i || lo === a[i-1]![1]));
}, 'Invalid skyline');

const survey = z.strictObject({
  walls:z.array(wall.extend({way:way.optional()}).transform(({outline,...source})=>({...trace(outline),...source}))).max(128),
  ways:z.array(surveyedWay).max(128),
}).transform(rows=>({schema:1 as const,...rows}));

const elevation=z.unknown().transform((source,ctx)=>{
  try {
    const plan=readElevation(source);
    if(plan.ocean)return {...plan,ocean:plan.ocean};
  } catch { /* Report at the selected terrain slot. */ }
  ctx.addIssue({code:'custom',message:'Expected a coastal survey with ocean bounds'});
  return z.NEVER;
});

export const peninsula = z.strictObject({survey,mass:mass.optional(),terrain:z.union([terrain,elevation]),span,bay,
  harbor:harbor.optional(),districts,frontages:z.union([legacyFrontages,z.strictObject({compound:bounds})]).optional(),skyline,
  stucco: z.array(color).min(1).max(32).optional()});

export function peninsulaFootprints({span,frontages,skyline:s}: z.infer<typeof peninsula>) {
  return [...span.toll.replace,span.cafe.foot,...span.vistaRoofs.feet,...(frontages&&'gables' in frontages?frontages.gables?.houses.map(h=>h.foot)??[]:[]),
    s.pyramid.foot,s.lookout.foot,s.rotunda.foot,s.clock.foot,s.glasshouse.foot,s.tapered.foot,
    s.hall.foot,s.radio.foot,...('buildings' in s?s.buildings.map(b=>b.model.foot!):
      [s.steeple.foot,s.lighthouse.foot,s.stadium,s.pagoda.foot])];
}
