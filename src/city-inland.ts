import {z} from 'zod';
import {CourtError} from './court.ts';
import {foot,size,survey,trace} from './city-shapes.ts';

const chance=z.number().min(0).max(1);
const interval=size.min(1).max(32);
const rings=z.array(survey(3,1024).transform(trace)).max(96);
const road=(min:number,max=min)=>z.strictObject({half:size.max(8),line:survey(min,max)})
  .transform(({half,line})=>({...trace(line),half}));

// A contiguous atlas selection, not a source of paths or ground rights.
// The first route closes at its first vertex; do not record it twice.
export const inland=z.strictObject({
  parks:rings,water:rings,buildings:rings,
  ways:z.strictObject({
    dam:road(2,128),fortPassage:road(2),fortSteps:road(3,48),orchid:road(2,128),
    zigzag:road(3,128),spur:road(2),
  }),
  junction:z.int().positive(),trails:z.array(survey(2,2048).transform(trace)).min(1).max(16),
  hill:z.strictObject({belt:size,trees:chance,palms:chance,formal:interval,border:interval}),
  garden:z.strictObject({avenue:interval,arbor:interval,border:interval,rain:chance,display:chance,palms:chance,trees:chance}),
  wood:z.strictObject({stride:z.int().min(1).max(8),opening:chance,forest:z.int().min(0).max(6),
    lawn:z.int().min(0).max(6),understory:size}),
  course:z.strictObject({
    stripes:z.int().min(8).max(64).multipleOf(2),base:chance,swell:chance,ripple:chance,frequency:size.max(24),
    cap:chance,fringe:chance,green:chance,offset:size,pits:z.tuple([size.max(60),size.max(60)]),setback:chance,
  }).refine(c=>c.green>0 && c.fringe>c.green && c.base>c.ripple && c.cap>0 && c.pits[0]>c.pits[1],
    'Invalid fairway profile'),
}).transform(s=>({schema:1 as const,...s}));

type Foot=z.output<typeof foot>;
export function matchSurveys(rows:{foot:Foot}[],expected:Foot[]) {
  const key=(f:Foot)=>[f.x,f.z,f.count].join(':');
  const wanted=new Set(expected.map(key));
  if (wanted.size!==expected.length || rows.some(r=>!wanted.delete(key(r.foot))) || wanted.size)
    throw new CourtError('Missing or unexpected inland survey');
}
