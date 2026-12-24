import {z} from 'zod';
import {twinDeck} from '../spans.ts';
import {profiles,rotated,validProfiles} from '../landmarks.ts';
import {building} from '../perimeter.ts';
import {readElevation,validSurvey} from '../streets/survey.ts';
import {slug} from '../../compiler.ts';
import {balustrade,deck} from '../../../packages/sdk/src/index.ts';
import {anchored, angle, bounds, color, coordinate, eastWest, foot, label, northSouth, point, pose, size, visibility, way, ways, wall, trace, surveyedWay, surveyPoints} from '../shapes.ts';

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
const guides=z.strictObject({lanes:z.int().min(1).max(6),fan:size,solid:size,step:size.max(1).optional()});
const apron=z.strictObject({entry:size,exit:size,before:sections,after:sections,hold:size,half:size.max(22),end:size,shift:size,
  guides:guides.optional()});
const booths=z.strictObject({canopy:slug,island:slug,signal:slug,pairs:z.int().min(1).max(6),pitch:size.min(3),roof:size});
const toll = z.strictObject({
  plaza: point, split: point, merge: point, replace: z.array(foot).min(1).max(64),
  apron:apron.refine(a=>a.hold<Math.min(a.entry,a.exit) && a.end+a.shift<a.half,'Invalid toll taper'),
  booths,
}).refine(({apron:a,booths:b})=>b.pairs*b.pitch+.55<=Math.min(20,a.half),'Booths outside canopy')
  .refine(t => Math.hypot(t.split.x-t.merge.x,t.split.z-t.merge.z) > 1, 'Invalid toll axis')
  .refine(({apron:{end,half,guides:g},booths:{pitch,pairs}})=>!g||
    end<=g.fan&&g.fan<g.solid&&g.solid<half&&
    (g.step===undefined||Math.abs(g.step*half-pitch)*(pairs-1)<=.55),'Invalid plaza guides');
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
  walk:z.strictObject({detail:z.tuple([visibility,visibility]),camera:visibility,paving:color,joints:color,
    sign:z.strictObject({setback:size.max(24),offset:size.max(12)}).optional()}),
  rail:balustrade,
}).refine(({road,lines,lamp,truss,arch,walk})=>road.approach<=road.half && lamp.post<road.approach &&
  arch.crest>arch.fall &&
  truss.offset<road.half && truss.leg<road.half && arch.offset<road.half && walk.camera<=walk.detail[0] &&
  lines.offsets.every((n,i)=>n+lines.half<lamp.post && (!i||n-lines.offsets[i-1]>2*lines.half)),'Invalid span finish');

const signedWay=z.int().min(-0xffffffff).max(0xffffffff).refine(n=>n!==0);
const approachOrder=z.array(signedWay).min(1).max(64);
const plazaRange=z.tuple([size.max(250),range.max(900)]);
const connection=z.strictObject({
  schema:z.literal(1),south:approachOrder,north:approachOrder,stop:z.int().min(1).max(128),
  pairs:z.array(z.tuple([way,way])).min(1).max(32),
  extent:z.tuple([range.max(1000),range.max(4000)]),
  labels:z.tuple([size.max(60),size.max(90),size.max(6)]),
  plaza:z.union([plazaRange,z.tuple([size.max(250),range.max(900),range.max(900)])]),
  clear:z.tuple([size.max(48),size.max(48),size.max(48)]),
});
const approaches=connection.omit({pairs:true,plaza:true});
const mapped=approaches.extend({clear:z.tuple([size.max(48),size.max(48)])});
const crossingWall=wall.extend({way:way.optional()}).transform(({outline,...source})=>({...trace(outline),...source}));
const lane=surveyedWay.refine(r=>(r.kind==='motorway'||r.kind==='motorway_link')&&
  !r.grade&&(r.flags===1||r.flags===9),'Expected a forward surface lane');

