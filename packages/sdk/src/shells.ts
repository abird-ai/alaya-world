import {z} from 'zod';
import {point,size} from './shapes.ts';

const rgb = z.int().min(0).max(0xffffff),index = z.int().min(0).max(63),steps = z.int().min(3).max(32);
const entry = z.strictObject({at:index.min(1),half:size.min(.5),height:size.min(2),canopy:size,light:rgb});
const raised = point.extend({y:size.min(4.1)});
const range = z.number().positive().max(5000);
export const shell = z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('globe'),entry,base:size,rise:size,steps,glass:rgb,cap:rgb}),
  z.strictObject({kind:z.literal('lantern'),entry,center:point,scale:size.max(2),bay:size.min(1),roof:rgb,
    crown:z.array(raised.extend({index})).min(3).max(32),tip:raised}),
  z.strictObject({kind:z.literal('ridge'),base:size,inset:size.lt(1),rise:size,pitch:size.min(1)}),
  z.strictObject({kind:z.literal('posts'),height:size,detail:range,pitch:size.min(.5),radius:size}),
  z.strictObject({kind:z.literal('vault'),base:size,rise:size,steps,pitch:size.min(1),wall:rgb,
    pairs:z.array(z.tuple([index,index])).min(2).max(64)}),
  z.strictObject({kind:z.literal('glasshouse'),cut:index.min(2),height:size,ribs:steps,bow:size.lt(.5),
    fan:size.max(1),detail:range,near:steps,far:steps,sill:size.min(1),power:size.max(4),glass:rgb,rib:rgb}),
]);

type P = z.output<typeof point>;
const distance = (a:P,b:P) => Math.hypot(a.x-b.x,a.z-b.z);

// Opposite sides rarely have the same vertex count. Pair by travelled
// fraction on each side, retaining both shared endpoints and the skew.
function edge(path:P[]) {
  const lengths = [0];
  for (let i=1;i<path.length;i++) lengths.push(lengths[i-1]+distance(path[i-1],path[i]));
  return (t:number) => {
    const d = t*lengths.at(-1)!;
    let i = 1;
    while (i<path.length-1 && lengths[i]<d) i++;
    const a = path[i-1],b = path[i],k = (d-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};
  };
}

export function shellSections(r:P[],s:z.output<typeof shell>,ctx:z.RefinementCtx) {
  function fail(message:string) {
    ctx.addIssue({code:'custom',message});
    return z.NEVER;
  }
  if ('entry' in s && (s.entry.at+1>=r.length || distance(r[s.entry.at-1],r[s.entry.at+1])<.01))
    return fail('Invalid vestibule axis');
  switch (s.kind) {
    case 'globe':
      if (r.length%2 || s.base+s.rise>499) return fail('Invalid dome diameter or cap');
      return s;
    case 'lantern':
      if (s.crown.some(({index},i,a) => index>=r.length || i && index<=a[i-1].index))
        return fail('Invalid crown order');
      return s;
    case 'posts':
      if (s.pitch<=2*s.radius) return fail('Overlapping posts');
      return s;
    case 'ridge':
      if (r.length!==4 || s.base+s.rise>500) return fail('Invalid ridge or outline');
      return s;
    case 'vault':
      if (s.base+s.rise>500 || s.pairs.some(([a,b],i,list) =>
          a>=r.length || b>=r.length || a===b || i && (a===list[i-1][0] || b===list[i-1][1])))
        return fail('Invalid vault sections');
      return s;
    case 'glasshouse': {
      const {cut,height,ribs,bow,fan,near,far,sill,power,detail,glass,rib} = s;
      if (cut+1>=r.length || distance(r[0],r[cut])<1 || near<far || height<=sill)
        return fail('Invalid arch axis or rise');
      const left = edge([r[0],...r.slice(cut).reverse()]),right = edge(r.slice(0,cut+1));
      const sections = Array.from({length:2*ribs+1},(_,i) => {
        const u = i/(2*ribs);
        return {a:left(u),b:right(u),rise:(height-sill)*Math.sin(Math.PI*u)**power};
      });
      return {kind:s.kind,cut,bow,fan,near,far,sill,detail,glass,rib,sections};
    }
  }
}
