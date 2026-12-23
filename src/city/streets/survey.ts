import {count,fields,range,tuple} from '../design-checks.ts';

// SFE1: 20 m samples, signed decimetres. Grade edits address grid nodes,
// not arbitrary heights along a route. Five cells form one 100 m tile.
export const spacing=20;
interface Grid {west:number;north:number;pitch:number;columns:number;rows:number}
export interface Survey {grid:Grid;grade:number[][]}
export interface Elevation extends Survey {
  schema:1;paint:{land:number;water:number;park:number;bank:number;sea:number};
  ocean?:{west:number;east:number};
}

const origin=(n:number)=>range(n,-40000,40000)&&n%100===0;
const samples=(n:number)=>count(n,6,4096)&&(n-1)%5===0;
export function validSurvey({grid,grade}:Survey){
  if(!fields(grid,5)||!origin(grid.west)||!origin(grid.north)||grid.pitch!==spacing||
    !samples(grid.columns)||!samples(grid.rows)||!Array.isArray(grade)||grade.length>32)return false;
  const cells=new Set<number>();
  for(const edit of grade){
    if(!tuple(edit,3))return false;
    const [x,z,dm]=edit,i=(x-grid.west)/spacing,j=(z-grid.north)/spacing;
    if(!range(x,-40000,40000)||!range(z,-40000,40000)||!count(dm,-32768,32767)||
      !count(i,0,grid.columns-1)||!count(j,0,grid.rows-1))return false;
    cells.add(i+j*grid.columns);
  }
  return cells.size===grade.length;
}

export function readElevation(source:unknown){
  const plan=source as Elevation;
  if(!plan||plan.schema!==1||!fields(plan,plan.ocean===undefined?4:5)||!validSurvey(plan))
    throw Error('Invalid elevation survey');
  const {paint,ocean}=plan;
  if(!fields(paint,5)||![paint.land,paint.water,paint.park,paint.bank,paint.sea].every(n=>count(n,0,0xffffff)))
    throw Error('Invalid elevation paint');
  if(ocean!==undefined&&(!fields(ocean,2)||!range(ocean.west,-40000,40000)||
    !range(ocean.east,-40000,40000)||ocean.west>=ocean.east))throw Error('Invalid ocean range');
  return plan;
}

export const surveyBytes=({columns,rows}:Grid)=>24+columns*rows*2;
export function checkElevation(h:DataView,grid:Grid){
  if(h.byteLength!==surveyBytes(grid)||h.getUint32(0)!==0x53464531||
    h.getInt32(4,true)!==grid.west||h.getInt32(8,true)!==grid.north||h.getUint32(12,true)!==spacing||
    h.getUint32(16,true)!==grid.columns||h.getUint32(20,true)!==grid.rows)
    throw Error('Invalid elevation selection');
}
