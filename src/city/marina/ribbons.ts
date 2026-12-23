import {z} from 'zod';
import {ribbon} from '../../../packages/sdk/src/index.ts';
import {color,coordinate,northSouth,point,size,way} from '../shapes.ts';

const fraction = z.number().positive().lt(1);
const approach = northSouth.safeExtend({radius:size,shrink:fraction});
const deck = z.strictObject({depth:size,bottom:color,road:color,mark:fraction,line:color,cycleway:color,footway:color});
const rim = z.strictObject({height:size,depth:size,color});
const rail = z.strictObject({pitch:size,post:size,color,curb:rim.omit({depth:true}),lower:rim,upper:rim});
const pier = z.strictObject({seat:size,reach:fraction,depth:size,foot:fraction,base:size,cap:fraction,stem:color,color});
const leg = z.strictObject({way,end:point,half:size,lanes:z.int().min(1).max(15),taper:size.optional()});
const run = z.strictObject({kind:z.enum(['secondary','cycleway','footway']),start:point,legs:z.array(leg).min(1).max(16)});
const marks = z.array(coordinate).min(1).max(64);

// Inlay markings alongside the asphalt, not as coplanar overlays.
// Edges are signed fractions of the local half-width, including tapers.
function surface(d:z.output<typeof deck>,kind:z.output<typeof run>['kind'],lanes:number) {
  if (kind!=='secondary') return [{edge:1,color:d[kind],asphalt:false}];
  const bands = [];
  for (let i=1;i<lanes;i++) {
    const x = 2*i/lanes-1;
    bands.push({edge:x-d.mark,color:d.road,asphalt:true},{edge:x+d.mark,color:d.line,asphalt:false});
  }
  bands.push({edge:1,color:d.road,asphalt:true});
  return bands;
}

export const bayfront = z.strictObject({
  road:approach,path:approach,crest:coordinate,rise:size,bend:fraction,slope:size,clearance:size,
  bearings:marks,shoulders:marks,deck,rail,pier,runs:z.array(run).length(4),
}).transform(({road,path,deck,rail,pier,runs,...profile},ctx) => {
  const {curb,lower,upper} = rail;
  if (curb.height>=lower.height-lower.depth || lower.height>=upper.height-upper.depth ||
    pier.seat>=profile.clearance || pier.cap>=pier.foot || deck.depth>=profile.clearance ||
    runs.filter(r => r.kind==='secondary').length!==2 || !runs.some(r => r.kind==='footway') || !runs.some(r => r.kind==='cycleway')) {
    ctx.addIssue({code:'custom',message:'Invalid Bayfront sections or rail clearance'});
    return z.NEVER;
  }
  const ways = new Set<number>(),crossings = [];
  for (const [i,{kind,start,legs}] of runs.entries()) {
    const roadbed = kind==='secondary';
    const {north:from,south:to,radius,shrink} = roadbed ? road : path;
    const result = ribbon.safeParse({...profile,from,to,axis:{x:0,z:1},pitch:rail.pitch,start,
      legs:legs.map(({end,half,taper}) => ({end,half,taper}))});
    if (!result.success) {
      ctx.addIssue({code:'custom',path:['runs',i],message:result.error.issues[0].message});
      return z.NEVER;
    }
    const {spans,...alignment} = result.data;
    const parts = spans.map((span,j) => {
      const {way,lanes,half} = legs[j],previous = legs[j-1];
      if (previous?.way===way ? previous.half!==half || previous.lanes!==lanes : ways.has(way))
        ctx.addIssue({code:'custom',path:['runs',i,'legs',j],message:'Inconsistent bridge way'});
      if (roadbed && deck.mark*lanes>=1)
        ctx.addIssue({code:'custom',path:['runs',i,'legs',j],message:'Overlapping lane markings'});
      ways.add(way);
      return {...span,way,lanes,bands:surface(deck,kind,lanes)};
    });
    crossings.push({...alignment,kind,grade:2,oneWay:roadbed,radius,shrink,parts});
  }
  return {runs:crossings,pier,depth:deck.depth,bottom:deck.bottom,
    rims:[{...curb,depth:deck.depth+curb.height},upper,lower],height:upper.height,
    post:{radius:rail.post,color:rail.color,intervals:[[curb.height,lower.height-lower.depth],[lower.height,upper.height-upper.depth]]}};
});
