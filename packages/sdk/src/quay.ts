import {z} from 'zod';
import {bounds,point,size} from './shapes.ts';

const stations = z.array(size).max(64);
const offset = z.number().min(-40).max(40);
const post = z.strictObject({u:size,v:offset});

// Straight upper walk with an axial ramp at each end. Positive offsets
// are on the left looking along the walk. Furniture sits on the lower apron.
export const quay = z.strictObject({
  origin:point,towards:point,bounds,start:size,end:size,ramp:size,width:size,tread:size.min(.2),
  steps:z.int().min(1).max(16),rise:size.max(.3),apronEnd:size,
  seats:stations,beds:stations,lamps:stations,telescopes:z.array(post).max(32),
  bench:offset,bed:offset,lamp:offset,approach:size.max(2),stand:size.max(2),
}).transform((q,ctx) => {
  const {origin:o,towards:t,start,end,ramp,width,tread,steps,rise,bounds:b}=q;
  const length = Math.hypot(t.x-o.x,t.z-o.z);
  const extent = width+tread*(steps-1);
  const spans = [start,start+ramp,end-ramp,end];
  const fits = (u:number,v:number) => {
    const x = o.x+((t.x-o.x)*u+(t.z-o.z)*v)/length;
    const z = o.z+((t.z-o.z)*u-(t.x-o.x)*v)/length;
    return x>=b.west && x<=b.east && z>=b.north && z<=b.south;
  };
  // Reserve the approach as well as the footprint. Offsets are relative
  // to the axis; keep every row in source order for stable site IDs.
  const rows = [
    ...q.seats.map(u => ({u,v:q.bench,w:1.26,d:.34})),
    ...q.beds.map(u => ({u,v:q.bed,w:1.33,d:.36})),
    ...q.lamps.map(u => ({u,v:q.lamp,w:.15,d:.15})),
    ...q.telescopes.map(p => ({...p,w:.27,d:.27})),
  ];
  const reserved = (u:number,v:number) => !fits(u,v) || v<=extent+.1 ||
    rows.some(p => Math.abs(u-p.u)<p.w+.3 && Math.abs(v-p.v)<p.d+.3);
  if (start+2*ramp>=end || end>length || steps*rise>ramp*.2 ||
      q.apronEnd<start || q.apronEnd>end ||
      [start,end].some(u => !fits(u,-extent-.1) || !fits(u,extent+.1)) ||
      rows.some(({u,v,w,d},i) => u-w<start || u+w>end || Math.abs(v)-d<=extent+.1 || !fits(u,v) ||
        rows.some((p,j) => j<i && Math.abs(u-p.u)<w+p.w && Math.abs(v-p.v)<d+p.d)) ||
      q.seats.some(u => reserved(u,q.bench+q.approach)) ||
      new Set(q.telescopes.map(s => s.u)).size!==q.telescopes.length ||
      q.telescopes.some(({u,v}) => reserved(u,v-q.stand))) {
    ctx.addIssue({code:'custom',message:'Invalid quay ramp, bounds or lower apron fixture'});
    return z.NEVER;
  }
  const risers = Array.from({length:steps},(_,i) => ({offset:width+i*tread,height:(steps-i)*rise}));
  return {schema:1 as const,...q,extent,spans,risers};
});
export type Quay = z.output<typeof quay>;
export function compileQuay(source:unknown): Quay {
  return quay.parse(source);
}
