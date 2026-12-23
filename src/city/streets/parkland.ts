import {count,fields,range} from '../design-checks.ts';

interface Box {west:number;north:number;east:number;south:number}
interface Zone {boxes:Box[];height:number;variation:number;threshold:number;forms:number[]}
export interface Parkland {
  schema:1;seed:number;step:number;jitter:number;range:number;detail:number;minBoundsArea:number;
  zones:Zone[];clearings:{center:{x:number;z:number};halfWidth:number;halfDepth:number}[];
}

const coordinate=(x:number)=>range(x,-40000,40000);
const box=(b:Box)=>fields(b,4)&&[b.west,b.north,b.east,b.south].every(coordinate)&&b.west<b.east&&b.north<b.south;

export function readParkland(source:unknown){
  const p=source as Parkland;
  if(!fields(p,9)||p.schema!==1||!count(p.seed,0,65535)||!count(p.step,10,50)||
    !range(p.jitter,0,(p.step-2)/2)||!range(p.range,80,500)||!range(p.detail,50,p.range)||
    2*p.range>=64*p.step||!range(p.minBoundsArea,0,1e7))throw Error('Invalid parkland grid');
  if(!Array.isArray(p.zones)||!count(p.zones.length,1,8)||!p.zones.every(z=>
    fields(z,5)&&Array.isArray(z.boxes)&&count(z.boxes.length,1,8)&&z.boxes.every(box)&&
    range(z.height,3,24)&&range(z.variation,0,Math.min(z.height-3,24-z.height))&&range(z.threshold,-1,1)&&
    Array.isArray(z.forms)&&count(z.forms.length,1,8)&&z.forms.every(form=>count(form,0,2))))
    throw Error('Invalid parkland zone');
  if(!Array.isArray(p.clearings)||p.clearings.length>64||!p.clearings.every(c=>
    fields(c,3)&&fields(c.center,2)&&coordinate(c.center.x)&&coordinate(c.center.z)&&
    range(c.halfWidth,1,2000)&&range(c.halfDepth,1,2000)))throw Error('Invalid parkland clearing');
  return p;
}
