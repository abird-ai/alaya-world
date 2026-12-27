import {count,fields,frontSpan,parcelKey,range,tuple} from '../design-checks.ts';
import {checkMotifs,flags,type Flag,type Motifs,type Pair} from './heraldry.ts';

type Point=[number,number];
type Pose=[x:number,z:number,angle:number];
type Focus=[x:number,z:number,radius:number];
type Parcel={height:number;ring:Point[]};
export type Trade='sweet'|'watch'|'fashion'|'cafe'|'gallery';
interface Face {edge:Point;out:number;bays:number}
type Order={windows:number;dormers:number;shops:[string,Trade][]};
type Banner={stripes:[number,number,number];panels:[x:number,z:number,width:number,y:number,height:number,paint:number][]};
export type Frontage=Face&(
  | Order&{kind:'pediment'|'casements'|'gable'|'balconies'|'pilaster'}
  | Order&{kind:'flags';flag:Flag}
  | Order&{kind:'grand';name:string;crown:Pair|null}
  | {kind:'mezzanine';name:string;trade:Trade;arches:number;windows:number;attic:number;street:string;rails:number[]}
  | {kind:'colonnade';name:string;flags:Pair;styles:Banner[];banners:[bay:number,style:number][]}
);
type Tables={focus:Focus;at:Pose;step:Point;count:number};
type Feature={at:Pose}&(
  | {kind:'clock';tables:Tables|null}
  | {kind:'dome';radius:number;rise:number}
  | {kind:'turret';name:string;facets:number}
);
export interface House {parcel:Parcel;height:number;colour:number;fronts:Frontage[];feature:Feature|null}
export interface Wing {
  at:Point;width:number;pavilion:boolean;stores:([string,number]|null)[];
  lantern:[x:number,z:number,width:number,depth:number,glass:number,light:number]|null;
  canopy:{span:Point;levels:[number,number,number,number];ribs:[count:number,start:number,pitch:number]}|null;
}
export interface Terminal {
  parcel:Parcel;at:Pose;edges:{portal:Point;arcade:Point;glass:Point};
  boxes:[x:number,z:number,width:number,depth:number,bottom:number,top:number,colour:number][];
  inscription:string;flags:[left:Flag,centre:Flag,right:Flag];wings:Wing[];light:Point;
  vault:{center:number;rise:number;bays:number;ribs:number;arcade:number;figures:Focus};
}
export interface Monument {
  at:Pose;pool:Point;name:string;stone:number;figure:number;
  flowers:[x:number,z:number,count:number,pitch:number,a:number,b:number,c:number];
}
export interface Boulevard {
  schema:2;frame:string;walk:string;credit:string;motifs:Motifs;hall:Terminal|null;monument:Monument|null;
  rows:{focus:Focus;houses:House[]}[];
}

const list=<T>(a:T[],n:number,test:(v:T)=>boolean)=>Array.isArray(a)&&a.length<=n&&a.every(test);
const text=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,56}$/.test(s);
const trade=(s:Trade)=>['sweet','watch','fashion','cafe','gallery'].includes(s);
const rgb=(c:number)=>count(c,0,0xffffff);
const near=(a:number[],b:number[],d:number)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=d;
const point=(p:number[])=>range(p[0],-20000,20000)&&range(p[1],-20000,20000);
const focus=(f:Focus)=>tuple(f,3)&&point(f)&&range(f[2],30,320);
const pose=(p:Pose)=>tuple(p,3)&&point(p)&&Math.abs(p[2])<=Math.PI;
function reject(reason:string):never{throw Error('Invalid boulevard '+reason);}

function banner(b:Banner){
  return fields(b,2)&&tuple(b.stripes,3)&&b.stripes.every(rgb)&&list(b.panels,4,p=>tuple(p,6)&&
    p[2]>0&&Math.abs(p[0])+p[2]/2<=.67&&range(p[1],1.97,2.04)&&range(p[3],16.5,18)&&
    range(p[4],.01,18.077-p[3])&&rgb(p[5]));
}

