import {count,fields,parcelKey,range,tuple} from '../design-checks.ts';
import {checkMotifs,flags,type Motifs,type Pair} from './heraldry.ts';

type P=[number,number];
type Parcel={height:number;ring:P[]};
export interface Council {
  parcel:Parcel;focus:P;grade:P;origin:P;axis:number;width:number;length:number;eaves:number;
  height:number;side:number;end:number;door:'east'|'west';dormers:number[];arches:[number,number,number];
}
export interface Shop {
  title:string;trade:string;enamel:number;stock:number;sideDoor:boolean;canvas:'striped'|'plain'|'none';blade:boolean;menu:boolean;
}
interface House {
  parcel:Parcel;edge:P;wall:number;rows:number;pitch:number;roof:number;
  windows:number;shade:number;pattern:number;oriel:P|null;shops:Shop[];
}
export type Elevation=
  | {kind:'stepped';sills:number[];oriel:number;tiers:number;paint:number}
  | {kind:'timber';bays:number;windows:number;pitch:number;gable:number;return:number;sign:string}
  | {kind:'sash';formal:boolean;windows:number;rows:number;paint:number;shutters:number;flowers:boolean;oriel:boolean;pennants:Pair};
export interface Portico {
  parcel:Parcel;way:number;bays:number;eave:number;wall:number;depth:number;title:string;
  arch:{shaft:number;spring:number;rise:number;paint:number;wide:boolean;awning:P|null;sign:'wine'|'deli'};
  blank:number[];levels:number;front:Elevation;
  roof:{paint:number;run:number;rise:number;hip:boolean;dormers:number[]}|null;
}
export interface OldTown {
  schema:2;frame:string;walk:string;credit:string;motifs:Motifs;bounds:[number,number,number,number];hall:Council;
  survey:{way:number;kind:string;half:number;grade:number;flags:number;foot:{x:number;z:number;count:number};steps:number[]}[];
  passage:string;porticoes:Portico[];houses:House[];blades:string;
  tables:{at:P;angle:number;n:number;pitch:number;cover:number;red:boolean}[];
  fountain:{at:P;radii:[number,number,number];neck:number;colour:number;post:[number,number,number,number,number][]}|null;
}

const list=<T>(a:T[],n:number,test:(v:T)=>boolean)=>Array.isArray(a)&&a.length<=n&&a.every(test);
const paint=(v:number)=>count(v,0,0xffffff);
const angle=(v:number)=>range(v,-Math.PI,Math.PI);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,56}$/.test(s);
const bool=(v:boolean)=>typeof v==='boolean';
const length=([x,z]:P,[u,v]:P)=>Math.hypot(u-x,v-z);
function reject(why:string):never{throw Error('Invalid old town '+why);}

function shop(s:Shop){
  return fields(s,8)&&label(s.title)&&['wine','kitchen','goods','deli','books','produce','ceramics','bread','coffee'].includes(s.trade)&&
    paint(s.enamel)&&count(s.stock,0,255)&&bool(s.sideDoor)&&bool(s.blade)&&bool(s.menu)&&
    ['none','plain','striped'].includes(s.canvas);
}
function house(h:House){
  if(!tuple(h.edge,2)||!h.edge.every(i=>count(i,0,h.parcel.ring.length-1))||
    !paint(h.wall)||!paint(h.roof)||!paint(h.shade)||!count(h.pattern,0,255)||!count(h.rows,1,6)||
    !range(h.pitch,2.4,4)||!count(h.windows,1,10)||!list(h.shops,2,shop)||!h.shops.length||
    h.oriel!==null&&(!tuple(h.oriel,2)||!count(h.oriel[0],0,h.windows-1)||!paint(h.oriel[1])))reject('lane');
  const [first,last]=h.edge,ring=h.parcel.ring,w=length(ring[first],ring[last]);
  if(first>=(last||ring.length)||!range(w,4*h.shops.length,28)||!range(w/h.windows,1.9,5.5))reject('lane span');
  // The selected edge may replace a shallow bend, not an entire side
  // around a corner. The original parcel still supplies the collision.
  const [x,z]=ring[first],[u,v]=ring[last];
  let previous=0;
  for(let i=first+1;i<(last||ring.length);i++){
    const a=ring[i][0]-x,b=ring[i][1]-z,t=(a*(u-x)+b*(v-z))/w;
    if(t<=previous||t>=w||Math.abs(a*(v-z)-b*(u-x))>.6*w)reject('lane bend');
    previous=t;
  }
  return h.rows*h.windows;
}

