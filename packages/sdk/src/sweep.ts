import {z} from 'zod';
import {planarLength,point,size} from './shapes.ts';

// Path distance, not the grade axis. A side platform meets the tangent at
// one interior joint. The rail and walking surface use the same mouth.
const branch = z.strictObject({index:z.int().positive(),depth:size});
export const sweep = z.strictObject({
  deck:z.string().regex(/^[a-z][a-z0-9-]{0,47}$/),spine:z.array(point).min(2).max(256),
  rail:z.strictObject({from:z.number().nonnegative(),to:size}),step:size.min(.5),
  platform:z.strictObject({halfWidth:size,inset:size,radius:size,side:z.union([z.literal(-1),z.literal(1)]),
    arms:z.array(branch).max(32)}),
}).transform(({deck,spine,rail,step,platform},ctx) => {
  const {halfWidth,inset,radius,side,arms} = platform;
  const chain = [0];
  for (let i=1;i<spine.length;i++) {
    const a = spine[i-1],b = spine[i],d = planarLength(b.x-a.x,b.z-a.z);
    if (d<.01 || chain[i-1]+d>500) {
      ctx.addIssue({code:'custom',path:['spine',i],message:'Invalid sweep segment or length'});
      return z.NEVER;
    }
    chain.push(chain[i-1]+d);
  }
  const length = chain.at(-1)!;
  if (rail.from>=rail.to || rail.to>length || radius<=inset) {
    ctx.addIssue({code:'custom',message:'Invalid rail extent or platform nose'});
    return z.NEVER;
  }
  const tangents = spine.map((_,i) => {
    const a = spine[Math.max(0,i-1)],b = spine[Math.min(i+1,spine.length-1)];
    const x = b.x-a.x,z = b.z-a.z,d = planarLength(x,z);
    if (d<.01) ctx.addIssue({code:'custom',path:['spine',i],message:'Degenerate tangent'});
    return {x:x/d,z:z/d};
  });
  let last = rail.from;
  const views = [];
  for (const [i,{index,depth}] of arms.entries()) {
    const s = chain[index];
    if (index>=spine.length-1 || depth<=inset || s-halfWidth<=last || s+halfWidth>=rail.to) {
      ctx.addIssue({code:'custom',path:['platform','arms',i],message:'Missing joint or overlapping platform mouths'});
      return z.NEVER;
    }
    const a = spine[index],u = tangents[index],out = {x:side*u.z,z:-side*u.x};
    views.push({index,a,b:{x:a.x+out.x*depth,z:a.z+out.z*depth},u,out});
    last = s+halfWidth;
  }
  const stations = arms.map(({index}) => chain[index]);
  const cuts = [...new Set([rail.from,rail.to,...chain,...stations.flatMap(s => [s-halfWidth,s+halfWidth])])];
  for (let s=0;s<length-step/2;s+=step) if (cuts.every(c => Math.abs(c-s)>Math.min(.45,step/2))) cuts.push(s);
  cuts.sort((a,b) => a-b);
  const arc = Array.from({length:13},(_,i) => {
    const angle = (i-6)*2*Math.PI/24;
    return {along:halfWidth*Math.sin(angle),out:-inset+radius*Math.cos(angle)};
  });
  return {schema:1 as const,deck,spine,chain,tangents,views,rail,side,halfWidth,inset,arc,cuts};
});

export type Sweep = z.output<typeof sweep>;
export function compileSweep(source:unknown): Sweep {
  return sweep.parse(source);
}
