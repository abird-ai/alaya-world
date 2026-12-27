import {count,fields,parcelKey,range,tuple} from '../design-checks.ts';

type Point={x:number;z:number};
type Pair=[number,number];
type Parcel={height:number;ring:Pair[]};
interface Way {
  way:number;kind:'steps'|'footway';half:number;grade:number;flags:number;publicFoot:false;
  foot:Point&{count:number};steps:number[];
}
// An elevated garden is scenery, not a walking surface. Local track metres
// run east to the elbow, then south. Station the two sets of bearings separately.
export interface Greenway {
  schema:1;frame:string;walk:string;credit:string;name:[string,string];
  bounds:[number,number,number,number];origin:Point;bearing:number;
  grade:{datum:number;from:number;slope:number;raise:number};
  track:Pair[];elbow:number;sections:[from:number,half:number,bed:number,bearing:number][];
  girder:{pitch:number;stringers:number[];rails:number[];lamps:number;trees:[first:number,every:number];
    black:number;steel:number;edge:number;concrete:number};
  piers:Pair[];bents:number[];lifts:{at:Point;reverse:boolean;parcel:Parcel|null}[];
  stair:{foot:Point;angle:number;flights:[end:number,landing:number,fraction:number,treads:number][];
    toe:[center:number,depth:number,height:number]};
  survey:Way[];
}

const list=(a:unknown[],lo:number,hi:number)=>Array.isArray(a)&&count(a.length,lo,hi);
const coord=(x:number)=>range(x,-40000,40000);
const point=(p:Point)=>fields(p,2)&&coord(p.x)&&coord(p.z);
const ordered=(a:number[],max:number,lo:number,hi:number,gap:number)=>list(a,1,max)&&
  a.every((v,i)=>range(v,i?a[i-1]+gap:lo,hi));
function reject(why:string):never{throw Error('Invalid greenway '+why);}

function structure(p:Greenway){
  const {track,elbow,grade:g,girder:k,sections,piers,bents}=p;
  if(!list(track,3,80)||!track.every(t=>tuple(t,2)&&t.every(v=>range(v,-2500,2500)))||
    !count(elbow,1,track.length-2)||!fields(g,4)||!range(g.datum,8,28)||!range(g.slope,0,.08)||
    !range(g.from,track[elbow][1],track.at(-1)![1])||!range(g.raise,0,8))reject('alignment');
  if(!fields(k,9)||!range(k.pitch,1.15,3)||!ordered(k.stringers,4,.1,.85,.1)||!ordered(k.rails,8,-1.8,1,.1)||
    !count(k.lamps,2,24)||k.lamps%2||!tuple(k.trees,2)||!count(k.trees[1],6,32)||!count(k.trees[0],0,k.trees[1]-1)||
    ![k.black,k.steel,k.edge,k.concrete].every(v=>count(v,0,0xffffff)))reject('girder');
  const [west,north,east,south]=p.bounds,angle=p.bearing*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  let length=0,posts=0;
  for(let i=0;i<track.length;i++){
    const [x,z]=track[i];
    if(!range(p.origin.x+c*x-s*z,west+180,east-180)||!range(p.origin.z+s*x+c*z,north+180,south-180))reject('bounds');
    if(!i)continue;
    const [u,v]=track[i-1],dx=x-u,dz=z-v,d=Math.hypot(dx,dz);
    if(!range(d,3,180)||(i<=elbow?dx<1||dz< -dx*.5:dz<1))reject('span');
    if(i>1){
      const a=u-track[i-2][0],b=v-track[i-2][1];
      if(a*dx+b*dz<.5*d*Math.hypot(a,b))reject('bend');
    }
    length+=d;posts+=Math.ceil(d/k.pitch);
  }
  if(length>2600||posts>1700)reject('span budget');
  const end=track.at(-1)![1];
  if(!list(sections,1,8)||!sections.every((r,i)=>tuple(r,4)&&range(r[0],i?sections[i-1][0]+5:-2500,end)&&
    range(r[1],4,7)&&range(r[2],.72*r[1],.93*r[1])&&range(r[3],.65*r[1],r[1]-.55))||
    track.some(([,z])=>z<sections[0][0]))reject('section');
  if(!ordered(bents,88,track[elbow][1],end-.1,4)||!list(piers,1,24)||piers.length+bents.length>96)reject('supports');
  for(let i=0,j=1;i<piers.length;i++){
    const r=piers[i];
    if(!tuple(r,2)||!range(r[0],i?piers[i-1][0]+4:track[0][0],track[elbow][0]-.1))reject('pier');
    while(track[j][0]<=r[0])j++;
    const [x,z]=track[j-1],[u,v]=track[j];
    if(r[1]<sections[0][0]||Math.abs(r[1]-z-(v-z)*(r[0]-x)/(u-x))>.75)reject('pier bearing');
  }
  // Lift enclosures, the open stair and its overlooks adjoin the flat arm.
  return (x:number,z:number)=>{
    const dx=x-p.origin.x,dz=z-p.origin.z,a=c*dx+s*dz,b=c*dz-s*dx;
    if(b<g.from)return false;
    for(let i=elbow+1;i<track.length;i++){
      const [u,v]=track[i-1],w=track[i][0]-u,h=track[i][1]-v;
      const t=Math.max(0,Math.min(1,((a-u)*w+(b-v)*h)/(w*w+h*h)));
      if(Math.hypot(a-u-t*w,b-v-t*h)<=11)return true;
    }
    return false;
  };
}

