import {z} from 'zod';
import {angle,point,size} from './shapes.ts';

// Ordered local forms, not triangles or callbacks. A kit can bind named
// paint slots and an existing outline; neither implies physical contact.
const paint = z.union([z.int().min(0).max(0xffffff), z.string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/)]);
const height = z.number().min(-50).max(500);
const position = point.extend({y: height});
const count = z.int().min(1).max(128);
const finish = z.enum(['arcade','classic','stone','glass','frit','clock','rooflight','market','parking','temple']);
const loop = z.union([
  z.strictObject({scale: z.number().positive().max(2)}),
  z.strictObject({center: point, radius: size, sides: z.int().min(3).max(64)}),
  z.array(point).min(3).max(64).refine(r => r.every((a,i) => {
    const b = r[(i+1)%r.length];
    return Math.hypot(a.x-b.x,a.z-b.z) > .001;
  }), 'Empty edge'),
]);
const storey = {lo: height, hi: height, color: paint, finish: finish.optional(), rows: count.optional()};
const part = z.discriminatedUnion('kind', [
  z.strictObject({kind: z.literal('box'), ...storey, center: point, angle, width: size, depth: size}),
  z.strictObject({kind: z.literal('face'), ...storey, finish, a: point, b: point, bays: count}),
  z.strictObject({kind: z.literal('loft'), ...storey, base: loop, top: loop.optional(), lid: paint.optional(),
    spacing: size.min(.1).optional(), ribs: z.strictObject({every: count, radius: size, color: paint,
      range: z.number().positive().max(5000)}).optional()}),
  z.strictObject({kind: z.literal('dome'), center: point, radius: size, lo: height, hi: height, color: paint, ribs: paint}),
  z.strictObject({kind: z.literal('rod'), a: position, b: position, radius: size, color: paint}),
  z.strictObject({kind: z.literal('panel'), a: position, b: position, c: position, d: position, color: paint, tint: paint, glow:z.boolean().optional()}),
  z.strictObject({kind: z.literal('rim'), a: position, b: position, depth: size, color: paint}),
  z.strictObject({kind: z.literal('eaves'), base: loop, top: loop, lo: height, hi: height, lift: size,
    power: z.int().min(1).max(12), steps: z.int().min(2).max(32), color: paint, tint: paint,
    trim: z.array(z.strictObject({offset: height, depth: size, color: paint})).max(4)}),
]).refine(p => {
  if ('lo' in p && p.lo >= p.hi) return false;
  if (p.kind === 'eaves' && p.lo+p.lift >= p.hi) return false;
  if (p.kind === 'loft' && p.spacing && !p.finish) return false;
  if (p.kind === 'rod' || p.kind === 'rim' || p.kind === 'face')
    return p.a.x !== p.b.x || p.a.z !== p.b.z || p.kind === 'rod' && p.a.y !== p.b.y;
  return true;
}, 'Degenerate member or inverted course');

export const structure = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/), center: point,
  foot: point.extend({count: z.int().min(3).max(256),
    anchors: z.array(point.extend({index: z.int().nonnegative()})).max(32).optional()}).optional(),
  parts: z.array(part).min(1).max(768),
}).superRefine(({foot,parts},ctx) => {
  if (foot?.anchors?.some((a,i,list) => a.index >= foot.count || i && a.index <= list[i-1].index ||
      !a.index && (a.x !== foot.x || a.z !== foot.z)))
    ctx.addIssue({code:'custom',path:['foot','anchors'],message:'Invalid outline anchors'});
  const edges = (r: z.infer<typeof loop>) => Array.isArray(r) ? r.length : 'sides' in r ? r.sides : foot?.count;
  let cost = 0;
  for (const [i,p] of parts.entries()) {
    if (p.kind === 'loft' || p.kind === 'eaves') {
      const n = edges(p.base);
      if (!n || p.top && edges(p.top) !== n) {
        ctx.addIssue({code:'custom',path:['parts',i],message:'Missing outline or mismatched contours'});
        continue;
      }
      cost += n*(p.kind === 'eaves' ? p.steps*(1+p.trim.length) : 1+(p.lid === undefined ? 0 : 1)+(p.ribs ? 2 : 0));
    } else cost += p.kind === 'dome' ? 288 : p.kind === 'box' ? 8 : p.kind === 'rod' ? 2 : 1;
  }
  if (cost > 8192) ctx.addIssue({code:'custom',path:['parts'],message:'Structure exceeds surface budget'});
}).transform(s => ({schema:1 as const,...s}));

export type Structure = z.output<typeof structure>;
export function compileStructure(source: unknown): Structure {
  return structure.parse(source);
}
