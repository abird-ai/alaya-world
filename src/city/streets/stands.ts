import {count,fields,range,tuple} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

interface Point {x:number;z:number}
export interface Stand {
  center:Point;angle:number;focus:Point;range:number;
  contact:[number,number,number];
  model:string;paint:Record<string,number>;
  pad?:{radius:number;lo:number;hi:number;sides:number;color:string};
  inlay?:{count:number;pitch:number;y:number;strips:{offset:number;half:number;color:string}[]};
}
export interface StreetStands {schema:1;sites:Stand[]}

const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);

// A fixed contact encloses the drawing except for half a metre of trim.
// Keep the entire contact visible throughout a 390 m walking window.
export function standMounts(plan:StreetStands,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.sites)||!count(plan.sites.length,1,32))
    throw Error('Invalid street stands');
  let cost=0;
  for(const site of plan.sites){
    const {contact,center,angle,focus,range:radius,model,paint,pad,inlay}=site;
    if(!fields(site,7+Number(!!pad)+Number(!!inlay))||!point(center)||!point(focus)||
      !range(angle,-Math.PI,Math.PI)||!tuple(contact,3)||!contact.every(v=>range(v,.1,32))||
      typeof model!=='string'||!paint||typeof paint!=='object'||Array.isArray(paint))
      throw Error('Invalid stand pose');
    const [w,d,h]=contact,dist=Math.hypot(center.x-focus.x,center.z-focus.z);
    if(!range(radius,390+dist+Math.hypot(w,d)/2,2500))throw Error('Invalid stand range');
    const {slots,bounds:[x,y,z,u,v,t],budget}=resolve(model);
    if(Math.max(-x,u)>w/2+.5||Math.max(-z,t)>d/2+.5||y<-.25||v>h)
      throw Error('Drawing outside stand');
    cost+=budget;
    const keys=new Set(slots);
    if(pad){
      if(!fields(pad,5)||!range(pad.radius,.1,24)||!range(pad.lo,-.25,0)||!range(pad.hi,.001,.1)||
        !count(pad.sides,6,64))throw Error('Invalid stand pad');
      keys.add(pad.color);
      cost+=2*pad.sides;
    }
    if(inlay){
      const {count:n,pitch,y,strips}=inlay;
      if(!fields(inlay,4)||!count(n,1,128)||!range(pitch,.1,30)||!range(y,.001,.05)||
        !Array.isArray(strips)||!count(strips.length,1,16))throw Error('Invalid stand inlay');
      const end=n*pitch;
      const dx=center.x+Math.sin(angle)*end-focus.x,dz=center.z-Math.cos(angle)*end-focus.z;
      for(const line of strips){
        if(!fields(line,3)||!range(line.half,.001,1)||!range(line.offset,-16,16)||
          Math.hypot(dx,dz)+Math.abs(line.offset)+line.half>radius)throw Error('Invalid stand strip');
        keys.add(line.color);
      }
      cost+=n*strips.length;
    }
    if(cost>4096)throw Error('Stand budget exceeded');
    if(Object.keys(paint).length!==keys.size)throw Error('Unexpected stand paint');
    for(const k of keys)if(typeof k!=='string'||!Object.hasOwn(paint,k)||!count(paint[k],0,0xffffff))
      throw Error('Missing stand paint');
  }
  return plan;
}
