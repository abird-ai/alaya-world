import {distance2} from './city-shapes.ts';

type P={x:number;z:number};
type Pair=[number,number];
type Spray=[number,number,number];
export interface Furnishing {
  schema:1;
  island:number;
  sign:{bottom:number;top:number;hang:number;rail:number;rod:number;reverse:number};
  trees:{low:Pair;tall:Pair;clear:number};
  border:{radius:Pair;height:Pair;top:number;sides:number;inset:number;turn:number;
    leaves:Spray;blooms:Spray;mix:['green'|'dark',boolean][];clear:number;tree:number;gap:number};
}
interface Court {court:P;canopy:{bed:number;tree:{height:number}}}
interface Bridge {path:P[];approach:P[];half:number}

const fields=(o:object,n:number)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===n;
const list=(a:unknown[],min:number,max=min)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
const count=(x:number,a:number,b:number)=>Number.isInteger(x)&&range(x,a,b);
const rise=(p:Pair)=>list(p,2)&&range(p[0],2,24)&&range(p[1],p[0],32);
const wave=(p:Pair,max:number)=>list(p,2)&&range(p[0],.1,max)&&range(p[1],0,p[0]-.05);
const spray=(p:Spray)=>list(p,3)&&range(p[0],-.5,1)&&range(p[1],.1,2)&&count(p[2],3,12);

export function readFurnishing(input:unknown,{court,canopy}:Court,{path,half,approach}:Bridge){
  const f=input as Furnishing;
  if(!fields(f,5)||f.schema!==1)throw Error('Invalid garden furnishing');
  const {sign:s,trees:t,border:b}=f;
  if(!range(f.island,1,canopy.tree.height)||!fields(s,6)||!range(s.bottom,2.5,6)||!range(s.top,s.bottom+.25,7)||
    !range(s.hang,s.bottom,s.top)||!range(s.rail,s.top,8)||!range(s.rod,.01,.12)||!range(s.reverse,.01,.2))
    throw Error('Invalid court or hanging sign');
  if(!fields(t,3)||!rise(t.low)||!rise(t.tall)||t.low[1]>t.tall[1]||!range(t.clear,1,10))
    throw Error('Invalid garden planting');
  if(!fields(b,12)||!wave(b.radius,3)||!wave(b.height,1)||!range(b.top,.25,1)||!count(b.sides,4,16)||
    !range(b.inset,0,b.top)||!range(b.turn,0,Math.PI*2)||!spray(b.leaves)||!spray(b.blooms)||
    !list(b.mix,1,12)||!b.mix.every(v=>list(v,2)&&(v[0]==='green'||v[0]==='dark')&&typeof v[1]==='boolean')||
    !range(b.clear,1,10)||!range(b.tree,1,10)||!range(b.gap,2*(b.radius[0]+b.radius[1]),16))
    throw Error('Invalid garden border');

  // Reserve the full landing and a walking lane around the elbow to the Gardens.
  const end=path.at(-1)!,r=canopy.bed;
  if(!(distance2(court,path.at(-2)!,end)>(r+half)**2 &&
    approach.every((q,i)=>distance2(court,i?approach[i-1]:end,q)>(r+1)**2)))
    throw Error('Garden court obstructs bridge approach');
  return f;
}
