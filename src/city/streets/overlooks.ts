import {count,fields,range,tuple} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

interface Point {x:number;z:number}
export interface Overlook {
  center:Point;angle:number;focus:Point;range:number;
  run:[number,number];viewers:number[];model:string;
  ledge:number;cap:number;joint:number;post:number;
  paint:Record<'paving'|'stone'|'trim'|'joint'|'metal'|'viewer',number>;
}
export interface StreetOverlooks {schema:1;sites:Overlook[]}

const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);
const colors=['paving','stone','trim','joint','metal','viewer'] as const;

// The whole apron and its contacts must fit the same walking window.
// Only the optical head is replaceable, never its pedestal or wall.
export function overlookMounts(plan:StreetOverlooks,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.sites)||!count(plan.sites.length,1,8))
    throw Error('Invalid street overlooks');
  for(const site of plan.sites){
    const {center,angle,focus,range:radius,run,viewers,model,ledge,cap,joint,post,paint}=site;
    if(!fields(site,12)||!point(center)||!point(focus)||!range(angle,-Math.PI,Math.PI)||
      !tuple(run,2)||!count(run[0],-16,-1)||!count(run[1],1,16)||
      !range(ledge,.45,.95)||!range(cap,ledge+.02,1)||!range(joint,.01,.12)||!range(post,.04,.24))
      throw Error('Invalid overlook profile');
    const reach=Math.hypot(center.x-focus.x,center.z-focus.z)+Math.hypot(Math.max(-run[0],run[1]),2.81);
    if(!range(radius,390+reach,2500))throw Error('Invalid overlook range');
    if(!Array.isArray(viewers)||!count(viewers.length,1,8)||typeof model!=='string'||
      !viewers.every((x,i)=>range(x,run[0]+.6,run[1]-.6)&&(!i||x-viewers[i-1]>=1.2)))
      throw Error('Invalid overlook viewers');
    const {bounds:[x,y,z,u,v,w],budget,slots}=resolve(model);
    if(budget>24||Math.max(-x,u,-z,w)>.55||y<1.1||y>1.28||v<1.28||v>1.6)
      throw Error('Drawing outside viewer mount');
    if(!fields(paint,colors.length)||!colors.every(k=>count(paint[k],0,0xffffff))||
      !slots.every(k=>Object.hasOwn(paint,k)))throw Error('Invalid overlook paint');
  }
  return plan;
}