// The source pairs complete surveys by booth. City 1 stores all entries
// before all exits. Derive the taper from the same two junctions.
export const plaza=z.strictObject({
  schema:z.literal(1),center:point,range:plazaRange,
  apron:apron.omit({entry:true,exit:true,shift:true}),booths:booths.omit({pairs:true}),
  lanes:z.array(z.tuple([lane,lane])).min(2).max(12),
  walls:z.array(crossingWall).min(1).max(64),
}).transform(({center,range,apron,booths,lanes,walls},ctx)=>{
  const [first,last]=lanes[0]!;
  const split={x:first.foot.x,z:first.foot.z},merge=surveyPoints(last).at(-1)!;
  const dx=merge.x-split.x,dz=merge.z-split.z,length=Math.hypot(dx,dz);
  const across=(p:typeof center)=>((p.x-center.x)*dz-(p.z-center.z)*dx)/length;
  const along=(p:typeof center)=>((p.x-center.x)*dx+(p.z-center.z)*dz)/length;
  if(walls.some(w=>surveyPoints(w).some(p=>Math.hypot(p.x-center.x,p.z-center.z)>range[0]))){
    ctx.addIssue({code:'custom',message:'Wall outside plaza replacement margin'});
    return z.NEVER;
  }
  const pairs=lanes.length/2;
  if(length<=1||!Number.isInteger(pairs)||lanes.some(([a,b],i)=>{
    const mid=b.foot,offset=(i+.5-pairs)*booths.pitch;
    return Math.abs(along(mid))>apron.hold||Math.max(a.half,b.half)>booths.pitch/2||
      Math.abs(across(mid)-offset)>Math.min(a.half,b.half);
  })){
    ctx.addIssue({code:'custom',message:'Mismatched plaza lane order or alignment'});
    return z.NEVER;
  }
  // Quantize only the derived profile, never a survey coordinate.
  const cm=(v:number)=>Math.round(v*100)/100;
  const plan=toll.safeParse({plaza:center,split,merge,replace:walls.map(w=>w.foot),
    apron:{...apron,entry:cm(-along(split)),exit:cm(along(merge)),shift:cm(across(split))},
    booths:{...booths,pairs}});
  if(!plan.success){
    ctx.addIssue({code:'custom',message:plan.error.issues[0]!.message});
    return z.NEVER;
  }
  return {plan:plan.data,range,walls,lanes};
});

const plazaSelection=z.discriminatedUnion('schema',[toll.safeExtend({schema:z.undefined().optional()}),plaza]);

