import {count,fields,range,tuple} from '../design-checks.ts';

export interface StreetHorizon {
  schema:1;
  mass:{sky:number[];cell:number;half:number;growth:number;cap:number;high:number;low:number;
    min:number;facade:number;middle:number;far:number;land:number};
  faces:{skirt:number;foundation:number;bay:number;floor:number};
  paint:{roof:number;stucco:number[]};
}

export function readHorizon(input:unknown){
  const plan=input as StreetHorizon;
  if(!fields(plan,4)||plan.schema!==1)throw Error('Invalid street horizon');
  const {mass:m,faces:f,paint:p}=plan;
  if(!fields(m,12)||!tuple(m.sky,3)||!range(m.sky[0],1,10000)||!range(m.sky[1],.01,80)||
    !range(m.sky[2],1,10000)||m.sky[0]>=m.sky[2]||
    !range(m.cell,30,500)||!range(m.half,1,250)||!range(m.growth,.01,500)||!range(m.cap,m.half,m.cell/2)||
    !range(m.high,30,500)||!range(m.low,1,500)||m.low>=m.high||
    ![m.min,m.facade,m.middle,m.far,m.land].every(n=>range(n,500,10000))||
    !(m.min<m.facade&&m.facade<m.middle&&m.middle<m.far&&m.far<=m.land))
    throw Error('Invalid distant block profile');
  if(!fields(f,4)||!range(f.skirt,.1,32)||!range(f.foundation,.1,32)||f.skirt<=f.foundation||
    !range(f.bay,1,32)||!range(f.floor,1,32))throw Error('Invalid distant faces');
  if(!fields(p,2)||!count(p.roof,0,0xffffff)||!Array.isArray(p.stucco)||!count(p.stucco.length,1,32)||
    !p.stucco.every(n=>count(n,0,0xffffff)))throw Error('Invalid horizon paint');
  return plan;
}
