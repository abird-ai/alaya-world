import {count,fields,parcelKey,range,tuple} from '../design-checks.ts';
import {drawingCost,type Drawing} from './civic.ts';
import {checkMotifs,type Motif} from './heraldry.ts';

type Point=[number,number];
type Pose=[number,number,number];
type Box=[number,number,number,number];
type Float=[...Pose,length:number,width:number,level:number];
type Parcel={height:number;ring:Point[]};
export interface Pier {label:string;bank:Box;run:Pose[]}
interface Shed {
  parcel:Parcel;focus:Pose;at:Pose;size:Pose;grade:boolean;name:string;flag:boolean;near:number;floats:Float[];
}
export interface Baths {
  parcel:Parcel;at:Pose;name:string;gallery:Pose;wings:Point[];parasols:number[];awning:number;floats:Float[];
}
// Square patchwork uses the same seam marks on both axes, paints by fold.
export type Ensign=Motif|{seams:number[];paints:number[][]};
interface Ship {
  pier:number;berth:Pose;sections:Pose[];paint:Box;detail:string[];horizon:string[];
  rig:(string|[x:number,y:number,z:number,size:number])[];
}
export type Yacht=[...Pose,length:number,hull:number,cover:number,canvas:boolean,jib:number];
type Rack={at:Pose;rows:[x:number,z:number,n:number,pitch:number,angle:number,model:'pedal'|'skiff',paint:number[]][]};
export interface Fleet {
  sailing:Yacht[];groups:{focus:Pose;skiffs:Box[];racks:Rack[];moored:Yacht[]}[];
  swans:Box[];buoys:Point[];
}
export interface Quays {
  clock:{at:Pose;slope:number;flowers:number[];hands:Pose[]}|null;
  cart:{at:Pose;name:string;canopy:number}|null;
  seats:{angle:number;paint:number;points:Point[]}[];
  terrace:Point[];rails:Box[];lamps:Point[];fountains:Pose[];
  planting:({points:Box[]}|{at:Point;step:Point;scales:number[]})[];
}
export interface Harbour {
  schema:2;frame:string;walk:string;credit:string;bounds:Box;shore:Box;ensign:Ensign|null;
  piers:Pier[];buildings:Shed[];baths:Baths|null;drawings:Record<string,Drawing>;
  ship:Ship|null;fleet:Fleet;quays:Quays;
}

function reject(why:string):never{throw Error('Invalid harbour '+why);}
const list=<T>(a:T[],n:number,test:(v:T)=>boolean)=>Array.isArray(a)&&a.length<=n&&a.every(test);
const rgb=(v:number)=>count(v,0,0xffffff);
const angle=(v:number)=>range(v,-Math.PI,Math.PI);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,72}$/.test(s);
const box=(b:Box)=>tuple(b,4)&&b.every(q=>Math.abs(q)<=40000)&&b[2]>b[0]&&b[3]>b[1];
type Position=[number,number,...unknown[]];
const within=([w,n,e,s]:Box,[x,z]:Position,pad=0)=>range(x,w+pad,e-pad)&&range(z,n+pad,s-pad);
const distance=(a:Position,b:Position)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const pose=(v:Pose)=>tuple(v,3)&&angle(v[2]);
const focus=(v:Pose)=>tuple(v,3)&&range(v[2],120,650);
const colors=(v:number[])=>list(v,8,rgb)&&v.length>0;

// A landing starts at a directed shore edge. Additional segments inherit
// the first gate; they never introduce a new gate or a walking surface.
function pier(p:Pier,shore:Box){
  if(!fields(p,3)||!label(p.label)||!tuple(p.bank,4)||!list(p.run,4,v=>
    tuple(v,3)&&within(shore,v,32)&&range(v[2],1.5,10))||p.run.length<2)reject('pier');
  const [x,z,u,w]=p.bank,[[a,b],[c,d]]=p.run,l=Math.hypot(u-x,w-z),dx=(u-x)/l,dz=(w-z)/l;
  const along=(a-x)*dx+(b-z)*dz;
  if(!range(l,.25,160)||!range(along,-.05,l+.05)||Math.abs((a-x)*dz-(b-z)*dx)>1.35||
    Math.abs((c-a)*dz-(d-b)*dx)<.65*distance(p.run[0],p.run[1]))reject('shore fit');
  let length=0;
  for(let i=1;i<p.run.length;i++){
    const span=distance(p.run[i-1],p.run[i]);
    if(!range(span,3,90)||(length+=span)>124)reject('gangway');
  }
}

