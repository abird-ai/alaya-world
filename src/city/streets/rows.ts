import {count,fields,range} from '../design-checks.ts';

interface Box {west:number;north:number;east:number;south:number}
interface Strip {
  axis:string;from:number;to:number;origin:{x:number;z:number};slope:number;half:number;
  murals:boolean;solid:boolean;
}
export interface StreetRows {
  schema:1;extent?:Box;uses:string[];retail:string[];shops:Box[];corridors:Strip[];
  course:{min:number;max:number;floor:number;bay:number;base:number;shop:number;detail:number};
  paint:{homes:number[];stores:number[];awnings:number[];trim:number;roof:number;slate:number};
  shade:{stripe:number;reach:number;edge:number};
  oriel?:{low:number;min:number;max:number;depth:number};
  mural?:{min:number;every:number;ray:number;sky:number;hill:number;wave:number;sun:number;center:number;
    colors:number[]};
}

const coordinate=(x:number)=>range(x,-40000,40000);
const box=(b:Box)=>fields(b,4)&&[b.west,b.north,b.east,b.south].every(coordinate)&&b.west<b.east&&b.north<b.south;
const color=(n:number)=>count(n,0,0xffffff);
const swatches=(v:number[])=>Array.isArray(v)&&count(v.length,1,16)&&v.every(color);
const uses=(v:string[])=>Array.isArray(v)&&v.length<=16&&new Set(v).size===v.length&&
  v.every(s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,31}$/.test(s));

// Bound the facade pattern, not the length of a particular mapped edge.
export function readRows(input:unknown){
  const plan=input as StreetRows;
  if(!plan||plan.schema!==1)throw Error('Invalid street rows');
  const {extent,retail,shops,corridors,course:c,paint,shade,oriel,mural:m}=plan;
  if(!fields(plan,8+Number(extent!==undefined)+Number(oriel!==undefined)+Number(m!==undefined))||
    extent!==undefined&&!box(extent)||!uses(plan.uses)||!plan.uses.length||
    !uses(retail)||retail.some(use=>!plan.uses.includes(use))||
    !Array.isArray(shops)||shops.length>32||!shops.every(box)||
    !Array.isArray(corridors)||corridors.length>16||!corridors.every(b=>fields(b,8)&&
      (b.axis==='x'||b.axis==='z')&&coordinate(b.from)&&coordinate(b.to)&&b.from<b.to&&
      fields(b.origin,2)&&coordinate(b.origin.x)&&coordinate(b.origin.z)&&range(b.slope,-1,1)&&range(b.half,1,1000)&&
      typeof b.murals==='boolean'&&typeof b.solid==='boolean')||
    corridors.some(b=>b.murals)!==(m!==undefined))throw Error('Invalid row selection');
  if(!fields(c,7)||!range(c.min,3,60)||!range(c.max,c.min,60)||c.max===c.min||!range(c.floor,2,10)||
    !range(c.bay,2,15)||!range(c.base,2,c.min-.01)||!range(c.shop,2,30)||!range(c.detail,1,300)||
    !fields(shade,3)||!range(shade.stripe,.3,10)||!range(shade.reach,.1,3)||!range(shade.edge,1.8,c.base-.02)||
    !fields(paint,6)||![paint.homes,paint.stores,paint.awnings].every(swatches)||
    ![paint.roof,paint.trim,paint.slate].every(color))throw Error('Invalid row course');
  if(oriel!==undefined&&(!fields(oriel,4)||!range(oriel.low,5,c.max)||
    !range(oriel.min,3,20)||!range(oriel.max,oriel.min+.01,30)||!range(oriel.depth,.1,1.5)))
    throw Error('Invalid projecting bay');
  if(m!==undefined&&(!fields(m,9)||!range(m.min,2,50)||!count(m.every,1,32)||!range(m.ray,.5,10)||
    !range(m.sky,1,c.base)||!range(m.hill,.5,m.sky)||!range(m.wave,0,Math.min(m.hill-.41,m.sky-m.hill))||
    !range(m.sun,.1,m.min/2)||!range(m.center,m.sun,m.sky-m.sun)||!swatches(m.colors)||m.colors.length!==5))
    throw Error('Invalid row mural');
  return plan;
}

export interface StreetMasonry {
  schema:1;
  zones:{bounds:Box;floor:number;drop:number;rise:number;ruins?:number;
    paint:{wall:number;coping:number;roof:number}}[];
}

// First matching zone wins. Finishes never supply a footprint or support.
export function readMasonry(input:unknown){
  const plan=input as StreetMasonry;
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.zones)||!count(plan.zones.length,1,16))
    throw Error('Invalid street masonry');
  for(const zone of plan.zones){
    if(!zone||!fields(zone,5+Number(zone.ruins!==undefined))||!box(zone.bounds)||
      !range(zone.floor,2,10)||!range(zone.drop,.05,.75)||!range(zone.rise,.05,.6)||
      zone.ruins!==undefined&&!range(zone.ruins,1,8))throw Error('Invalid masonry course');
    const {wall,coping,roof}=zone.paint??{};
    if(!fields(zone.paint,3)||![wall,coping,roof].every(color))throw Error('Invalid masonry paint');
  }
  return plan;
}
