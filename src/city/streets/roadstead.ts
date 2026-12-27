import {count,fields,range,tuple} from '../design-checks.ts';
import {drawingCost,type Course,type Drawing} from './civic.ts';

type Point=[x:number,z:number];
type Triple=[number,number,number];
// Centreline rig: along and rise in half-lengths, then a fixed lift in metres.
type Spar=[from:Triple,to:Triple,radius:number,paint:number];
interface Mooring {
  hull:[along:number,halfBeam:number][];draft:number;deck:number;rig:Spar[];
  berths:[...Point,angle:number,halfLength:number,level:number,paint:number][];
}
// Paint indices in the courses select a fixed colour, a display slot or a
// repeating livery. The Detail display owns every passenger hull and pose.
interface Vessel {
  display:string;count:number;range:number;near:number;paint:(number|string|number[])[];drawing:Drawing;
}
type Post=[radius:number,top:number,paint:number];
interface Bitts {
  range:number;points:Point[];width:number;stem:Post;cap:Post;plate:[radius:number,top:number,depth:number];
}
export interface Roadstead {
  schema:1;frame:string;walk:string;credit:string;focus:[...Point,range:number];bank:Point[];
  bitts:Bitts;moorings:Mooring[];vessels:Vessel[];
}

// Common clearance for rotated display bounds, trim, hulls and spars.
export const roadsteadClearance=12;
function reject(why:string):never{throw Error('Invalid roadstead '+why);}
const list=<T>(v:T[],n:number,test:(v:T)=>boolean)=>Array.isArray(v)&&v.length<=n&&v.every(test);
const rgb=(v:number)=>count(v,0,0xffffff);
const name=(v:string)=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v);
const distance=(a:[number,number,...number[]],b:[number,number,...number[]])=>Math.hypot(a[0]-b[0],a[1]-b[1]);

function shore({focus,bank,bitts:b}:Roadstead){
  const point=(v:Point)=>tuple(v,2)&&distance(v,focus)<=64;
  if(!list(bank,32,point)||bank.length<2||bank.some((p,i)=>i&&!range(distance(p,bank[i-1]),.1,80)))reject('shore');
  if(!fields(b,6)||!range(b.range,180,focus[2])||!tuple(b.stem,3)||!tuple(b.cap,3)||!tuple(b.plate,3)||
    !range(b.stem[0],.06,.24)||!range(b.stem[1],.28,1.2)||!rgb(b.stem[2])||
    !range(b.cap[0],b.stem[0],.32)||!range(b.cap[1],b.stem[1]+.02,b.stem[1]+.15)||!rgb(b.cap[2])||
    !range(b.width,2*b.cap[0],2*b.cap[0]+.06)||!range(b.plate[0],b.width/2,.5)||
    !range(b.plate[1],.03,.13)||!range(b.plate[2],b.plate[1],.2)||!list(b.points,16,point))reject('bitts');
  const spacing=Math.max(b.width*Math.SQRT2,2*b.plate[0]);
  for(const [i,p] of b.points.entries()){
    if(b.points.slice(0,i).some(q=>distance(p,q)<spacing)||!bank.some(([x,z],j)=>{
      if(!j)return false;
      const [u,w]=bank[j-1],l=distance(bank[j],bank[j-1]),dx=(x-u)/l,dz=(z-w)/l;
      return range((p[0]-u)*dx+(p[1]-w)*dz,0,l)&&range(Math.abs((p[0]-u)*dz-(p[1]-w)*dx),.6,2.5);
    }))reject('bitt position');
  }
}