// A covered footway must pass behind the piers, in front of the
// shutters. A street-side approach must run outside the public face.
function approaches(h:Portico,way:OldTown['survey'][number]){
  const [[x,z],[u,v]]=h.parcel.ring,w=Math.hypot(u-x,v-z);
  const dx=(u-x)/w,dz=(v-z)/w;
  let a=way.foot.x-x,b=way.foot.z-z;
  for(let i=0;i<way.steps.length;i+=2){
    const along=a*dx+b*dz,inset=a*dz-b*dx;
    a+=way.steps[i]/100;b+=way.steps[i+1]/100;
    const end=a*dx+b*dz;
    if(Math.min(along,end)>1||Math.max(along,end)<w-1)continue;
    const slope=(a*dz-b*dx-inset)/(end-along);
    const fits=(t:number)=>{
      const d=inset+slope*(t-along);
      return way.grade<0?range(d,1.25,h.depth-.3):range(d,-7,-.6);
    };
    if(fits(1)&&fits(w-1))return true;
  }
  return false;
}

function portico(h:Portico,motifs:Motifs){
  const {ring}=h.parcel,{arch:a,roof:r,front:f,depth}=h;
  const [[x,z],[u,v]]=ring,w=length(ring[0],ring[1]);
  if(!label(h.title)||!paint(h.wall)||!count(h.bays,1,8)||!range(h.eave,10,21)||!count(h.levels,1,4)||
    !list(h.blank,16,i=>count(i,0,ring.length-1))||!h.blank.includes(0)||
    !fields(a,7)||!paint(a.paint)||!range(a.shaft,.44,1.2)||!range(a.spring,1.95,2.65)||
    !range(a.rise,1,4.1-a.spring)||!bool(a.wide)||!['wine','deli'].includes(a.sign)||
    a.awning!==null&&(!tuple(a.awning,2)||!a.awning.every(paint)))reject('portico');
  // Only the first edge may open. Keep a closed rear behind the public
  // strip; every arch needs a clear walking gap between the actual piers.
  if(!range(w,6,30)||!range(depth,3,6)||!range((w-.86)/h.bays-a.shaft,1.6,6))reject('passage');
  const back=ring.slice(2).map(([l,b])=>((l-x)*(v-z)-(b-z)*(u-x))/w);
  if(back.some(d=>d<-.01)||back.filter(d=>d>=depth+2.64).length<2)reject('rear wall');
  if(!f||typeof f!=='object')reject('elevation');
  if(f.kind==='timber'){
    if(!fields(f,7)||!count(f.bays,4,10)||!count(f.windows,3,7)||f.windows%2===0||
      !range(f.pitch,2.5,5)||(f.windows-1)*f.pitch>w-2||!range(f.gable,4,8)||!label(f.sign)||
      !count(f.return,2,ring.length-2)||length(ring[f.return],ring[f.return+1])<5||r!==null)reject('timber gallery');
    return;
  }
  if(!r||!fields(r,5)||!paint(r.paint)||!range(r.run,6,30)||!range(r.rise,2,8)||!bool(r.hip)||
    !list(r.dormers,6,t=>range(t,-.45,.45)))reject('guild roof');
  if(f.kind==='stepped'){
    if(!fields(f,5)||!list(f.sills,12,t=>range(t,-w/2,w/2))||!range(f.oriel,-w/2+1,w/2-1)||
      !count(f.tiers,4,12)||!paint(f.paint)||r.hip)reject('stepped gable');
  }else if(f.kind!=='sash'||!fields(f,9)||!bool(f.formal)||!count(f.windows,2,9)||
    !count(f.rows,1,4)||!paint(f.paint)||!paint(f.shutters)||!bool(f.flowers)||!bool(f.oriel)||
    !flags(motifs,f.pennants,2))reject('windows');
}

function council(h:Council){
  const {origin:o,width:w,length:l}=h;
  if(!tuple(o,2)||!tuple(h.focus,2)||!tuple(h.grade,2)||!angle(h.axis)||!range(w,13,25)||
    !range(l,26,48)||!range(h.eaves,14,18)||!range(h.height,h.eaves+4,h.eaves+12)||
    !count(h.side,5,13)||h.side%2!==1||!count(h.end,2,5)||!['east','west'].includes(h.door)||
    !list(h.dormers,6,x=>range(x,-l/2+2,l/2-2))||!tuple(h.arches,3))reject('council hall');
  const [a,b,r]=h.arches;
  if(!range(r,1,4)||a-r< -w/2||b+r>w/2||a+r>-.9||b-r<.9)reject('vaults');
  const c=Math.cos(h.axis),s=Math.sin(h.axis);
  const center:P=[o[0]+s*l/2,o[1]-c*l/2];
  if(length(h.focus,center)>6||length(h.grade,center)>w/2+5||
    Math.abs((h.grade[0]-center[0])*c+(h.grade[1]-center[1])*s-(h.door==='east'?w/2:-w/2))>2||
    h.parcel.ring.some(([x,z])=>Math.abs((x-center[0])*c+(z-center[1])*s)>w/2+1.5||
      Math.abs((z-center[1])*c-(x-center[0])*s)>l/2+1.5))reject('hall fit');
}

