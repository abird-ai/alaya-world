import {z} from 'zod';
import {coordinate,point,size} from './shapes.ts';
import {structure} from './structure.ts';

// A straight reference line, independent of the path a walker follows.
// Local +Z follows the line; +X points to its right. Units are metres.
const name = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const range = z.number().positive().max(12000);
const rgb = z.int().min(0).max(0xffffff);
const footing = z.strictObject({width:size,depth:size,bottom:coordinate,top:coordinate,color:rgb});
const layer = z.strictObject({model:name,lift:coordinate.optional(),graded:z.boolean().optional(),
  footing:footing.optional(),near:z.boolean().optional()});
const box = z.tuple([coordinate,coordinate,coordinate,coordinate,coordinate,coordinate])
  .refine(([l,b,n,r,t,f]) => l<r && b<t && n<f, 'Empty clearance box');
const run = z.strictObject({stations:z.array(coordinate).min(1).max(256), offset:coordinate.optional(),
  mirror:z.boolean().optional(), layers:z.array(layer).min(1).max(32),
  detail:z.strictObject({range,box:box.optional()}).optional()});
const intervals = z.int().min(2).max(256);
export const cableProfile = z.strictObject({
  backstay:size, sideCount:intervals, mainCount:intervals, low:size, high:size, offset:size,
  anchorLift:size, blend:z.number().min(0).max(1), radius:size, color:rgb,
  collar:z.strictObject({half:size,radius:size,color:rgb}),
  hanger:z.strictObject({range,offset:size,radius:size,farRadius:size,drop:size}),
  socket:z.strictObject({width:size,depth:size,below:size,above:size}),
  tie:z.strictObject({offset:size,radius:size}),
});
const cables = cableProfile.refine(c => c.low<c.high && c.radius<c.collar.radius && c.tie.offset<c.offset &&
  c.hanger.offset<c.collar.half, 'Invalid suspension profile');

export const span = z.strictObject({
  id:name,start:point,end:point,range,deck:name.optional(),cables:cables.optional(),
  models:z.array(structure).min(1).max(32),runs:z.array(run).min(1).max(64),
}).superRefine(({start,end,deck,cables,models,runs},ctx) => {
  const length = Math.hypot(end.x-start.x,end.z-start.z);
  const costs = new Map<string,number>();
  for (const [i,m] of models.entries()) {
    let cost = 0;
    for (const p of m.parts) {
      if (!('color' in p) || typeof p.color !== 'number') { cost = 0; break; }
      if (p.kind === 'box') cost += 8;
      else if (p.kind === 'rod') cost += 2;
      else if (p.kind === 'panel' && typeof p.tint === 'number') cost++;
      else if (p.kind === 'loft' && Array.isArray(p.base) && !p.top && !p.ribs && typeof p.lid === 'number')
        cost += p.base.length*2;
      else { cost = 0; break; }
    }
    if (!cost || m.foot || costs.has(m.id))
      ctx.addIssue({code:'custom',path:['models',i],message:'Expected a unique, self-contained span model'});
    costs.set(m.id,cost);
  }
  let work = 0;
  for (const [i,r] of runs.entries()) for (const l of r.layers) {
    const cost = costs.get(l.model);
    if (!cost || l.graded && !deck || l.footing && !l.graded || l.near && !r.detail)
      ctx.addIssue({code:'custom',path:['runs',i],message:'Missing model, deck or detail range'});
    work += ((cost ?? 0)+(l.footing ? 8 : 0))*r.stations.length;
  }
  if (cables) {
    const pitch = Math.min(length/cables.mainCount,cables.backstay/cables.sideCount);
    if (!deck || 2*cables.collar.half>=pitch)
      ctx.addIssue({code:'custom',path:['cables'],message:'Missing grade or overlapping cable collars'});
    work += 32*(2*cables.sideCount+cables.mainCount)*2;
  }
  if (length<1 || length>10000 || work>65536)
    ctx.addIssue({code:'custom',message:'Invalid span length or surface budget'});
}).transform(s => ({schema:1 as const,...s}));

export type Span = z.output<typeof span>;
export function compileSpan(source: unknown): Span {
  return span.parse(source);
}
