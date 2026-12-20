import {z} from 'zod';
import {axis,coordinate,point} from './shapes.ts';

// Local metres. The frame owns the datum; project onto an authored unit
// axis so both edges of a bend share one grade, independent of tessellation.
const grade = z.number().min(-.25).max(.25);
const raised = z.strictObject({
  kind: z.literal('raised'), from: coordinate, to: coordinate, ramp: z.number().positive(),
  height: z.number().positive().max(500),
}).refine(s => s.from+2*s.ramp <= s.to && 1.5*s.height <= s.ramp*.25, 'Invalid raised grade');
const crown = z.strictObject({
  kind: z.literal('crown'), from: coordinate, to: coordinate,
  crest: coordinate, rise: z.number().positive().max(500),
  before: z.strictObject({slope: grade, bend: coordinate, extra: grade}),
  after: z.strictObject({start: coordinate, height: coordinate, slope: grade}),
}).refine(s => s.before.bend < s.from && 4*s.rise <= (s.to-s.from)*.25 &&
  Math.abs(s.before.slope+s.before.extra) <= .25 &&
  Math.abs(s.after.height+(s.after.start-s.to)*s.after.slope-(s.crest-s.rise)) < .05,
  'Discontinuous or excessive crown grade');
const ramp = z.strictObject({
  kind: z.literal('ramp'), from: coordinate, to: coordinate, low: coordinate, high: coordinate,
}).refine(s => s.from < s.to && Math.abs(s.high-s.low) <= (s.to-s.from)*.25, 'Invalid ramp grade');

export const deck = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/),
  axis, profile: z.discriminatedUnion('kind',[raised,crown,ramp]),
  halfWidth: z.number().min(.5).max(50), margin: z.number().min(0).max(.5),
  lip: z.number().min(0).max(.9), landing: z.number().min(0).max(25),
  // Shore strips cannot override walls. A separated span has two
  // terminal ramps and continuous barriers between the open landings.
  contact: z.enum(['shore','span']),
  ends: z.tuple([point,point]), count: z.int().min(2).max(4096),
}).refine(({axis,profile,ends,contact,count,landing}) => {
  const [a,b] = ends.map(p => p.x*axis.x+p.z*axis.z);
  return Math.min(a!,b!) <= profile.from && Math.max(a!,b!) >= profile.to &&
    (contact === 'shore' ? landing === 0 : count >= 4 && landing > 0);
}, 'Profile outside landings or invalid connection').transform(s => ({schema:1 as const,...s}));

export type Deck = z.output<typeof deck>;
export function compileDeck(source: unknown): Deck {
  return deck.parse(source);
}
