import {z} from 'zod';
import {size} from './shapes.ts';

// Metres, or a scale against one measured radius plus an optional inset.
// Heights in single-element brackets are fractions of the assembly height.
const slot=z.string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/);
const axis=z.enum(['base','stem','span']),scale=size.max(2),offset=z.number().min(-10).max(10);
const radius=z.union([size,z.tuple([axis,scale]),z.tuple([axis,scale,offset])]);
const level=z.union([z.number().min(-10).max(120),z.tuple([scale])]);
const link=[slot,slot,size.max(1),slot] as const;
const member=z.union([z.tuple(link),z.tuple([...link,z.union([z.literal('near'),z.int().min(2).max(32)])])]);
const joint=[z.number().min(-4).max(4),radius,level] as const;
const node=z.union([z.tuple(joint),z.tuple([...joint,z.number().min(-.1).max(.1)])]);
const band=[z.literal('band'),radius,level,radius,level,slot] as const;

export const courses=z.array(z.union([
  z.tuple([z.literal('slab'),radius,level,slot]),
  z.tuple([z.literal('edge'),radius,level,size.max(10),slot]),
  z.tuple(band),z.tuple([...band,z.enum(['foliage','glass']),level]),
])).min(1).max(24);

// One sector in spoke pitches. The two ordered member sets allow a
// planting or a finish between the primary ribs and the infill.
export const truss=z.strictObject({
  nodes:z.record(slot,node),ribs:z.array(member).min(1).max(12),web:z.array(member).max(24),
}).refine(({nodes,ribs,web})=>{
  const used=new Set<string>();
  for(const [a,b] of [...ribs,...web]){
    if(a===b||!Object.hasOwn(nodes,a)||!Object.hasOwn(nodes,b))return false;
    used.add(a);used.add(b);
  }
  return used.size===Object.keys(nodes).length&&used.size<=48;
},'Invalid radial joints');

export type Courses=z.output<typeof courses>;
export type Truss=z.output<typeof truss>;
type Scale={base:number;stem:number;span:number;height:number};

export function checkRadial(scale:Scale,spokes:number,paint:Record<string,unknown>,shells:Courses[],frame:Truss){
  const r=(v:z.output<typeof radius>)=>typeof v==='number'?v:scale[v[0]]*v[1]+(v[2]??0);
  const y=(v:z.output<typeof level>)=>typeof v==='number'?v:scale.height*v[0];
  function color(key:string){
    if(typeof paint[key]!=='number')throw Error('Unknown radial paint: '+key);
  }
  for(const shell of shells)for(const part of shell){
    if(!(r(part[1])>0))throw Error('Invalid course radius');
    if(part[0]==='band'){
      color(part[5]);
      if(!(r(part[3])>0)||r(part[1])===r(part[3])&&y(part[2])===y(part[4])||
        part[7]!==undefined&&!(y(part[7])>0))throw Error('Invalid radial band');
    }else color(part[0]==='edge'?part[4]:part[3]);
  }
  for(const [turn,radius,h,wave] of Object.values(frame.nodes)){
    if(wave&&typeof h==='number'||!(r(radius)>0)||y(h)<Math.abs(wave??0)*scale.height||Math.abs(turn)>=spokes)
      throw Error('Invalid radial extent');
  }
  for(const [a,b,,key,step] of [...frame.ribs,...frame.web]){
    color(key);
    const u=frame.nodes[a]!,v=frame.nodes[b]!;
    if(typeof step==='number'&&spokes%step!==0||
       (u[0]-v[0])%spokes===0&&r(u[1])===r(v[1])&&y(u[2])===y(v[2]))
      throw Error('Invalid radial member');
  }
}