function buildings({buildings:sites,baths:b,shore}:Harbour){
  const seen=new Set<string>();
  function fit({at,parcel:p,name,floats}:Baths|Shed){
    if(!pose(at)||!within(shore,at,64)||!label(name)||!fields(p,2)||!range(p.height,1,20)||
      !list(p.ring,128,t=>tuple(t,2)&&distance(t,at)<80)||p.ring.length<4||
      !list(floats,12,v=>tuple(v,6)&&distance(at,v)<140&&angle(v[2])&&
        range(v[3],2,70)&&range(v[4],.5,12)&&range(v[5],.3,1.8)))reject('parcel');
    const key=parcelKey(p.ring);
    if(seen.has(key))reject('duplicate parcel');
    seen.add(key);
    const [x,z,a]=at,c=Math.cos(a),s=Math.sin(a);
    return p.ring.map(([u,w])=>[(u-x)*c+(w-z)*s,(w-z)*c-(u-x)*s]);
  }
  if(!list(sites,8,v=>fields(v,9)))reject('sheds');
  for(const site of sites){
    const ring=fit(site);
    if(!focus(site.focus)||distance(site.focus,site.at)>site.focus[2]-64||!range(site.near,5,155)||
      !tuple(site.size,3)||typeof site.flag!=='boolean'||typeof site.grade!=='boolean')reject('shed');
    const [l,w,y]=site.size;
    if(!range(l,5,32)||!range(w,4,18)||!range(y,site.grade?-.5:.35,1.6)||
      ring.some(([x,z])=>Math.abs(x)>l/2+.5||Math.abs(z)>w/2+.5)||
      [-1,1].some(t=>!ring.some(([x])=>x*t>l/2-.5)||!ring.some(([,z])=>z*t>w/2-.5)))reject('shed fit');
  }
  if(b===null)return;
  if(!fields(b,8))reject('baths');
  const ring=fit(b);
  if(!tuple(b.gallery,3)||!range(b.gallery[0],-25,-24)||!range(b.gallery[1],20,96)||!range(b.gallery[2],4,6)||
    !rgb(b.awning)||!list(b.parasols,6,t=>range(t,-10,9))||!list(b.wings,10,v=>tuple(v,2)&&
      Math.abs(v[0])+v[1]/2<=b.gallery[1]/2+.1&&range(v[1],3.5,5.5))||!b.wings.length)reject('baths');
  // Every projecting wing must still end at a mapped hut, and vice versa.
  const ends=ring.filter(([,z])=>z> -1.5);
  if(b.wings.some(([x,w],i)=>i>0&&x-b.wings[i-1][0]<(w+b.wings[i-1][1])/2+1||
      [-1,1].some(s=>!ends.some(([u])=>Math.abs(u-x-s*w/2)<.72)))||
    ends.some(([u])=>!b.wings.some(([x,w])=>Math.abs(u-x)<w/2+.72))||
    ring.some(([u,z])=>Math.abs(u)>b.gallery[1]/2+1||z<b.gallery[0]-b.gallery[2]/2-3.1))reject('bath fit');
}

function patches(e:Ensign|null){
  if(e===null)return 0;
  if(!fields(e,2))reject('ensign');
  if('bands' in e){
    checkMotifs({ensign:e});
    return e.bands.reduce((n,[first,end])=>n+end-first,0);
  }
  const {seams,paints}=e;
  if(!list(seams,7,s=>count(s,0,256))||seams.length<2||seams[0]!==0||
    seams.some((s,i)=>i>0&&s<=seams[i-1]))reject('ensign seams');
  const n=seams.length-1;
  if(!list(paints,n,p=>list(p,n,rgb)&&p.length===n)||paints.length!==n)reject('ensign paints');
  return n*n;
}

