import {count,fields,range} from '../design-checks.ts';

const models=['saloon','wagon','meter','checker','two-tone','auto','green-auto','black-auto','scooter'] as const;
export type Motor=typeof models[number];
export type PaintSlot=Motor|[Motor,number];
export interface StreetLife {
  schema:1;traffic:PaintSlot[];
  north?:{z:number;from:number;model:Motor};
  trim?:true;busy?:true;dry?:true;crowd?:true;
  camera?:'eye'|'framed';walkers?:'tailored'|'harbour'|'alpine';
}

// Ten deterministic paint slots, not ten extra cars. A zone follows the
// directed lane origin, never a vehicle's changing position in the window.
export function validStreetLife(value:unknown):value is StreetLife{
  const v=value as StreetLife;
  if(!v||v.schema!==1||Object.keys(v).some(k=>!['schema','traffic','north','trim','busy','dry','crowd','camera','walkers'].includes(k))||
    [v.trim,v.busy,v.dry,v.crowd].some(flag=>flag!==undefined&&flag!==true)||
    v.camera!==undefined&&v.camera!=='eye'&&v.camera!=='framed'||
    v.walkers!==undefined&&!['tailored','harbour','alpine'].includes(v.walkers)||
    !Array.isArray(v.traffic)||v.traffic.length!==10)return false;
  const used=new Set<Motor>();
  for(const slot of v.traffic){
    if(Array.isArray(slot)&&(slot.length!==2||!count(slot[1],0,0xffffff)))return false;
    const model=Array.isArray(slot)?slot[0]:slot;
    if(!models.includes(model))return false;
    used.add(model);
  }
  const {north}=v;
  if(north!==undefined){
    if(!fields(north,3)||!range(north.z,-40000,40000)||!count(north.from,0,9)||!models.includes(north.model))return false;
    used.add(north.model);
  }
  return used.size<=4;
}
