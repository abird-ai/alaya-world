import {z} from 'zod';
import {terrace} from '../packages/sdk/src/index.ts';
import {angle,color,foot,index,size} from './city-shapes.ts';

const anchor = (count:number) => foot.extend({count:z.literal(count),first:index.max(count-1)});
const steps = z.int().min(2).max(32);
const gallery = z.strictObject({base:z.literal(15),rise:size,steps,bay:size.min(1)});
const museum = z.strictObject({
  radius:size,sides:z.int().min(10).max(96),waist:size,angle,heights:z.array(size.min(28)).length(10),
  steps,half:steps.max(12),outer:color,inner:color,light:color,edge:color,
}).refine(m => m.radius<m.waist && m.sides%m.heights.length===0,'Invalid radial gallery');
const layers = z.array(z.tuple([z.number(),z.number(),z.union([color,z.enum(['steel','pearl'])])])).max(16);
const section = z.strictObject({
  towers:z.array(z.strictObject({start:index,end:index,depth:size,bend:size})).length(3),
  height:size,roof:size,curve:size,crownDepth:size,roomWidth:size,storeys:index,group:index,belt:index,
  balcony:size,fin:size,bearing:size,lobbyInset:size,layers,
  lookouts:z.array(z.strictObject({point:index,height:size})).max(16),
  pool:z.strictObject({first:index,last:index,outer:size,inner:size,water:color}),
  planting:z.strictObject({inset:size,runs:z.array(z.strictObject({first:index,last:index,pitch:size})).max(16)}),
});

// The walk owns the geometry. These indices fix its orientation in the
// selected street pack, including the elevated ring that has no floor.
export const skypark = z.strictObject({
  palette:z.strictObject({pearl:color,steel:color,bronze:color,aluminium:color}),
  joins:z.tuple([anchor(6),anchor(5),anchor(8),anchor(35)]),terrace:section,museum,gallery,
}).transform(({terrace:t,joins,palette,...rest},ctx) => {
  const model = terrace.safeParse({...t,count:joins[3].count,
    towers:t.towers.map((tower,i) => ({...tower,count:joins[i].count})),
    layers:t.layers.map(([inset,lift,color]) => ({inset,lift,color:typeof color==='string' ? palette[color] : color})),
  });
  if (!model.success) {
    const issue = model.error.issues[0];
    ctx.addIssue({code:'custom',path:['terrace',...issue.path],message:issue.message});
    return z.NEVER;
  }
  return {palette,joins,terrace:model.data,...rest};
});
