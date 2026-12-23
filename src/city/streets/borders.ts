import {count,fields,range} from '../design-checks.ts';

interface Point {x:number;z:number}
export interface Border {
  survey:{way:number;kind:string;flags:number;grade:number;half:number;foot:Point&{count:number};steps:number[]};
  focus:Point;range:number;pitch:number;offset:number;clear:number;margin:number;
  shrub:number;spread:number;bloom:number;
  paint:Record<'tint'|'leaf'|'hedge'|'rose'|'lilac',number>;
}
export interface StreetBorders {schema:1;sites:Border[]}

export function readBorders(source:unknown){
  const set=source as StreetBorders;
  if(!fields(set,2)||set.schema!==1||!Array.isArray(set.sites)||!count(set.sites.length,1,16))
    throw Error('Invalid street borders');
  const seen=new Set<number>();
  let pairs=0;
  for(const site of set.sites){
    if(!fields(site,11))throw Error('Invalid border site');
    const {survey:s,focus,paint,pitch,offset,clear,margin,shrub,spread,bloom}=site;
    if(!fields(s,7)||!count(s.way,1,0xffffffff)||seen.has(s.way)||s.grade!==0||!count(s.flags,0,31)||
      !['footway','pedestrian','path','residential'].includes(s.kind)||!range(s.half,.1,12)||
      !fields(s.foot,3)||!range(s.foot.x,-40000,40000)||!range(s.foot.z,-40000,40000)||
      !count(s.foot.count,2,512)||!Array.isArray(s.steps)||s.steps.length!==2*(s.foot.count-1))
      throw Error('Invalid border survey');
    seen.add(s.way);
    if(!fields(focus,2)||!range(focus.x,-40000,40000)||!range(focus.z,-40000,40000)||!range(site.range,1,1200)||
      !range(pitch,1,16)||!range(offset,1,12)||!range(shrub,.2,1.5)||!range(clear,s.half+shrub,offset)||clear>=offset||
      !range(margin,0,4)||!range(spread,.05,1)||!range(bloom,.05,.4)||spread+bloom>=shrub)
      throw Error('Invalid border spacing');
    if(!fields(paint,5)||![paint.tint,paint.leaf,paint.hedge,paint.rose,paint.lilac].every(v=>count(v,0,0xffffff)))
      throw Error('Invalid border paint');
    let east=Math.round(s.foot.x*100),south=Math.round(s.foot.z*100);
    const inside=()=>Math.hypot(east/100-focus.x,south/100-focus.z)<site.range;
    if(!inside())throw Error('Border outside planting range');
    // Spacing restarts on each directed link, including sub-pitch bends.
    for(let i=0;i<s.steps.length;i+=2){
      const x=s.steps[i],z=s.steps[i+1];
      if(!Number.isInteger(x)||!Number.isInteger(z)||!x&&!z)throw Error('Invalid border step');
      east+=x;south+=z;
      if(!inside())throw Error('Border outside planting range');
      pairs+=1+Math.floor(Math.hypot(x,z)/(100*pitch));
      if(pairs>512)throw Error('Too many border plantings');
    }
  }
  return set;
}
