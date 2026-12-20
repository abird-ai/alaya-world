import {z} from 'zod';
import {coordinate,point,size} from './shapes.ts';

// Straight fishing deck on a directed public walk. The crossbar is
// surveyed from negative to positive local offset. Leave the root open.
export const pier = z.strictObject({
  line:z.array(point).min(2).max(128),cross:z.tuple([point,point,point]),
  half:size.min(2).max(8),head:size.min(3).max(12),reach:size.max(60),
  first:size,interval:size.min(8),rods:z.array(coordinate).max(32),
}).transform((p,ctx) => {
  const {line,cross,half,head,reach,first,interval,rods}=p;
  const a=line[0],b=line.at(-1)!,end=Math.hypot(b.x-a.x,b.z-a.z),neck=end-head;
  const ux=(b.x-a.x)/end,uz=(b.z-a.z)/end;
  const along=(q:typeof a) => (q.x-a.x)*ux+(q.z-a.z)*uz;
  const across=(q:typeof a) => (q.z-a.z)*ux-(q.x-a.x)*uz;
  if (!(neck>first && end<=1000 && reach>half) ||
      line.some((q,i) => Math.abs(across(q))>=half-1 || i>0 && along(q)<=along(line[i-1])) ||
      cross[1].x!==b.x || cross[1].z!==b.z ||
      cross.some(q => Math.abs(along(q)-end)>=head-1) ||
      across(cross[0])>=-half || across(cross[2])<=half ||
      cross.some(q => Math.abs(across(q))>reach) ||
      rods.some(t => Math.abs(t)>=reach) || new Set(rods).size!==rods.length) {
    ctx.addIssue({code:'custom',message:'Invalid fishing deck alignment or stations'});
    return z.NEVER;
  }
  const deck=[[0,-half],[neck,-half],[neck,-reach],[end+head,-reach],
    [end+head,reach],[neck,reach],[neck,half],[0,half]];
  const lamps:{at:number;side:number}[]=[];
  for(let at=first;at<neck;at+=interval)lamps.push({at,side:lamps.length%2?-1:1});
  return {schema:1 as const,line,cross,half,head,rods,deck,lamps,neck,end};
});
export type Pier = z.output<typeof pier>;
export function compilePier(source:unknown):Pier {
  return pier.parse(source);
}