function entrance({stair:r,survey}:Greenway,near:ReturnType<typeof structure>){
  if(!fields(r,4)||!point(r.foot)||!range(r.angle,-Math.PI,Math.PI)||!list(r.flights,1,5)||!tuple(r.toe,3))reject('stair');
  const {foot,flights,toe:[center,depth,height]}=r;
  let start=0,rise=0,treads=0;
  for(const f of flights){
    if(!tuple(f,4)||!count(f[3],4,32)||!range((f[0]-start)/f[3],.24,.5)||!range(f[1]-f[0],1,14)||
      !range(f[2],rise+.08,1))reject('flight');
    start=f[1];rise=f[2];treads+=f[3];
  }
  if(start>64||rise!==1||treads>96||!range(center-depth/2,-.1,0)||!range(center+depth/2,flights[0][1]-.25,flights[0][1])||
    !range(height,2.2,2.8))reject('stair contact');
  // Survey order: each flight and its landing (either direction), then
  // connected elevated paths. No other ground-level ribbon can be hidden.
  const pairs=2*flights.length,ids=new Set<number>(),joins=new Set<string>();
  if(!list(survey,pairs+1,24))reject('survey');
  let nodes=0;
  for(let i=0;i<survey.length;i++){
    const w=survey[i],deck=i>=pairs,previous=i?survey[i-1].grade:0;
    if(!fields(w,8)||!count(w.way,1,0xffffffff)||ids.has(w.way)||w.publicFoot!==false||!range(w.half,.5,2)||
      w.kind!==(!deck&&i%2===0?'steps':'footway')||w.flags!==(deck?32:0)||
      !count(w.grade,i?Math.max(1,previous):0,i?3:0)||deck&&w.grade!==previous||
      !fields(w.foot,3)||!coord(w.foot.x)||!coord(w.foot.z)||!count(w.foot.count,2,i<pairs-1?2:16)||
      !tuple(w.steps,2*w.foot.count-2)||!w.steps.every(d=>count(d,-4000,4000)))reject('way');
    ids.add(w.way);nodes+=w.foot.count;
    const line:Pair[]=[];
    let x=Math.round(w.foot.x*100),z=Math.round(w.foot.z*100);
    if(x/100!==w.foot.x||z/100!==w.foot.z)reject('survey precision');
    for(let j=0;j<w.foot.count;j++){
      if(j){
        const a=w.steps[2*j-2],b=w.steps[2*j-1];
        if(!a&&!b)reject('empty link');
        x+=a;z+=b;
      }
      if(!near(x/100,z/100)||Math.hypot(x/100-foot.x,z/100-foot.z)>110)reject('detached link');
      line.push([x/100,z/100]);
    }
    if(i&&!line.some(p=>joins.has(String(p))))reject('disconnected link');
    for(const p of line)joins.add(String(p));
    if(deck)continue;
    const j=i>>1,[end,landing]=flights[j];
    const fits=(t:number,tolerance:number)=>line.some(([a,b])=>
      Math.hypot(a-foot.x-t*Math.sin(r.angle),b-foot.z+t*Math.cos(r.angle))<=tolerance);
    if(!fits(i%2?end:j?flights[j-1][1]:0,.2)||!fits(i%2?landing:end,i===pairs-1?1:.2))reject('stair survey');
  }
  if(nodes>96)reject('survey budget');
}

export function readGreenway(input:unknown,frame:string,walk:string):Greenway{
  const p=input as Greenway;
  if(!fields(p,18)||p.schema!==1||p.frame!==frame||p.walk!==walk||p.credit!=='© OpenStreetMap contributors · ODbL 1.0'||
    !list(p.name,2,2)||!p.name.every(s=>typeof s==='string'&&/^[A-Z0-9]{1,10}$/.test(s))||
    !tuple(p.bounds,4)||!p.bounds.every(coord)||!point(p.origin)||!range(p.bearing,-60,60))reject('plan');
  const near=structure(p),keys=new Set<string>();
  entrance(p,near);
  if(!list(p.lifts,0,8))reject('lifts');
  for(const lift of p.lifts){
    if(!fields(lift,3)||!point(lift.at)||!near(lift.at.x,lift.at.z)||typeof lift.reverse!=='boolean')reject('lift');
    const {at,parcel:b}=lift,key=at.x+','+at.z;
    if(keys.has(key))reject('duplicate lift');
    keys.add(key);
    if(b===null)continue;
    if(!fields(b,2)||!range(b.height,0,24)||!list(b.ring,3,16)||!b.ring.every(v=>tuple(v,2)&&
      Math.hypot(v[0]-at.x,v[1]-at.z)<=6)||keys.has(parcelKey(b.ring)))reject('lift parcel');
    keys.add(parcelKey(b.ring));
  }
  return p;
}