// Retire with the last supported Old Town 1 selection, including offline and rollback.
type OriginalFront=Exclude<Elevation,{kind:'sash'}>|Omit<Extract<Elevation,{kind:'sash'}>,'oriel'|'pennants'>&{flags:boolean};
type Original=Omit<OldTown,'schema'|'motifs'|'porticoes'>&{
  schema:1;porticoes:(Omit<Portico,'front'>&{front:OriginalFront})[];
};
function original(p:Original):OldTown{
  if('motifs' in p||!list(p.porticoes,12,h=>fields(h,12)))reject('legacy inventory');
  const red=0xa42c2c,linen=0xeee8d7;
  return {...p,schema:2,motifs:{
    diagonal:{folds:4,bands:[[0,4,0,0,0,1,0,0x275184],[0,4,0,1,1,1,0,linen]]},
    cross:{folds:4,bands:[
      [0,1,0,0,.4,.4,0,red],[0,1,.4,.4,.6,.6,0,linen],[0,1,.6,.6,1,1,0,red],
      [1,3,0,0,.19,.19,0,red],[1,3,.19,.19,.81,.81,0,linen],[1,3,.81,.81,1,1,0,red],
      [3,4,0,0,.4,.4,0,red],[3,4,.4,.4,.6,.6,0,linen],[3,4,.6,.6,1,1,0,red],
    ]},
  },porticoes:p.porticoes.map((h):Portico=>{
    const f=h.front;
    if(f?.kind!=='sash')return {...h,front:f};
    if(!fields(f,8)||!bool(f.flags)||'oriel' in f||'pennants' in f)reject('legacy windows');
    const {flags:oriel,...front}=f;
    return {...h,front:{...front,oriel,pennants:oriel?['diagonal','cross']:[null,null]}};
  })};
}

export function readOldTown(input:unknown,frame:string,walk:string){
  const source=input as OldTown|Original,legacy=source?.schema===1;
  if(!fields(source,legacy?13:14)||!legacy&&source.schema!==2)reject('study');
  const p=legacy?original(source):source;
  checkMotifs(p.motifs);
  if(p.frame!==frame||p.walk!==walk||!label(p.credit)||!p.credit.includes('ODbL')||
    !tuple(p.bounds,4)||!p.bounds.every(t=>Math.abs(t)<=40000)||!label(p.passage)||
    typeof p.blades!=='string'||!/^\/[A-Z]{2,4}$/.test(p.blades))reject('study');
  const [west,north,east,south]=p.bounds;
  const point=(v:P,margin=0)=>tuple(v,2)&&range(v[0],west+margin,east-margin)&&range(v[1],north+margin,south-margin);
  const keys=new Set<string>();
  function fit(b:Parcel){
    if(!fields(b,2)||!range(b.height,1,60)||!list(b.ring,96,v=>point(v,64))||b.ring.length<3||
      b.ring.some((v,i)=>length(v,b.ring[0])>64||length(v,b.ring[(i+1)%b.ring.length])<.009))reject('parcel');
    const key=parcelKey(b.ring);
    if(keys.has(key))reject('duplicate parcel');
    keys.add(key);
  }
  if(!fields(p.hall,14)||!list(p.houses,48,b=>fields(b,11))||!list(p.porticoes,12,b=>fields(b,12)))reject('inventory');
  fit(p.hall.parcel);council(p.hall);
  let windows=0;
  for(const h of p.houses){fit(h.parcel);windows+=house(h);}
  if(windows>640)reject('window budget');
  if(!list(p.survey,12,s=>fields(s,7)&&count(s.way,1,0xffffffff)&&s.kind==='footway'&&range(s.half,.5,3)&&
    (s.grade===-1&&s.flags===64||s.grade===0&&s.flags===0)&&fields(s.foot,3)&&point([s.foot.x,s.foot.z])&&
    count(s.foot.count,2,32)&&tuple(s.steps,2*s.foot.count-2)&&s.steps.every(d=>count(d,-10000,10000))))reject('footway');
  const ways=new Map(p.survey.map(s=>[s.way,s]));
  if(ways.size!==p.survey.length||ways.size!==new Set(p.porticoes.map(h=>h.way)).size)reject('footway count');
  for(const h of p.porticoes){
    fit(h.parcel);portico(h,p.motifs);
    const way=ways.get(h.way);
    if(!way||!approaches(h,way))reject('arcade approach');
  }
  if(!list(p.tables,12,t=>fields(t,6)&&point(t.at,64)&&angle(t.angle)&&count(t.n,1,8)&&
    range(t.pitch,2,4)&&paint(t.cover)&&bool(t.red)))reject('terrace');
  const f=p.fountain;
  if(f!==null){
    if(!fields(f,5)||!point(f.at,64)||!tuple(f.radii,3)||!range(f.neck,.1,.21)||!paint(f.colour)||
      !list(f.post,18,v=>tuple(v,5)&&range(v[0],1.92,8)&&range(v[1],v[0]+.01,9)&&
        range(v[2],.01,.7)&&range(v[3],.01,.7)&&paint(v[4])))reject('fountain');
    const [base,rim,pool]=f.radii;
    if(!range(rim,1.8,4)||!range(base,rim-.4,rim-.02)||!range(pool,base+.01,rim-.01))reject('basin');
  }
  return p;
}
