import {z} from 'zod';
import {label} from '../shapes.ts';
import {checkMotifs, flags, type Flag, type Motifs} from '../streets/heraldry.ts';

const trade = z.enum(['bread','coffee','books','produce','wine','ceramics','sweet','deli','seafood','kitchen','goods']);
const runs = [[-100.65,-73],[-68.4,-4.35],[4.35,68.4],[73,100.65]] as const;
const bank = z.strictObject({
  side: z.literal([-2,-1,1,2]), from: z.number(), to: z.number(),
  shops: z.array(z.tuple([label,label,trade])).min(1).max(14),
}).refine(({from,to,shops}) => {
  const width = (to-from)/shops.length;
  return width >= 4 && width <= 22;
}, 'Expected 4–22 m per stall').refine(({from,to}) =>
  runs.some(([start,end]) => from >= start && to <= end), 'Market bank outside a single run');

const marketFlags = z.strictObject({
  motifs: z.custom<Motifs>(), slots: z.custom<Flag[]>(),
}).superRefine(({motifs,slots},ctx) => {
  try { checkMotifs(motifs); }
  catch (e) {
    ctx.addIssue({code:'custom',path:['motifs'],message:String(e)});
    return;
  }
  if (Object.values(motifs).some(m => m.folds !== 2))
    ctx.addIssue({code:'custom',path:['motifs'],message:'Market flags require two folds'});
  if (!flags(motifs,slots,8))
    ctx.addIssue({code:'custom',path:['slots'],message:'Expected eight motif names or nulls'});
});

export const marketHall = z.strictObject({
  schema: z.literal(1), way: z.literal(558731934),
  center: z.strictObject({x: z.literal(4102.845), z: z.literal(-2834.72)}),
  angle: z.literal(0.9369713418889021), level: z.literal(3.5), name: label,
  aisles: z.tuple([z.literal(-70.7),z.literal(0),z.literal(70.7)]),
  banks: z.array(bank).min(1).max(12)
    .refine(rows => rows.reduce((n,b) => n+b.shops.length,0) <= 48, 'Too many market stalls')
    .refine(rows => rows.every((a,i) => !rows.some((b,j) =>
      j < i && a.side === b.side && a.from < b.to && b.from < a.to)), 'Overlapping market banks on one side'),
  signs: z.strictObject({water: label, street: label, market: label, port: label, city: label}),
  flags: marketFlags.optional(),
});