function front(f:Frontage,r:Point[],used:Set<number>,motifs:Motifs){
  if(!f||!tuple(f.edge,2)||!f.edge.every(i=>count(i,0,r.length-1))||!range(f.out,.01,.45)||!count(f.bays,1,20))
    reject('front');
  const w=frontSpan(r,...f.edge,used);
  if(!w)reject('front alignment');
  if(!range(w,5,84)||!range(w/f.bays,2.1,6))reject('span');
  if(f.kind==='colonnade'){
    if(!fields(f,8)||w<34||!text(f.name)||f.bays%2!==1||w/f.bays<3.1||!flags(motifs,f.flags,2)||
      !list(f.styles,12,banner)||!list(f.banners,12,b=>tuple(b,2)&&Number.isInteger(b[0])&&
        Math.abs(b[0])<f.bays/2&&count(b[1],0,f.styles.length-1))||new Set(f.banners.map(b=>b[0])).size!==f.banners.length)
      reject('colonnade');
  }else{
    if(!count(f.windows,1,24)||!range(w/f.windows,1.9,5.6))reject('windows');
    if(f.kind==='mezzanine'){
      if(!fields(f,11)||w/f.bays<2.45||!text(f.name)||!text(f.street)||!trade(f.trade)||!count(f.arches,0,f.bays)||
        !count(f.attic,1,24)||!range(w/f.attic,1.7,5)||!list(f.rails,12,x=>range(x,1-w/2,w/2-1)))reject('mezzanine');
    }else if(!fields(f,f.kind==='grand'?9:f.kind==='flags'?8:7)||
      (f.kind==='grand'?!text(f.name)||f.crown!==null&&(w<12||!flags(motifs,f.crown,2)):
        f.kind==='flags'?!flags(motifs,[f.flag],1):!['pediment','casements','gable','balconies','pilaster'].includes(f.kind))||
      !count(f.dormers,0,24)||f.dormers*1.8>w||
      !list(f.shops,f.bays,s=>Array.isArray(s)&&s.length===2&&text(s[0])&&trade(s[1]))||!f.shops.length)reject('shops');
  }
  return f.bays+('windows' in f?f.windows*5:f.bays*3);
}

function feature(f:Feature,r:Point[]){
  if(!f||!pose(f.at)||!r.some(p=>near(f.at,p,5)))reject('corner');
  if(f.kind==='turret'){
    if(!fields(f,4)||!text(f.name)||!count(f.facets,3,9)||!(f.facets%2))reject('turret');
  }else if(f.kind==='dome'){
    if(!fields(f,4)||!range(f.radius,1.5,5)||!range(f.rise,.6,4))reject('dome');
  }else if(f.kind==='clock'&&fields(f,3)){
    const t=f.tables;
    if(t!==null&&(!fields(t,4)||!focus(t.focus)||!pose(t.at)||!near(t.at,f.at,25)||!tuple(t.step,2)||
      !range(Math.hypot(...t.step),2.3,5)||!count(t.count,1,8)||
      ![0,t.count-1].every(i=>near(t.focus,[t.at[0]+i*t.step[0],t.at[1]+i*t.step[1]],t.focus[2]-10))))
      reject('terrace');
  }else reject('feature');
}

function wing(w:Wing){
  if(!fields(w,6)||!tuple(w.at,2)||!range(w.at[1],-6,0)||!range(w.width,3,48)||typeof w.pavilion!=='boolean'||
    !list(w.stores,16,s=>s===null||Array.isArray(s)&&s.length===2&&text(s[0])&&rgb(s[1]))||
    !range(w.width/w.stores.length,2.7,5.5))reject('arcade');
  const {canopy:c,lantern:l}=w;
  if(l!==null&&(!w.pavilion||!tuple(l,6)||Math.abs(l[0]-w.at[0])>1||!range(l[1],-16,-5)||
    !range(l[2],2,w.width+.5)||!range(l[3],4,28)||!range(l[4],1,l[2])||!range(l[5],1,l[3])))reject('lantern');
  if(c!==null){
    if(w.pavilion||!fields(c,3)||!tuple(c.span,2)||!tuple(c.levels,4)||!tuple(c.ribs,3))reject('canopy');
    const [a,b]=c.span,[z,t,y,h]=c.levels,[n,x,p]=c.ribs;
    if(Math.abs(a-Math.abs(w.at[0])+w.width/2)>.5||Math.abs(b-Math.abs(w.at[0])-w.width/2)>.5||
      Math.abs(z-w.at[1])>.2||!range(z-t,2,10)||!range(y,11.9,12.2)||!range(h-y,.2,3)||
      !count(n,2,24)||!range(p,1,6)||x<a||x+p*(n-1)>b)reject('canopy fit');
  }
}

