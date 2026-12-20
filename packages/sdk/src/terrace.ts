import {z} from 'zod';
import {size} from './shapes.ts';

const count = z.int().min(1).max(128), index = z.int().min(0).max(127);
const span = z.strictObject({first:index,last:index});
const tower = z.strictObject({count:count.min(3),start:index,end:index,depth:size,bend:size});
const rgb = z.int().min(0).max(0xffffff);
const layer = z.strictObject({inset:z.number().min(-20).max(20),lift:z.number().min(0).max(100),color:rgb});

// Multiple curved leaves meet a single overhanging rim. The directed
// contours come from the host; all towers use the same vertical stations.
export const terrace = z.strictObject({
  towers:z.array(tower).min(1).max(8),count:count.min(3),height:size,roof:size,
  curve:z.number().min(1).max(10),crownDepth:size,roomWidth:size.min(1),storeys:count,group:count,
  belt:count,balcony:size,fin:size,bearing:size,lobbyInset:size,
  lookouts:z.array(z.strictObject({point:index,height:size.min(1)})).max(16),
  pool:span.extend({outer:size,inner:size,water:rgb}),
  planting:z.strictObject({inset:size,runs:z.array(span.extend({pitch:size.min(2)})).max(16)}),
  layers:z.array(layer).min(2).max(16),
}).transform(({curve,storeys,layers,...spec},ctx) => {
  const {height,roof,count:n,pool,planting,towers,group,crownDepth,fin,bearing,lookouts} = spec;
  const valid = ({first,last}:z.output<typeof span>) => first<last && last<n;
  if (height<=8 || height+bearing>=roof || storeys%group || crownDepth<=2*fin ||
      towers.some(t => t.start===t.end || Math.max(t.start,t.end)>=t.count || t.depth<=2*fin) ||
      layers[0].lift!==0 || layers.at(-1)!.lift!==roof-height ||
      layers.some((l,i) => i && l.lift<=layers[i-1].lift) ||
      !valid(pool) || pool.outer>=pool.inner || lookouts.some(l => l.point>=n || l.height+roof>500) ||
      planting.runs.some((r,i,a) => !valid(r) || i && r.first<a[i-1].last)) {
    ctx.addIssue({code:'custom',message:'Invalid terrace bearing, layer or edge range'});
    return z.NEVER;
  }
  const levels = Array.from({length:storeys+1},(_,i) => {
    const t = i/storeys;
    return {y:t*height,factor:(1-t)**curve};
  });
  return {schema:1 as const,...spec,levels,layers:layers.map(({inset,lift,color}) => ({inset,y:height+lift,color}))};
});
export type Terrace = z.output<typeof terrace>;
export function compileTerrace(source:unknown): Terrace {
  return terrace.parse(source);
}
