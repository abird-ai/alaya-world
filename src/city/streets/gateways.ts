import {count,fields,range} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

interface Point {x:number;z:number}
interface Mount {model:string;paint:Record<string,number>}
export interface Gateway {
  center:Point;focus:Point;angle:number;range:number;
  post:number;base:number;column:number;beam:number;
  roof:{half:number;flare:number;rise:number;eave:number;ridge:number};
  wings?:{post:number;offset:number;half:number;beam:number;width:number};
  paint:{tile:number;ridge:number;beam:number;trim:number;stone:number;column:number};
  plaque?:Mount;
  lanterns?:Mount&{count:number;start:number;pitch:number;pairs:number;spacing:number;lift:number;
    half:number;height:number;sag:number;wire:number;color:number};
}
export interface StreetGateways {schema:1;sites:Gateway[]}

const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);
const color=(v:number)=>count(v,0,0xffffff);

// One high bay, optionally flanked by two low bays. Only the posts
// touch the ground. Keep all contacts in every 390 m walking window.
export function gatewayMounts(plan:StreetGateways,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.sites)||!count(plan.sites.length,1,8))
    throw Error('Invalid street gateways');
  function detail({model,paint}:Mount){
    if(typeof model!=='string')throw Error('Invalid gateway model');
    const d=resolve(model);
    if(!fields(paint,d.slots.length)||!d.slots.every(k=>Object.hasOwn(paint,k)&&color(paint[k])))
      throw Error('Invalid gateway paint');
    return d;
  }
  let cost=0;
  for(const site of plan.sites){
    const {center,focus,angle,range:radius,post,base,column,beam,roof:r,wings:w,paint:p,plaque,lanterns:l}=site;
    if(!fields(site,10+Number(!!w)+Number(!!l)+Number(!!plaque))||!point(center)||!point(focus)||!range(angle,-Math.PI,Math.PI)||
      !range(post,2.5,7)||!range(base,.42,.7)||!range(column,.15,.42)||column>=base||
      !fields(r,5)||!range(r.half,post+base,10)||!range(beam,2*post,2*r.half)||
      !range(r.flare,.1,1.2)||!range(r.rise,.6,1.78)||!range(r.eave,.02,.2)||!range(r.ridge,.02,.25)||
      !fields(p,6)||![p.tile,p.ridge,p.beam,p.trim,p.stone,p.column].every(color))
      throw Error('Invalid gateway mount');
    if(w&&(!fields(w,5)||!range(w.post,post+2*base+1.5,14)||!range(w.offset,post,w.post)||
      !range(w.half,1.5,6)||!range(w.beam,post,w.post)||!range(w.width,2*Math.max(w.beam-post,w.post-w.beam),
        2*(w.half-Math.abs(w.beam-w.offset)))||r.rise>1.62))
      throw Error('Invalid gateway wings');
    const offset=Math.hypot(center.x-focus.x,center.z-focus.z);
    if(!range(radius,390+offset+(w?.post??post)+base,2500))throw Error('Invalid gateway range');
    cost+=w?1536:640;
    if(plaque){
      if(!fields(plaque,2))throw Error('Invalid gateway plaque');
      const {bounds:[x,y,z,u,h,v],budget}=detail(plaque);
      if(x< -2.22||u>2.22||y<6.04||h>7.52||z<1.11||v>1.4)throw Error('Inlay outside plaque');
      cost+=budget;
    }
    if(l){
      if(!fields(l,13)||!count(l.count,1,32)||!count(l.pairs,1,8)||!range(l.start,3,100)||
        !range(l.pitch,1,50)||!range(l.spacing,.5,4)||!range(l.half,l.pairs*l.spacing,20)||
        !range(l.height,4,12)||!range(l.sag,0,4)||!range(l.lift,0,1)||
        l.pairs*Math.abs(l.lift-l.sag*l.spacing/l.half)>.1||!range(l.wire,.005,.1)||
        !color(l.color))throw Error('Invalid gateway wire');
      const {bounds:[x,y,z,u,h,v],budget}=detail(l);
      const reach=Math.hypot(Math.max(-x,u),Math.max(-z,v));
      if(l.height-.02+y<2.5||h>.5||y>0||h<0||2*reach>Math.min(l.spacing,l.pitch)||
        offset+Math.hypot(l.half,l.start+(l.count-1)*l.pitch)+reach>radius)
        throw Error('Lantern outside gateway mount');
      cost+=l.count*(4+(2*l.pairs+1)*budget);
    }
    if(cost>8192)throw Error('Gateway budget exceeded');
  }
  return plan;
}