function terminal(h:Terminal,motifs:Motifs){
  if(!fields(h,9)||!flags(motifs,h.flags,3)||!pose(h.at)||!text(h.inscription)||!tuple(h.light,2)||!h.light.every(x=>range(x,1,12))||
    !fields(h.edges,3)||!list(h.boxes,16,b=>tuple(b,7)&&range(b[2],1,165)&&range(b[3],1,130)&&
      range(b[4],-3,15)&&range(b[5],b[4]+.1,24)&&rgb(b[6]))||!h.boxes.length||
    !Array.isArray(h.wings)||!count(h.wings.length,2,12))reject('terminal');
  const {portal,arcade,glass}=h.edges,r=h.parcel.ring;
  if(![portal,arcade,glass].every(e=>tuple(e,2)&&count(e[0],0,r.length-1)&&count(e[1],e[0]+1,r.length))||
    portal[1]>arcade[0]||arcade[1]>glass[0])reject('returns');
  const [x,z,a]=h.at,c=Math.cos(a),s=Math.sin(a);
  const local=r.map(([u,v])=>[(u-x)*c+(v-z)*s,(v-z)*c-(u-x)*s]);
  const cut=local.slice(portal[0],portal[1]+1);
  if(!cut.some(([x,z])=>Math.hypot(x,z)<.15)||cut.some(([,z])=>Math.abs(z)>6))reject('entrance');
  const min=Math.min(...local.map(p=>p[0])),max=Math.max(...local.map(p=>p[0])),back=Math.min(...local.map(p=>p[1]));
  if(min> -89||max<71||back> -107||h.boxes.some(([x,z,w,d])=>x-w/2<min-8||x+w/2>max+8||z-d/2<back-8||z+d/2>2))
    reject('terminal fit');
  const v=h.vault;
  if(!fields(v,6)||!range(v.center,back+34,-47)||!range(v.rise,3.4,8)||!count(v.bays,7,11)||
    !count(v.ribs,5,16)||!count(v.arcade,9,15)||!focus(v.figures)||!near(v.figures,h.at,156))reject('vault');
  // Both ranges start at the triumphal arch. No floating or overlapping wings.
  const ends=[7.14,7.14];
  for(const w of h.wings){
    wing(w);
    const side=w.at[0]<0?0:1,x=Math.abs(w.at[0]);
    if(Math.abs(x-w.width/2-ends[side])>.19)reject('wing join');
    ends[side]=x+w.width/2;
  }
  if(Math.abs(ends[0]+cut[0][0])>.55||Math.abs(ends[1]-cut[cut.length-1][0])>.55)reject('wing fit');
}

