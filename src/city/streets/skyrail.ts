import {count,fields,range,tuple} from '../design-checks.ts';

type Point=[number,number];
type Pose=[x:number,z:number,angle:number];
type Station={
  name:string;local:string;at:[node:number,advance:number];datum:Point;
  halfWidth:number;cores:number;screens:number;clear:[x:number,z:number,radius:number][];
  parcel:{height:number;ring:Point[]}|null;
};
export interface Skyrail {
  schema:1;frame:string;walks:[string,string];credit:string;
  bounds:[west:number,north:number,east:number,south:number];spine:Point[];
  rise:number;ramps:Point;supports:{pitch:number;shaft:Point;clearance:number;opening:number};
  stations:[Station,Station];
  approach:{
    window:[x:number,radius:number];train:[station:number,offset:number]|null;tubs:Pose[];
    verge:{at:Pose;halfBays:number;trees:[dx:number,dz:number,x:number,z:number]}|null;
    parking:[x:number,z:number,heading:number,kind:'auto'|'scooter',paint:number][];
  };
}

const list=<T>(a:T[],min:number,max:number,test:(t:T)=>boolean)=>Array.isArray(a)&&count(a.length,min,max)&&a.every(test);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f/]{1,48}$/.test(s);
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function reject(reason:string):never{throw Error('Invalid skyrail '+reason);}

// Distance along the paired tracks. At a survey vertex the incoming leg
// sets the bearing for the concourse, its ground contacts and the cars.
export function skyrailAxis({spine,stations,supports}:Skyrail){
  const chain=[0];
  for(let i=1;i<spine.length;i++)chain.push(chain[i-1]+distance(spine[i-1],spine[i]));
  const total=chain[chain.length-1],stops=stations.map(({at:[i,d]})=>chain[i]+d);
  function at(s:number){
    let i=0,j=chain.length-1;
    while(j-i>1){const m=(i+j)>>1;if(chain[m]<s)i=m;else j=m;}
    const [x,z]=spine[i],dx=spine[j][0]-x,dz=spine[j][1]-z,d=chain[j]-chain[i],t=(s-chain[i])/d;
    return {x:x+dx*t,z:z+dz*t,normal:{x:-dz/d,z:dx/d}};
  }
  return {at,total,stops,spans:Math.round(total/supports.pitch)};
}

