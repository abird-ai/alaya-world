import {readDetail,type Detail} from '../../../packages/sdk/src/detail.ts';
import {count,fields,range,tuple} from '../design-checks.ts';
import {joinedFront,type Arcade} from './arcade.ts';

type P=[number,number];
type Pose=[number,number,number];
type Quad=[number,number,number,number];
type Strip=[number,number,number,number,number];
type Sign=[number,number,number,number,number,number,string,string];
interface Front {
  end:P;eave:number;paint:P;sign:[string,string]|null;
  form:'roof'|'shop'|'balcony'|'gable'|'ledge'|'blade';
  tables:boolean;awning:[reach:number,stripes:number,color:number]|null;
}
export interface Elevation {
  pose:Pose;
  // Relief art is independent of contact. The fitted envelopes remain
  // present at both distances, even when the close trim is not drawn.
  panels:{near:boolean;at:P[];model:Detail}[];
  signs:Sign[];solids:Strip[];
  roof:P|null;
  arches:[x:number,count:number,pitch:number,lo:number,hi:number,r:number,inside:number,rim:number][];
  stair:[x:number,z:number,steps:number,rise:number,going:number,width:number]|null;
}
export interface Parade {
  schema:1;frame:string;walk:string;credit:string;
  anchor:Pick<Arcade,'ring'|'parcels'>&{height:number};
  clear:Quad;
  road:{
    kerb:Pose[];opposite:Pose[];track:Pose[];tiles:Quad[];joints:number[];
    cycle:P[];apron:[number,number,number,number,number];lawns:Quad[];path:Quad;
    lines:P[];across:P;zigzag:P;boxes:Pose[];turns:P;slow:[number,number,number,string][];
  };
  furniture:{
    median:Pose;runs:P[];verge:P;inlets:number[];covers:number[];
    mirror:Pose;bed:Strip;green:Pose;flowers:Quad;rack:Pose;cycles:number[];
    shrubs:P[];globes:P[];board:[number,number,number,string];cabinet:P;
    trees:Quad[];lights:number[];
  };
  start:P;fronts:Front[];terraces:Strip[];elevations:Elevation[];
}

const local=(v:number)=>range(v,-128,128);
const coords=(p:number[],n:number)=>tuple(p,n)&&p.every(local);
const point=(p:P)=>coords(p,2);
const span=(p:P)=>point(p)&&p[1]-p[0]>=.1;
const pose=(p:Pose)=>coords(p,3)&&Math.abs(p[2])<=Math.PI;
const rect=(p:Quad)=>coords(p,4)&&p[0]<p[2]&&p[1]<p[3];
const paint=(v:number)=>count(v,0,0xffffff);
const label=(v:string)=>typeof v==='string'&&/^[^\x00-\x1f\x7f]{1,64}$/.test(v);
const list=<T>(a:T[],limit:number,valid:(v:T)=>boolean)=>Array.isArray(a)&&a.length<=limit&&a.every(valid);
function runs(a:P[]){
  return list(a,16,span)&&a.every(([x],i)=>!i||x>=a[i-1][1]);
}
function profile(a:Pose[]){
  return list(a,12,v=>coords(v,3)&&Math.abs(v[2])<=.125)&&a.length>0&&a.every(([x],i)=>!i||x>a[i-1][0]);
}
// An elevation may project in front of the mapped building. A solid
// follows a visible, permanent panel, never a floating close-up detail.
function backed([x,z,w,d,height]:Strip,e:Elevation){
  return e.panels.some(g=>!g.near&&g.model.parts.some(part=>{
    if(part.kind!=='box'||part.a[1]>.1||part.b[1]<height-.1)return false;
    const [a,,b]=part.a,[u,,v]=part.b;
    return g.at.some(([dx,dz])=>Math.abs(x-dx-(a+u)/2)+w/2<=Math.abs(a-u)/2+.1&&
      Math.abs(z-dz-(b+v)/2)+d/2<=Math.abs(b-v)/2+1);
  }));
}
function frontage(f:Front){
  return fields(f,7)&&point(f.end)&&range(f.eave,7,15)&&tuple(f.paint,2)&&f.paint.every(paint)&&
    ['roof','shop','balcony','gable','ledge','blade'].includes(f.form)&&typeof f.tables==='boolean'&&
    (f.sign===null?f.form!=='gable'&&f.form!=='blade':Array.isArray(f.sign)&&f.sign.length===2&&f.sign.every(label))&&
    (f.awning===null||tuple(f.awning,3)&&range(f.awning[0],.5,3)&&count(f.awning[1],1,24)&&paint(f.awning[2]))&&
    (f.form!=='roof'||!f.sign&&!f.tables&&!f.awning);
}