// Retire with the last supported Boulevard 1 selection, including offline and rollback.
type OriginalFront=Exclude<Frontage,{kind:'flags'|'grand'|'colonnade'}>|Face&(
  | Order&{kind:'flags'}
  | Order&{kind:'grand';name:string;crown:boolean}
  | {kind:'colonnade';name:string;banners:number[]}
);
type Original=Omit<Boulevard,'schema'|'motifs'|'hall'|'rows'>&{
  schema:1;hall:Omit<Terminal,'flags'>|null;
  rows:{focus:Focus;houses:(Omit<House,'fronts'>&{fronts:OriginalFront[]})[]}[];
};
function original(b:Original):Boulevard{
  if('motifs' in b||b.hall!==null&&(!fields(b.hall,8)||'flags' in b.hall))reject('legacy selection');
  function dress(f:OriginalFront):Frontage{
    if(f?.kind==='flags'){
      if('flag' in f)reject('legacy flag');
      return {...f,flag:'cross'};
    }
    if(f?.kind==='grand'){
      if(typeof f.crown!=='boolean')reject('legacy crown');
      return {...f,crown:f.crown?['diagonal','cross']:null};
    }
    if(f?.kind!=='colonnade')return f;
    if('styles' in f||'flags' in f||!list(f.banners,12,Number.isInteger))reject('legacy banners');
    const cream=0xe3dac8,red=0xb53338,blue=0x2e4d78;
    return {...f,flags:['cross','diagonal'],banners:f.banners.map(i=>[i,i%4===0?0:1]),styles:[
      {stripes:[red,red,red],panels:[[.028,1.994,.769,17.214,.225,cream],[.029,2.002,.223,16.951,.781,cream]]},
      {stripes:[cream,blue,blue],panels:[[0,1.986,1.272,16.85,1.218,cream]]},
    ]};
  }
  return {...b,schema:2,motifs:{
    cross:{folds:8,bands:[[0,8,0,0,1,1,0,0xb6222f],[1,3,.375,.375,.625,.625,.012,0xfff9ea],
      [3,5,.125,.125,.875,.875,.012,0xfff9ea],[5,7,.375,.375,.625,.625,.012,0xfff9ea]]},
    diagonal:{folds:8,bands:[[0,8,0,0,1,1,0,0xeeeae2],[0,8,0,1,1,1,.01,0x28548e]]},
  },hall:b.hall&&{...b.hall,flags:['diagonal','cross','diagonal']},rows:b.rows.map(row=>{
    if(!fields(row,2)||!Array.isArray(row.houses)||row.houses.length>24)reject('row');
    return {...row,houses:row.houses.map(h=>{
      if(!fields(h,5)||!Array.isArray(h.fronts)||h.fronts.length>4)reject('house');
      return {...h,fronts:h.fronts.map(dress)};
    })};
  })};
}

export function readBoulevard(value:unknown,frame:string,walk:string){
  const source=value as Boulevard|Original,legacy=source?.schema===1;
  if(!fields(source,legacy?7:8)||!legacy&&source.schema!==2||source.frame!==frame||source.walk!==walk||
    !text(source.credit)||!source.credit.includes('ODbL')||!Array.isArray(source.rows)||source.rows.length>6)reject('selection');
  const b=legacy?original(source):source;
  checkMotifs(b.motifs);
  const seen=new Set<string>();
  function parcel(p:Parcel){
    if(!fields(p,2)||!range(p.height,2,56)||!list(p.ring,256,a=>tuple(a,2)&&point(a))||p.ring.length<3)reject('parcel');
    const key=parcelKey(p.ring);
    if(seen.has(key))reject('duplicate parcel');
    seen.add(key);
  }
  if(b.hall!==null){parcel(b.hall?.parcel);terminal(b.hall,b.motifs);}
  const m=b.monument;
  if(m!==null&&(!fields(m,6)||!pose(m.at)||!tuple(m.pool,2)||!range(m.pool[0],3.4,7)||!range(m.pool[1],2,4)||
    !text(m.name)||!rgb(m.stone)||!range(m.figure,2,5)||!tuple(m.flowers,7)||!near(m.flowers,[0,0],25)||
    !count(m.flowers[2],0,64)||!range(m.flowers[3],.3,1)||!m.flowers.slice(4).every(rgb)))reject('monument');
  let units=0;
  for(const row of b.rows){
    if(!fields(row,2)||!focus(row.focus)||!Array.isArray(row.houses)||row.houses.length>24)reject('row');
    for(const h of row.houses){
      if(!fields(h,5)||!range(h.height,16,28)||!rgb(h.colour)||!Array.isArray(h.fronts)||!count(h.fronts.length,1,4))
        reject('house');
      parcel(h.parcel);
      if(seen.size>25||Math.abs(h.height-h.parcel.height)>5||!h.parcel.ring.every(p=>near(p,row.focus,row.focus[2])))
        reject('house fit');
      const used=new Set<number>();
      for(const f of h.fronts)if((units+=front(f,h.parcel.ring,used,b.motifs))>1000)reject('window budget');
      if(h.feature!==null)feature(h.feature,h.parcel.ring);
    }
  }
  return b;
}
