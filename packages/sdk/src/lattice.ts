import {z} from 'zod';
import {color,size} from './shapes.ts';

const count=z.int().min(1).max(192), sections=count.min(12);
const radius=size.max(.5);

// Resolve a changing pane pitch once. A course must close exactly at
// either viewing distance; the floor polygon is an independent input.
export const lattice=z.strictObject({
  sections:z.strictObject({near:sections,far:sections}),
  courses:z.array(z.strictObject({from:count,stride:count})).min(1).max(32),
  stagger:z.number().min(-1).max(1),
  ribs:z.strictObject({every:count,solidThrough:count,radial:radius,diagonal:radius}),
  frit:z.strictObject({from:count,coverage:z.array(count).min(1).max(32),period:count,advance:count,paint:color}),
}).refine(({sections:{near,far},courses,ribs,frit})=>near>=far && near%ribs.every===0 &&
  courses.every(({from,stride},i)=>(i?from>courses[i-1].from:from===1) && near%stride===0 && far%stride===0) &&
  frit.coverage.every(n=>n<=frit.period),'Lattice does not close');

export function compileLattice({courses,ribs,frit,...frame}:z.output<typeof lattice>,rings:number) {
  if(rings<2||rings>64||courses.at(-1)!.from>=rings||ribs.solidThrough>=rings||
     frit.from+frit.coverage.length>rings)throw Error('Lattice outside shell');
  const {from,coverage,...finish}=frit;
  const rows=Array.from({length:rings-1},(_,i)=>{
    const j=i+1;
    return {stride:courses.findLast(c=>c.from<=j)!.stride,coat:coverage[j-from]??0,solid:j<=ribs.solidThrough};
  });
  return {schema:1 as const,...frame,rows,ribs:{every:ribs.every,radial:ribs.radial,diagonal:ribs.diagonal},finish};
}

// Distances along the actual outside edge, not along the shorter path axis.
export const balustrade=z.strictObject({
  cap:size.min(1).max(2),thickness:radius,channels:z.array(size).max(6),
  pitch:size.min(1).max(6),divisions:count.max(16),post:radius,picket:radius,
}).refine(s=>s.post>=s.picket&&s.channels.every(h=>h<s.cap-s.thickness)&&s.thickness<s.cap/3,'Invalid rail section');