// Paired paving, traffic paint and median in one surveyed frame. No
// displacement of the road network, building shells or ground heights.
export function readParade(input:unknown,frame:string,walk:string){
  const p=input as Parade;
  function reject():never{throw Error('Invalid street parade');}
  if(!fields(p,12)||p.schema!==1||p.frame!==frame||p.walk!==walk||!label(p.credit)||
    !fields(p.anchor,3)||!joinedFront(p.anchor)||!range(p.anchor.height,.1,80)||!rect(p.clear)||
    !p.anchor.ring.every(({x,z})=>range(x,-40000,40000)&&range(z,-40000,40000)))reject();
  const {road:r,furniture:f}=p;
  if(!fields(r,15)||!profile(r.kerb)||!profile(r.opposite)||!profile(r.track)||
    !list(r.tiles,12,v=>tuple(v,4)&&local(v[0])&&local(v[1])&&v[1]>v[0]&&local(v[2])&&paint(v[3]))||
    !list(r.joints,32,local)||!runs(r.cycle)||!coords(r.apron,5)||r.apron[1]<=r.apron[0]||
    !list(r.lawns,12,rect)||!coords(r.path,4)||!count(r.path[2],1,20)||!count(r.path[3],1,40)||
    !runs(r.lines)||!span(r.across)||!point(r.zigzag)||!count(r.zigzag[1],1,30)||
    !list(r.boxes,12,v=>coords(v,3)&&range(v[2],1,32))||!span(r.turns)||
    !list(r.slow,8,v=>Array.isArray(v)&&v.length===4&&local(v[0])&&(v[1]===1||v[1]===-1)&&
      range(v[2],1.1,16)&&label(v[3])))reject();
  if(!fields(f,17)||!pose(f.median)||!runs(f.runs)||!span(f.verge)||!list(f.inlets,24,local)||
    !list(f.covers,24,local)||!pose(f.mirror)||!coords(f.bed,5)||!range(f.bed[3],1,24)||!count(f.bed[4],0,16)||
    !pose(f.green)||!coords(f.flowers,4)||!range(f.flowers[2],1,24)||!count(f.flowers[3],0,16)||
    !pose(f.rack)||!list(f.cycles,5,v=>count(v,-2,2))||new Set(f.cycles).size!==f.cycles.length||
    !list(f.shrubs,8,point)||!list(f.globes,8,point)||!Array.isArray(f.board)||f.board.length!==4||
    !pose([f.board[0],f.board[1],f.board[2]])||!label(f.board[3])||!point(f.cabinet)||
    !list(f.trees,24,v=>coords(v,4)&&range(v[2],.5,2)&&count(v[3],0,1))||!list(f.lights,16,local))reject();
  if(!point(p.start)||!list(p.fronts,16,frontage)||
    !list(p.terraces,6,v=>coords(v,5)&&Math.abs(v[2])<=Math.PI&&count(v[3],1,24)&&range(v[4],4,12))||
    p.terraces.reduce((n,t)=>n+t[3],0)>32)reject();
  let last=p.start;
  for(const {end} of p.fronts){
    if(!range(end[0]-last[0],4,16)||Math.abs(end[1]-last[1])>2)reject();
    last=end;
  }
  let cost=0;
  if(!list(p.elevations,8,e=>fields(e,7)&&pose(e.pose)&&
    list(e.solids,8,v=>coords(v,5)&&v[2]>0&&v[3]>0&&range(v[4],.1,64))&&
    list(e.signs,12,v=>Array.isArray(v)&&v.length===8&&coords(v.slice(0,6) as number[],6)&&
      v[4]<v[5]&&(v[0]!==v[2]||v[1]!==v[3])&&label(v[6])&&label(v[7]))&&
    (e.roof===null||point(e.roof)&&range(e.roof[0],2,40)&&range(e.roof[1],3,40))&&
    list(e.arches,4,v=>tuple(v,8)&&local(v[0])&&count(v[1],1,12)&&range(v[2],1,12)&&
      range(v[3],0,30)&&range(v[4],v[3]+.1,32)&&range(v[5],.2,v[2]/2)&&paint(v[6])&&paint(v[7]))&&
    (e.stair===null||coords(e.stair,6)&&count(e.stair[2],2,48)&&range(e.stair[3],.1,.25)&&
      range(e.stair[4],.1,.4)&&range(e.stair[5],1,6))&&list(e.panels,20,g=>{
        if(!fields(g,3)||typeof g.near!=='boolean'||!list(g.at,64,point)||!g.at.length)return false;
        const model=readDetail(g.model);
        return !model.slots.length&&(cost+=model.budget*g.at.length)<=4096&&
          model.parts.every(v=>v.kind==='box'||v.kind==='rod'||v.kind==='quad');
      })))reject();
  for(const e of p.elevations)for(const solid of e.solids)if(!backed(solid,e))reject();
  return p;
}
