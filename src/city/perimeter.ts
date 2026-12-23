import {z} from 'zod';
import {compileDetail} from '../../packages/sdk/src/index.ts';
import {CourtError} from '../compiler.ts';
import {angle,paint,size,surveyPoints,type Trace} from './shapes.ts';
import {binding,members,plan,type Binding} from './structures.ts';

// Resolve a continuous skin and repeated fixtures in directed edge order.
// Only ordinary checked Structure members cross the city boundary.
const course=z.strictObject({top:z.number(),color:paint,finish:z.enum(['classic','arcade']),
  pitch:size,rows:z.int().min(1).max(128)});
const profile=z.strictObject({above:z.number().nonnegative(),courses:z.array(course).min(1).max(8)});
const perimeter=z.strictObject({
  base:z.number(),profiles:z.array(profile).min(1).max(8),
  station:z.strictObject({every:z.int().min(1).max(256),angle,model:z.unknown()}).optional(),
}).refine(({profiles:p})=>p.at(-1)!.above===0&&p.every((v,i)=>!i||v.above<p[i-1].above),'Unordered edge profiles');

export const drawing=binding.safeExtend({perimeter:perimeter.optional()});
export const building=drawing.safeExtend({localHeight:size.max(500).optional()});
export function mappedDrawing({perimeter,localHeight:_,...input}:z.output<typeof building>,walls:Trace[]):Binding {
  if(!perimeter)return input;
  const {model}=input,foot=model.foot!;
  const wall=walls.find(({foot:f})=>f.x===foot.x&&f.z===foot.z&&f.count===foot.count);
  if(!wall)throw new CourtError('Missing perimeter wall');
  const ring=surveyPoints(wall),b=members(),{station,profiles,base}=perimeter;
  const fixture=station&&compileDetail(station.model);
  b.parts.push(...model.parts);
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],width=Math.hypot(end.x-a.x,end.z-a.z);
    const profile=profiles.find(v=>width>v.above);
    if(!profile)throw new CourtError('Collapsed perimeter edge');
    const {courses}=profile;
    const mount=station&&i%station.every===0?fixture:undefined;
    if(b.parts.length+courses.length+(mount?.parts.length??0)>768)
      throw new CourtError('Too many perimeter members');
    let lo=base;
    for(const {top,color,finish,pitch,rows} of courses){
      b.face(a,end,lo,top,color,finish,Math.max(1,Math.round(width/pitch)),rows);
      lo=top;
    }
    if(!station||!mount)continue;
    const q=plan(a,station.angle);
    for(const part of mount.parts){
      const color=part.color.startsWith('#')?parseInt(part.color.slice(1),16):part.color;
      if(part.kind!=='rod'&&part.kind!=='box')throw new CourtError('Expected rods or boxes at wall stations');
      const {a:[x,y,z],b:[u,h,v]}=part;
      if(part.kind==='rod')b.rod(q(x,z),y,q(u,v),h,part.radius,color);
      else b.box(q((x+u)/2,(z+v)/2),u-x,v-z,y,h,color,station.angle);
    }
  }
  return {...input,model:b.model(model.id,model.center,foot,model.floors)};
}