function anchorage(m:Mooring,focus:Triple){
  const joint=(p:Triple)=>tuple(p,3)&&range(p[0],-1,1)&&range(p[1],0,3)&&range(p[2],0,3);
  if(!range(m.draft,.1,2)||!rgb(m.deck)||!list(m.hull,16,v=>tuple(v,2)&&range(v[0],-1,1)&&range(v[1],0,3))||
    m.hull.length<2||m.hull[0][0]!==-1||m.hull.at(-1)![0]!==1||m.hull.at(-1)![1]!==0||
    m.hull.some(([x,w],i)=>i>0&&x-m.hull[i-1][0]<.01||i<m.hull.length-1&&w<.1)||
    !list(m.rig,16,r=>Array.isArray(r)&&r.length===4&&joint(r[0])&&joint(r[1])&&range(r[2],.01,.3)&&rgb(r[3]))||
    !list(m.berths,64,v=>tuple(v,6)&&distance(v,focus)<=focus[2]-roadsteadClearance&&range(v[2],-Math.PI,Math.PI)&&
      range(v[3],2,10)&&range(v[4],.2,2.5)&&rgb(v[5]))||!m.berths.length)reject('mooring');
  return m.berths.length*(4*m.hull.length+6*m.rig.length);
}

// Restrict scenic courses to fittings inside the hull's water clearance.
// A mirrored mount has the same radial bound as the original.
function fittings(v:Vessel){
  const cost=drawingCost(v.drawing,true),radii=new Map<string,number>();
  function radius(p:Course){
    const slot=(n:number)=>count(n,0,v.paint.length-1);
    if(p[0]==='rod'&&slot(p[4])&&range(p[1][1],0,9)&&range(p[2][1],0,9))
      return Math.max(Math.hypot(p[1][0],p[1][2]),Math.hypot(p[2][0],p[2][2]))+p[3];
    if((p[0]==='wall'||p[0]==='box')&&slot(p[7])&&p[5]>=0&&p[6]<=9)
      return p[0]==='wall'?Math.max(Math.hypot(p[1],p[2]),Math.hypot(p[3],p[4])):
        Math.hypot(Math.abs(p[1])+p[3]/2,Math.abs(p[2])+p[4]/2);
    return reject('fitting');
  }
  for(const [key,bay] of Object.entries(v.drawing.bays)){
    let r=0;
    for(const part of bay.parts){
      if(Array.isArray(part))r=Math.max(r,radius(part));
      else for(const rows of [part.near,part.far])for(const row of rows)r=Math.max(r,radius(row));
    }
    radii.set(key,r);
  }
  for(const [key,x,z] of v.drawing.mounts)if(Math.hypot(x,z)+radii.get(key)!>roadsteadClearance)reject('overhang');
  return cost*v.count;
}

export function readRoadstead(input:unknown,frame:string,walk:string):Roadstead{
  const p=input as Roadstead;
  if(!fields(p,9)||p.schema!==1||p.frame!==frame||p.walk!==walk||typeof p.credit!=='string'||
    !/^[^\x00-\x1f\x7f]{1,128}$/.test(p.credit)||!p.credit.includes('OpenStreetMap contributors')||!p.credit.includes('ODbL')||
    !tuple(p.focus,3)||!range(p.focus[0],-39000,39000)||!range(p.focus[1],-39000,39000)||!range(p.focus[2],240,1000)||
    !list(p.moorings,8,m=>fields(m,5))||!list(p.vessels,8,v=>fields(v,6)))reject('selection');
  shore(p);
  const used=new Set<string>();
  let work=p.bitts.points.length*32,boats=0;
  for(const m of p.moorings){work+=anchorage(m,p.focus);boats+=m.berths.length;}
  for(const v of p.vessels){
    if(!name(v.display)||used.has(v.display)||!count(v.count,1,32)||!range(v.range,20,p.focus[2])||!range(v.near,0,v.range)||
      !list(v.paint,32,c=>typeof c==='string'?/^[a-z][a-zA-Z0-9]{0,31}$/.test(c):
        Array.isArray(c)?c.length>0&&list(c,16,rgb):rgb(c))||!v.paint.length)reject('vessel');
    used.add(v.display);boats+=v.count;work+=fittings(v);
  }
  if(boats>96||work>36000)reject('budget');
  return p;
}
