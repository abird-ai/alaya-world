import {z} from 'zod';
import {CourtError} from '../compiler.ts';
import {bounds, coordinate, point, size} from '../../packages/sdk/src/shapes.ts';
export * from '../../packages/sdk/src/shapes.ts';

export const way = z.int().positive().max(0xffffffff);
export const ways = z.array(way).min(1).max(512);
export const group = z.string().max(48).regex(/^[a-z][a-zA-Z]+$/);
export const visibility = z.number().positive().max(5000);
export const fade = z.strictObject({full: visibility, end: visibility})
  .refine(v => v.full < v.end, 'Invalid sight distance');
export const index = z.int().min(0).max(4095);
export const foot = point.extend({count: z.int().min(3).max(4096)});
export const label = z.string().regex(/^[^\x00-\x1f\x7f]{1,48}$/);
export const vicinity = z.strictObject({center: point, radius: size});
export const planting = bounds.safeExtend({
  step: z.int().min(5).max(100), inset: z.number().min(0), jitter: size,
}).refine(b => b.inset+b.jitter <= b.step &&
  Math.ceil((b.east-b.west)/b.step)*Math.ceil((b.south-b.north)/b.step) <= 40000, 'Invalid planting grid');
export const survey = (count: number,max=count) => z.array(z.tuple([coordinate,coordinate])).min(count).max(max)
  .transform(line => line.map(([x,z]) => ({x,z})))
  .refine(line => line.every((p,i) => {
    const q = line[(i+1)%line.length];
    return Math.hypot(q.x-p.x,q.z-p.z) >= .01;
  }), 'Collapsed survey edge');
export const footprint = (ring:z.output<typeof point>[]) => ({...ring[0],count:ring.length});
// SGC2 surveys used only to check identity need no second set of
// floating-point vertices. Never round authored geometry onto the grid.
export function offsetsCm(r:z.output<typeof point>[]) {
  const cm = (n:number) => {
    const i = Math.round(n*100);
    if (i/100!==n) throw new CourtError('Expected a centimetre survey');
    return i;
  };
  const x = cm(r[0].x),z = cm(r[0].z);
  const offsets:number[] = [];
  for (let i=1;i<r.length;i++) offsets.push(cm(r[i].x)-x,cm(r[i].z)-z);
  return offsets;
}
// Long traces compress better as adjacent differences. Both encodings
// require the exact same centimetre lattice, never a rounded approximation.
export function trace(line:z.output<typeof point>[]) {
  const steps=offsetsCm(line);
  for (let i=steps.length-1;i>=2;i--) steps[i]-=steps[i-2];
  return {foot:footprint(line),steps};
}
export type Trace=ReturnType<typeof trace>;
export function surveyPoints({foot,steps}:Trace){
  let x=Math.round(foot.x*100),z=Math.round(foot.z*100);
  return Array.from({length:foot.count},(_,i)=>{
    if(i){x+=steps[2*i-2];z+=steps[2*i-1];}
    return {x:x/100,z:z/100};
  });
}
export const wall = z.strictObject({outline:survey(3,512),sourceHeight:z.number().min(0).max(500)});
export const outline = z.array(point).min(3).max(256);
export const clearings = z.array(vicinity.extend({end: point.optional()})).max(32);
export const anchored = z.strictObject({foot, center: point});
export function distance2(p:z.infer<typeof point>,a:z.infer<typeof point>,b:z.infer<typeof point>) {
  const x=b.x-a.x,z=b.z-a.z,dx=p.x-a.x,dz=p.z-a.z;
  const t=Math.max(0,Math.min(1,(dx*x+dz*z)/(x*x+z*z||1)));
  return (dx-t*x)**2+(dz-t*z)**2;
}
type P = z.output<typeof point>;
export function surrounds(loop:P[],p:P,clear:number) {
  let inside=false;
  for(let i=0;i<loop.length;i++){
    const a=loop[i],b=loop[(i+1)%loop.length];
    if(distance2(p,a,b)<=clear*clear)return false;
    if((a.z>p.z)!==(b.z>p.z) && p.x<a.x+(p.z-a.z)*(b.x-a.x)/(b.z-a.z))inside=!inside;
  }
  return inside;
}

export function validSegment(a: z.infer<typeof point>, b: z.infer<typeof point>) {
  const length = Math.hypot(a.x-b.x,a.z-b.z);
  return length >= 1 && length <= 200;
}
export const segment = z.strictObject({start: point, end: point})
  .refine(({start,end}) => validSegment(start,end), 'Invalid segment');
export const rectangle = foot.extend({count: z.literal(4)});

// A complete directed SGR1 way. Coordinates alone do not establish access.
const wayLine = z.strictObject({
  way, kind:z.enum(['pedestrian','footway','steps','path','cycleway','residential','motorway','motorway_link']),
  half:size.max(32), grade:z.int().min(-16).max(16), flags:z.int().min(0).max(255), line:survey(2,512),
});
const packLine = <T extends {line:z.output<typeof point>[]}>({line,...road}:T) => ({...road,...trace(line)});
export const surveyedWay = wayLine.transform(packLine);
export const riverWay = wayLine.extend({kind:wayLine.shape.kind.or(z.enum(['service','tertiary','secondary']))}).transform(packLine);
// Author the closing vertex once. SGR1 repeats it at the end of a circuit.
export const circuitWay = wayLine.extend({
  line:survey(3,128).transform(line=>[...line,line[0]]),
}).transform(packLine);
export const serviceWay = wayLine.extend({kind:z.literal('service'),publicFoot:z.literal(true)}).transform(packLine);

export function matchWays(rows:{way:number}[],expected:number[]) {
  if (rows.length!==expected.length || new Set(expected).size!==rows.length || rows.some((r,i)=>r.way!==expected[i]))
    throw new CourtError('Missing or misordered way survey');
}

type Foot=z.output<typeof foot>;
export function matchSurveys(rows:{foot:Foot}[],expected:Foot[]) {
  const key=(f:Foot)=>[f.x,f.z,f.count].join(':');
  const wanted=new Set(expected.map(key));
  if (wanted.size!==expected.length || rows.some(r=>!wanted.delete(key(r.foot))) || wanted.size)
    throw new CourtError('Missing or unexpected footprint survey');
}
