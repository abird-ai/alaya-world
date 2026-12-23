import {count,fields,range,tuple} from '../design-checks.ts';

// SFE1: 20 m samples, signed decimetres. Grade edits address grid nodes,
// not arbitrary heights along a route. Five cells form one 100 m tile.
export const spacing=20;
interface Grid {west:number;north:number;pitch:number;columns:number;rows:number}
export interface Survey {grid:Grid;grade:number[][]}
export interface Elevation extends Survey {
  schema:1;paint:{land:number;water:number;park:number;bank:number;sea:number};
  ocean?:{west:number;east:number};
  shore?:Shore;
  view?:{seaExtent:number;treeDetail?:number};
}

interface Point {x:number;z:number}
interface Strip {north:number;south:number}
export interface Shore {
  schema:1;range:number;cut:number;drop:number;slope:number;sand:number;dune:number;
  beaches:(Strip&{origin:Point;slope:number;side:'west'|'east'})[];
  shades:(Strip&{west:number;east:number;color:number})[];
  fill?:{corner:Point;landTo:number;limits:Point[];seam:number;color:number;green:number};
}

const color=(n:number)=>count(n,0,0xffffff);
const coordinate=(n:number)=>range(n,-40000,40000);
const point=(p:Point)=>fields(p,2)&&coordinate(p.x)&&coordinate(p.z);
const strip=(p:Strip)=>coordinate(p.north)&&coordinate(p.south)&&p.north<p.south;
function validShore(s:Shore){
  if(!s||s.schema!==1||!fields(s,s.fill===undefined?9:10)||!range(s.range,1,5000)||
    !range(s.cut,0,1)||!range(s.drop,0,1)||![s.slope,s.sand,s.dune].every(color)||
    !Array.isArray(s.beaches)||s.beaches.length>16||!s.beaches.every(b=>fields(b,5)&&strip(b)&&point(b.origin)&&
      range(b.slope,-1,1)&&(b.side==='east'||b.side==='west'))||
    !Array.isArray(s.shades)||s.shades.length>16||!s.shades.every(b=>fields(b,5)&&strip(b)&&color(b.color)&&
      coordinate(b.west)&&coordinate(b.east)&&b.west<b.east))return false;
  const f=s.fill;
  if(f===undefined)return true;
  // A stepped survey cut, not a new coastline or a grant of access.
  return fields(f,6)&&point(f.corner)&&coordinate(f.landTo)&&f.landTo>=f.corner.x&&
    range(f.seam,0,s.drop)&&color(f.color)&&color(f.green)&&Array.isArray(f.limits)&&
    count(f.limits.length,1,16)&&f.limits.every((p,i)=>point(p)&&p.x<=f.corner.x&&p.z<=f.corner.z&&
      (!i||p.x>f.limits[i-1].x&&p.z<f.limits[i-1].z));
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
  if(!plan||plan.schema!==1||!validSurvey(plan))throw Error('Invalid elevation survey');
  const {paint,ocean,shore,view}=plan;
  if(!fields(plan,4+Number(ocean!==undefined)+Number(shore!==undefined)+Number(view!==undefined)))
    throw Error('Invalid elevation survey');
  if(view!==undefined&&(!view||!fields(view,1+Number(view.treeDetail!==undefined))||
    !range(view.seaExtent,1000,14000)||view.treeDetail!==undefined&&!range(view.treeDetail,125,500)))
    throw Error('Invalid survey view');
  if(shore!==undefined&&!validShore(shore))throw Error('Invalid survey shore');
  if(!fields(paint,5)||![paint.land,paint.water,paint.park,paint.bank,paint.sea].every(color))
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
