import {z} from 'zod';
import {paint,point,size} from './shapes.ts';

const index = z.int().min(0).max(255);
const course = z.strictObject({top:size,color:paint});
const columns = z.strictObject({
  at:z.array(index).min(1).max(64),sides:z.int().min(3).max(32),radius:size,capital:size,
  base:z.number().min(-50).max(0),plinth:course,neck:size,color:paint,
});
const guardRail = z.strictObject({
  first:index,last:index,pitch:size.min(.25),height:size,depth:size,color:paint,
  lift:size,radius:size,post:paint,
});
const glazing = z.strictObject({
  path:z.array(point).min(2).max(65),half:size,pitch:size.min(.1),glass:paint,
  sills:z.array(course.extend({depth:size})).min(1).max(8),
});
type P = z.output<typeof point>;
const length = (a:P,b:P) => Math.hypot(a.x-b.x,a.z-b.z);

// The outline carries the roof, not a floor or a perimeter wall. Only
// the column bases and explicit screen segments occupy the arcade.
export const canopy = z.strictObject({
  outline:z.array(point).min(3).max(256),surface:paint,lining:paint,soffit:size,
  fascia:z.array(course).min(1).max(8),columns,rail:guardRail.optional(),screen:glazing.optional(),
}).transform(({outline,columns:c,rail,screen,fascia,soffit,...finish},ctx) => {
  const n = outline.length,height = fascia.at(-1)!.top;
  const area = outline.reduce((sum,a,i) => {
    const b = outline[(i+1)%n];
    return sum+a.x*b.z-a.z*b.x;
  },0);
  if (Math.abs(area)<.01 || outline.some((a,i) => length(a,outline[(i+1)%n])<.01) ||
      fascia.some((f,i) => f.top<=(i ? fascia[i-1].top : soffit)) ||
      c.neck<=c.plinth.top || c.neck>=soffit || c.capital<c.radius ||
      c.at.some(i => i>=n) || new Set(c.at).size!==c.at.length) {
    ctx.addIssue({code:'custom',message:'Invalid canopy outline, courses or bearings'});
    return z.NEVER;
  }
  function guard(r:z.output<typeof guardRail>) {
    const {first,last,pitch,...section} = r;
    if (first>=last || last>=n || r.height<=r.depth || r.lift<r.height-r.depth || r.lift>r.height) {
      ctx.addIssue({code:'custom',message:'Invalid rail extent or section'});
      return z.NEVER;
    }
    // A joint post belongs to the outgoing edge only.
    const posts = outline.slice(first,last).map((a,i) => Math.ceil(length(a,outline[first+i+1])/pitch));
    if (posts.reduce((sum,n) => sum+n,0)>2048)
      ctx.addIssue({code:'custom',message:'Canopy exceeds post budget'});
    return {...section,first,posts};
  }
  function wall({path,half,pitch,glass,sills}:z.output<typeof glazing>) {
    const panes = sills.map(({top:lo},i) => {
      const next = sills[i+1],hi = next ? next.top-next.depth : soffit;
      if (lo>=hi) ctx.addIssue({code:'custom',message:'Overlapping screen courses'});
      return {lo,hi};
    });
    const panels = path.slice(1).map((b,i) => {
      const a = path[i],d = length(a,b),bays = Math.ceil(d/pitch);
      if (d<.01 || bays>128) {
        ctx.addIssue({code:'custom',message:'Invalid screen segment or bay count'});
        return z.NEVER;
      }
      const dx = (b.z-a.z)/d*half,dz = -(b.x-a.x)/d*half;
      const side = (p:P,k:number) => ({x:p.x+k*dx,z:p.z+k*dz});
      return {a,b,bays,contact:[side(a,-1),side(b,-1),side(b,1),side(a,1)]};
    });
    return {panels,sills,panes,glass};
  }
  return {schema:1 as const,outline,height,soffit,...finish,fascia,columns:c,
    rail:rail && guard(rail),screen:screen && wall(screen)};
});

export type Canopy = z.output<typeof canopy>;
export function compileCanopy(source:unknown): Canopy {
  return canopy.parse(source);
}