export const span = z.strictObject({
  connection:z.union([connection,approaches,mapped]).optional(),
  finish,
  place:slug,traffic,wallRange:visibility.optional(),
  walk: z.strictObject({count: z.int(), halfWidth: size, margin: size, lip: size, landing: size, through: size}),
  mouth: z.strictObject({offset: size, width: size, first: size, last: z.number().min(-50).negative()}),
  carriageway: z.strictObject({offset: size, drop: size}),
  signs:z.strictObject({plaza:label.optional(),cafe:label.optional(),walk:label,north:label,south:label}),
  labels: z.strictObject({start: label, end: label, plaza: label, trail: label}),
  center: point, name: label, south: point, north: point, sideSpan: size, crest: size, rise: size,
  eastWalk: ways, gap: z.strictObject({before: way, distance: size, via: z.array(point).min(1).max(32)}),
  approach: ways.optional(), vista: ways.optional(), vistaStop: way.optional(), portals: z.strictObject({south: portal, north: portal}),
  profile, roadway, approaches: northSouth, toll:plazaSelection.nullable(), cafe: anchored.extend({angle,eaves:slug}).optional(), overlook: pose.extend({focus: point,viewer:slug}).optional(),
  vistaRoofs: z.strictObject({feet: z.array(foot).max(32), height: size}).optional(),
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
  .refine(s => !s.finish.walk.sign || s.finish.walk.sign.offset>s.walk.halfWidth+1.3,'Sign inside sidewalk')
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
const legacy=profiles.extend({
  steeple:rotated,lighthouse: anchored, stadium: foot, pagoda: anchored.extend({height:size.min(28),tiers:z.int().min(1).max(8),
    first:size.min(3),pitch:size.min(2.6),radius:size,taper:size})
    .refine(p=>p.radius-(p.tiers-1)*p.taper>1.46 && p.first+(p.tiers-1)*p.pitch<23,'Invalid pagoda tiers'),
});
export const skyline=z.union([profiles.extend({buildings:z.array(building).min(1).max(24)}),legacy]).refine(s => {
  const ids = Object.values(s).flatMap(m => 'way' in m ? [m.way] : []);
  return new Set(ids).size === ids.length && validProfiles(s);
}, 'Invalid skyline');

const survey = z.strictObject({
  walls:z.array(crossingWall).max(128).optional(),
  ways:z.array(surveyedWay).max(128),
  roads:z.array(surveyedWay).min(1).max(128).optional(),
}).transform(rows=>({schema:1 as const,...rows}));

const elevation=z.unknown().transform((source,ctx)=>{
  try {
    const plan=readElevation(source);
    if(plan.ocean&&!plan.view)return {...plan,ocean:plan.ocean};
  } catch { /* Report at the selected terrain slot. */ }
  ctx.addIssue({code:'custom',message:'Expected a coastal survey with ocean bounds'});
  return z.NEVER;
});

export const peninsula = z.strictObject({survey,wholeHeight:z.number().min(30).max(500).optional(),
  mass:mass.optional(),terrain:z.union([terrain,elevation]).optional(),span,bay:twinDeck.optional(),
  harbor:harbor.optional(),districts:districts.optional(),
  frontages:z.union([legacyFrontages,z.strictObject({compound:bounds})]).optional(),skyline:skyline.optional(),
  stucco: z.array(color).min(1).max(32).optional()}).transform((site,ctx)=>{
  const {span,survey}=site,{connection:join,toll}=span;
  const {walls,ways}=survey;
  // Explicitly retain mapped roads and buildings. An incomplete plaza
  // or missing survey must never silently downgrade to this mode.
  if(toll===null){
    if(!walls&&join&&!('pairs' in join)&&join.clear.length===2&&!span.signs.plaza&&
      !site.terrain&&!site.districts&&!site.frontages&&!site.skyline&&!span.cafe&&!span.overlook&&!span.vistaRoofs)
      return {...site,span:{...span,toll,connection:join},survey:{...survey,walls:[]}};
  }else if(!span.signs.plaza){
    ctx.addIssue({code:'custom',message:'Missing plaza sign'});
    return z.NEVER;
  }else if('plan' in toll){
    if(!walls&&join&&!('pairs' in join)&&join.clear.length===3&&ways.length+2*toll.lanes.length<=128){
      const {plan,range,lanes}=toll;
      const pairs=lanes.map(([a,b])=>[a.way,b.way]);
      const selected=connection.parse({...join,pairs,plaza:range});
      return {...site,span:{...span,toll:plan,connection:selected},
        survey:{schema:survey.schema,roads:survey.roads,walls:toll.walls,ways:[...ways,...lanes.map(([a])=>a),...lanes.map(([,b])=>b)]}};
    }
  }else if(walls&&(!join||'pairs' in join)){
    return {...site,span:{...span,toll,connection:join},survey:{...survey,walls}};
  }
  ctx.addIssue({code:'custom',message:'Expected one complete plaza survey and connection'});
  return z.NEVER;
});

export function peninsulaFootprints({span,frontages,skyline:s}: z.infer<typeof peninsula>) {
  const crossing=[...(span.toll?.replace??[]),...(span.cafe?[span.cafe.foot]:[]),...(span.vistaRoofs?.feet??[]),
    ...(frontages&&'gables' in frontages?frontages.gables?.houses.map(h=>h.foot)??[]:[])];
  if(!s)return crossing;
  return [...crossing,s.pyramid.foot,s.lookout.foot,s.rotunda.foot,s.clock.foot,s.glasshouse.foot,s.tapered.foot,
    s.hall.foot,s.radio.foot,...('buildings' in s?s.buildings.map(b=>b.model.foot!):
      [s.steeple.foot,s.lighthouse.foot,s.stadium,s.pagoda.foot])];
}