function vessel({ship:s,drawings,piers}:Harbour,patches:number){
  if(!drawings||typeof drawings!=='object'||Array.isArray(drawings))reject('library');
  const names=new Set(Object.keys(drawings));
  if(!s){
    if(s!==null||names.size)reject('unused drawings');
    return;
  }
  if(!fields(s,7)||!count(s.pier,0,piers.length-1)||!pose(s.berth)||!tuple(s.paint,4)||!s.paint.every(rgb)||
    !list(s.sections,48,v=>tuple(v,3)&&range(v[0],-45,45)&&range(v[1],0,10)&&range(v[2],.2,5))||s.sections.length<4||
    s.sections.some(([x],i)=>i>0&&x<s.sections[i-1][0]+.02))reject('hull');
  const [[x,z,w],[u,v,t]]=piers[s.pier].run,[offset,away,a]=s.berth;
  if(offset+s.sections[0][0]<1||offset+s.sections.at(-1)![0]>Math.hypot(u-x,v-z)-1||
    Math.abs(a-Math.atan2(v-z,u-x))>.025||!range(Math.abs(away),Math.max(w,t)/2+Math.max(...s.sections.map(v=>v[1]))+1,32))
    reject('berth');
  if(names.size>20||!s.detail?.length||!s.horizon?.length)reject('ship');
  let cost=0,hoist=false;
  for(const group of [s.detail,s.horizon,s.rig]){
    if(!Array.isArray(group)||group.length>20)reject('sheet');
    for(const key of group){
      if(typeof key==='string'){
        if(!/^[a-z][a-z0-9-]{0,39}$/.test(key))reject('sheet');
        if(!names.delete(key))reject('drawing budget');
        cost+=drawingCost(drawings[key],true);
      }else{
        if(group!==s.rig||hoist||!tuple(key,4)||!range(key[0],-48,48)||!range(key[1],1,32)||
          !range(key[2],-12,12)||!range(key[3],.25,4))reject('ensign mount');
        hoist=true;cost+=patches;
      }
      if(cost>12000)reject('drawing budget');
    }
  }
  if(names.size)reject('unused drawings');
}

function fleet(f:Fleet,bounds:Box){
  const yacht=(y:Yacht)=>Array.isArray(y)&&y.length===8&&within(bounds,y)&&angle(y[2])&&range(y[3],5,16)&&
    rgb(y[4])&&rgb(y[5])&&typeof y[6]==='boolean'&&rgb(y[7]);
  if(!fields(f,4)||!list(f.sailing,12,yacht)||!list(f.swans,32,v=>tuple(v,4)&&within(bounds,v)&&angle(v[2])&&angle(v[3]))||
    !list(f.buoys,32,v=>tuple(v,2)&&within(bounds,v))||!list(f.groups,8,g=>fields(g,4)))reject('fleet');
  let cost=0;
  for(const g of f.groups){
    const local=(p:Position)=>within(bounds,p)&&distance(g.focus,p)<g.focus[2]-50;
    if(!focus(g.focus)||!list(g.skiffs,48,v=>tuple(v,4)&&local(v)&&angle(v[2])&&rgb(v[3]))||
      !list(g.moored,48,v=>yacht(v)&&local(v))||!list(g.racks,6,t=>fields(t,2)&&pose(t.at)&&local(t.at)))reject('anchorage');
    cost+=g.skiffs.length+g.moored.length;
    for(const t of g.racks){
      if(!list(t.rows,8,r=>Array.isArray(r)&&r.length===7&&range(r[0],-80,80)&&range(r[1],-20,20)&&count(r[2],1,24)&&
        range(r[3],2,9)&&r[0]+(r[2]-1)*r[3]<=80&&angle(r[4])&&['skiff','pedal'].includes(r[5])&&colors(r[6])))reject('rack');
      for(const r of t.rows)cost+=r[2];
    }
  }
  if(cost>112)reject('fleet budget');
}

