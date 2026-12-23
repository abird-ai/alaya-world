import {z as schema} from 'zod';
import {profiledRibbon} from '../../../packages/sdk/src/index.ts';
import {color,coordinate,eastWest,point,size,visibility,way} from '../shapes.ts';

const slope = size.max(.25),fraction = size.lt(1);
const carriageway = schema.strictObject({
  start:coordinate,slip:coordinate,end:coordinate,ramp:schema.strictObject({toe:coordinate,run:size}),up:slope,walk:slope,
}).refine(p => p.start<p.slip && p.slip<p.end, 'Invalid approach');
const approach = eastWest.safeExtend({up:slope,down:slope});
const marks = schema.array(coordinate).min(1).max(64).refine(a => new Set(a).size===a.length,'Duplicate bearing');
const route = schema.enum(['main','westRamp','eastRamp','west','east','westSlip','eastSlip',
  'north','northSlip','south','southSlip','merdeka']);
const alignment = schema.strictObject({
  way,route,kind:schema.enum(['motorway','motorway_link','primary','trunk','trunk_link','footway']),
  flags:schema.int().min(0).max(255),grade:schema.int().positive().max(127),half:size,lanes:schema.int().min(1).max(15),
  line:schema.array(schema.tuple([coordinate,coordinate])).min(2).max(65),
});
const profile = schema.strictObject({
  center:point,range:visibility,reach:visibility,near:visibility,raisedNode:way,
  channel:marks,basin:marks,river:marks,turn:point,alignment:fraction,
  crest:coordinate,peak:size,low:size,climb:slope,descent:slope,
  merdeka:approach.safeExtend({rise:size}),west:carriageway,east:carriageway,north:approach,south:approach,
  step:size.min(1).max(50),headroom:size,
  deck:schema.strictObject({main:size,link:size,path:size,lip:size,width:fraction,
    road:color,walk:color,soffit:color,bottom:color,edge:color}),
  mark:schema.strictObject({half:size,height:size,color}),
  rail:schema.strictObject({curb:size,wall:color,height:size,depth:size,color,pitch:size.min(.5),
    from:size,to:size,radius:size,post:color}),
  pier:schema.strictObject({foot:size,depth:size,width:fraction,reach:size,base:coordinate,lift:fraction,
    seat:size,cap:size,stem:color,head:color,trim:color}),
  ways:schema.array(alignment).min(1).max(96),
});

// Map layers set stacking order, not elevations. Carry the main decks
// through the bend; the Ophir slips descend independently underneath.
function level(p:schema.output<typeof profile>,r:schema.output<typeof route>,x:number,z:number) {
  const {merdeka:m,west,east,north,south} = p;
  if (r==='merdeka') return Math.max(0,Math.min(m.rise,(x-m.west)*m.up,(m.east-x)*m.down));
  if (r==='westRamp' || r==='eastRamp') {
    const {toe,run} = (r==='westRamp' ? west : east).ramp;
    return Math.max(0,p.low*(toe-x)/run);
  }
  const fall = ((r==='westSlip' ? west : east).end-z)*p.descent;
  let y = Math.min(p.peak,fall,p.low+Math.max(0,p.crest-x)*p.climb);
  switch (r) {
    case 'west': y = Math.min(y,(z-west.start)*west.up); break;
    case 'westSlip': y = Math.min(y,(z-west.slip)*west.walk); break;
    case 'east': y = Math.min(y,(z-east.start)*east.up); break;
    case 'eastSlip': y = Math.min(y,(z-east.slip)*east.walk); break;
    case 'north': case 'northSlip':
      y = Math.min(y,(x-north.west)*north.up);
      if (r==='northSlip') y = Math.min(y,(north.east-x)*north.down);
      break;
    case 'south': case 'southSlip':
      y = Math.min(y,(x-south.west)*south.up);
      if (r==='southSlip') y = Math.min(y,(south.east-x)*south.down);
  }
  return Math.max(0,y);
}

export const parkway = profile.transform((p,ctx) => {
  const {center,range,reach,near,raisedNode,deck,rail,pier,mark,ways} = p;
  if (new Set(ways.map(w => w.way)).size!==ways.length || near>reach || p.low>=p.peak ||
      deck.lip>=Math.min(deck.path,deck.link,deck.main) || rail.from>=rail.to || rail.to>rail.height ||
      pier.cap<=pier.seat || pier.base>0 || rail.curb>=rail.height-rail.depth) {
    ctx.addIssue({code:'custom',message:'Invalid elevated network or section'});
    return schema.NEVER;
  }
  const runs = [];
  let work = 0;
  for (const [i,{line,route,...binding}] of ways.entries()) {
    const road = binding.kind!=='footway',river = route==='merdeka';
    const main = route==='main' || route==='westRamp' || route==='eastRamp';
    const depth = !road ? deck.path : main ? deck.main : deck.link;
    const legs = [];
    for (let j=1;j<line.length;j++) {
      const [x,z] = line[j-1],[bx,bz] = line[j],dx = bx-x,dz = bz-z;
      const n = Math.hypot(dx,dz),steps = Math.ceil(n/p.step);
      work += steps;
      if (n<=.01 || steps>128 || work>2048) {
        ctx.addIssue({code:'custom',path:['ways',i,'line',j],message:'Invalid viaduct length or work budget'});
        return schema.NEVER;
      }
      const levels = Array.from({length:steps+1},(_,k) => level(p,route,x+dx*(k/steps),z+dz*(k/steps)));
      // Select whole bearing rows across the water, never by link count.
      const across = river || z<p.turn.z && x>p.turn.x;
      const delta = across ? dx : dz,marks = river ? p.river : across ? p.basin : p.channel;
      const bearings = road && (main || river) && Math.abs(delta/n)>p.alignment
        ? marks.map(s => (s-(across ? x : z))/delta).filter(t => t>=0 && t<1) : [];
      legs.push({end:{x:bx,z:bz},levels,bearings});
    }
    const [x,z] = line[0];
    const result = profiledRibbon.safeParse({start:{x,z},half:binding.half,depth,headroom:p.headroom,pitch:rail.pitch,legs});
    if (!result.success) {
      ctx.addIssue({code:'custom',path:['ways',i],message:result.error.issues[0].message});
      return schema.NEVER;
    }
    runs.push({...binding,...result.data,road});
  }
  const {width,lip,road,walk,soffit,bottom,edge} = deck;
  return {center,range,reach,near,raisedNode,runs,deck:{width,lip,road,walk,soffit,bottom,edge},rail,mark,pier};
});
