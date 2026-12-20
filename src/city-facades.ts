import {z} from 'zod';
import {angle, color, point, size, way} from './city-shapes.ts';

// Local metres on the building plinth. Expand repetitions here, not in
// each window. A facade cannot supply geometry, shaders or walking rules.
const finish = z.strictObject({
  base: z.number().min(-5).max(500), rise: size.min(.1),
  material: z.enum(['glass','weave','stone','arcade']), color,
  rows: z.int().min(1).max(64).default(1),
});
const shape = finish.extend({
  form: z.enum(['box','oval']), width: size, depth: size,
  angle: angle.default(0), count: z.int().min(1).max(32).default(1),
  widthStep: z.number().default(0), depthStep: z.number().default(0), turn: angle.default(0),
}).refine(t => {
  const last = t.count-1;
  return size.safeParse(t.width+t.widthStep*last).success && size.safeParse(t.depth+t.depthStep*last).success;
}, 'Invalid final section');
const tier = z.discriminatedUnion('form',[finish.extend({form:z.literal('footprint')}),shape]);
const facade = z.strictObject({way, center: point, tiers: z.array(tier).min(1).max(16)})
  .transform(({tiers,...site}) => ({...site, layers: tiers.flatMap(t => {
    const {form,rows,material,color} = t;
    const shape = form === 'footprint'
      ? {count:1,width:0,depth:0,angle:0,widthStep:0,depthStep:0,turn:0} : t;
    return Array.from({length:shape.count}, (_,i) => {
      const lo = t.base+i*t.rise;
      return {form,rows,material,color,lo,hi:lo+t.rise,
        width:shape.width+i*shape.widthStep,depth:shape.depth+i*shape.depthStep,angle:shape.angle+i*shape.turn};
    });
  })}))
  .refine(({layers}) => layers.length <= 32 && layers.every((s,i) =>
    s.hi <= 500 && (!i || Math.abs(layers[i-1]!.hi-s.lo) < .001)), 'Disjoint or excessive facade');
export const facades = z.array(facade).max(128).transform((list,ctx) => {
  if (new Set(list.map(m => m.way)).size !== list.length ||
      list.reduce((n,m) => n+m.layers.length,0) > 512)
    ctx.addIssue({code:'custom', message:'Duplicate or excessive facade selection'});
  return list;
});