function promenade(q:Quays,shore:Box){
  const point=(v:Point)=>tuple(v,2)&&within(shore,v,48);
  if(!fields(q,8)||!list(q.seats,24,s=>fields(s,3)&&angle(s.angle)&&rgb(s.paint)&&list(s.points,48,point))||
    q.seats.reduce((n,s)=>n+s.points.length,0)>128||!list(q.lamps,48,point)||!list(q.fountains,12,v=>pose(v)&&within(shore,v,48))||
    !list(q.terrace,36,point)||!list(q.rails,48,v=>tuple(v,4)&&point([v[0],v[1]])&&point([v[2],v[3]])))reject('promenade');
  let total=0;
  function rail(l:number){if(!range(l,.5,180)||(total+=l)>1200)reject('rail');}
  for(let i=1;i<q.terrace.length;i++)rail(distance(q.terrace[i-1],q.terrace[i]));
  for(const [x,z,u,w] of q.rails)rail(Math.hypot(u-x,w-z));
  const {cart,clock}=q;
  if(cart!==null&&(!fields(cart,3)||!pose(cart.at)||!within(shore,cart.at,48)||!label(cart.name)||!rgb(cart.canopy)))reject('cart');
  if(clock!==null&&(!fields(clock,4)||!pose(clock.at)||!within(shore,clock.at,48)||!range(clock.slope,-.12,.12)||
    !colors(clock.flowers)||!list(clock.hands,3,v=>tuple(v,3)&&angle(v[0])&&range(v[1],.5,2.8)&&range(v[2],.24,.5))))reject('dial');
  if(!Array.isArray(q.planting)||q.planting.length>32)reject('planting');
  let n=0;
  for(const row of q.planting){
    if(!row||typeof row!=='object')reject('row');
    if('points' in row){
      if(!fields(row,1)||!list(row.points,64,v=>tuple(v,4)&&within(shore,v,48)&&range(v[2],.5,2)&&count(v[3],0,2)))reject('tree');
      n+=row.points.length;
    }else{
      if(!fields(row,3)||!point(row.at)||!tuple(row.step,2)||!range(Math.hypot(...row.step),2,20)||
        !list(row.scales,64,s=>s===0||range(s,.5,2)))reject('row');
      const m=row.scales.length-1;
      if(m<0||!point([row.at[0]+m*row.step[0],row.at[1]+m*row.step[1]]))reject('row end');
      n+=m+1;
    }
    if(n>192)reject('tree budget');
  }
}

// Retire with the last supported Harbour 1 selection, including offline and rollback.
type Original=Omit<Harbour,'schema'|'ensign'|'ship'>&{schema:1;ship:(Omit<Ship,'rig'>&{rig:string[]})|null};
function original(p:Original):Harbour{
  if('ensign' in p||p.ship&&!list(p.ship.rig,20,key=>typeof key==='string'))reject('legacy rig');
  const red=0xda2a2b,shade=0xb61f23,white=0xfff9ed;
  return {...p,schema:2,ensign:{seams:[0,5,12,15,18,25,30],paints:[
    [red,red,red,red,red,red],[red,red,white,white,red,red],[red,white,white,white,white,red],
    [shade,white,white,white,white,shade],[shade,shade,white,white,shade,shade],[red,red,red,red,red,red],
  ]}};
}

export function readHarbour(input:unknown,frame:string,walk:string){
  const source=input as Harbour|Original,legacy=source?.schema===1;
  if(!fields(source,legacy?13:14)||!legacy&&source.schema!==2)reject('study');
  const p=legacy?original(source):source;
  if(p.frame!==frame||p.walk!==walk||!label(p.credit)||!p.credit.includes('ODbL')||
    !box(p.bounds)||!box(p.shore)||!within(p.bounds,p.shore)||!within(p.bounds,[p.shore[2],p.shore[3]])||
    !Array.isArray(p.piers)||p.piers.length>12)reject('study');
  for(const site of p.piers)pier(site,p.shore);
  buildings(p);vessel(p,patches(p.ensign));fleet(p.fleet,p.bounds);promenade(p.quays,p.shore);
  return p;
}