export function readSkyrail(input:unknown,frame:string,walk:string):Skyrail{
  const p=input as Skyrail;
  if(!fields(p,11)||p.schema!==1||p.frame!==frame||frame!=='new-delhi-streets-v1'||
    !Array.isArray(p.walks)||p.walks.length!==2||p.walks[0]!=='new-delhi/walk-v1'||p.walks[1]!=='new-delhi/walk-v2'||
    !p.walks.includes(walk)||p.credit!=='© OpenStreetMap contributors · ODbL 1.0'||!tuple(p.bounds,4))reject('selection');
  const [west,north,east,south]=p.bounds;
  const within=(x:number,z:number,r:number)=>range(x,west+r,east-r)&&range(z,north+r,south-r);
  if(!range(west,-8000,8000)||!range(east,west,8000)||!range(north,-8900,13800)||!range(south,north,13800)||
    !list(p.spine,4,96,q=>tuple(q,2)&&within(q[0],q[1],424)))reject('bounds');
  // Eastbound, no folds or abrupt changes of tangent across the box girder.
  let u=0,v=0;
  for(let i=1;i<p.spine.length;i++){
    const a=p.spine[i-1],b=p.spine[i],d=distance(a,b),dx=(b[0]-a[0])/d,dz=(b[1]-a[1])/d;
    if(!range(d,12,800)||dx<.4||i>1&&dx*u+dz*v<.85)reject('axis');
    u=dx;v=dz;
  }
  const h=p.supports;
  if(!fields(h,4)||!range(h.pitch,22,32)||!tuple(h.shaft,2)||!range(h.shaft[0],1.8,2.4)||!range(h.shaft[1],1.7,2.25)||
    !range(h.clearance,Math.max(...h.shaft)/2,2.5)||!range(h.opening,39,60)||!range(p.rise,13,17)||
    !tuple(p.ramps,2)||!p.ramps.every(d=>range(d,p.rise/.06,620)))reject('supports');
  if(!list(p.stations,2,2,s=>fields(s,9)&&label(s.name)&&label(s.local)&&tuple(s.at,2)&&
    count(s.at[0],1,p.spine.length-2)&&range(s.at[1],0,Math.min(32,distance(p.spine[s.at[0]],p.spine[s.at[0]+1])-1))&&
    tuple(s.datum,2)&&distance(s.datum,p.spine[s.at[0]])<=2&&range(s.halfWidth,7,11)&&range(s.cores,21,31)&&
    count(s.screens,0,13)&&(!s.screens||s.parcel!==null&&Math.abs(2*s.screens+5.5-s.cores)<=1)))reject('station');
  const {stops,total,at,spans}=skyrailAxis(p);
  if(spans>160||stops[0]<p.ramps[0]+95||stops[1]>total-p.ramps[1]-95||stops[1]-stops[0]<400)reject('grade');
  const centers=stops.map(at);
  for(const [i,{parcel,clear}] of p.stations.entries()){
    const {x,z,normal:n}=centers[i];
    if(!within(x,z,492)||!list(clear,0,8,q=>tuple(q,3)&&range(q[2],1,42)&&Math.hypot(q[0]-x,q[1]-z)<320))reject('clearing');
    if(parcel===null)continue;
    // A zero height is the survey's unspecified-height sentinel, not a default to fill in.
    if(!fields(parcel,2)||!range(parcel.height,0,32)||!list(parcel.ring,4,64,q=>tuple(q,2)))reject('parcel');
    const xs:number[]=[],zs:number[]=[];
    for(const [a,b] of parcel.ring){xs.push((a-x)*n.z-(b-z)*n.x);zs.push((a-x)*n.x+(b-z)*n.z);}
    if(!range(Math.min(...xs),-96,-86)||!range(Math.max(...xs),86,96)||
      !range(Math.min(...zs),-21,-14)||!range(Math.max(...zs),14,21))reject('parcel fit');
  }
  const a=p.approach;
  if(!fields(a,5)||!tuple(a.window,2)||!range(a.window[1],320,600))reject('window');
  const [center,radius]=a.window;
  const local=(x:number,z:number,r:number)=>within(x,z,r)&&Math.abs(x-center)+r<=radius&&
    centers.some(q=>Math.hypot(x-q.x,z-q.z)<=360);
  const pose=(q:Pose)=>tuple(q,3)&&local(q[0],q[1],148)&&Math.abs(q[2])<=Math.PI;
  if(!range(center,west+radius,east-radius)||!list(a.tubs,0,16,pose)||!list(a.parking,0,24,q=>
    Array.isArray(q)&&q.length===5&&local(q[0],q[1],152)&&range(q[2],-360,360)&&
    (q[3]==='auto'?count(q[4],0,1):q[3]==='scooter'&&count(q[4],0,0xffffff))))reject('approach');
  const {train,verge}=a;
  if(train!==null){
    if(!tuple(train,2)||!count(train[0],0,1)||!range(Math.abs(train[1]),176,360))reject('train');
    const s=stops[train[0]]+train[1];
    // Eight stationary cars, clear of the station shells and ramp transitions.
    if(!range(s,p.ramps[0]+84,total-p.ramps[1]-84)||stops.some(t=>Math.abs(s-t)<176)||
      [at(s-84),at(s+84)].some(q=>Math.abs(q.x-center)+298>radius||!within(q.x,q.z,298)))reject('train fit');
  }
  if(verge!==null){
    if(!fields(verge,3)||!pose(verge.at)||!count(verge.halfBays,1,12)||!tuple(verge.trees,4))reject('verge');
    const c=Math.cos(verge.at[2]),s=Math.sin(verge.at[2]),[dx,dz,x,z]=verge.trees;
    if(Math.hypot(dx-5*c,dz-5*s)>.05||Math.abs(x*c+z*s)>.1||!range(x*s-z*c,1,4))reject('planting');
  }
  return p;
}
