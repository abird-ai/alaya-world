import {count,fields,frontSpan,parcelKey,range,tuple} from '../design-checks.ts';

type P=[number,number];
type Pose=[x:number,z:number,angle:number];
type Parcel={height:number;ring:P[]};
type Site={parcel:Parcel;at:Pose};
type Landmark=Site&{focus:P;datum:P};
type Row=[count:number,start:number,pitch:number];
type Roof=[x:number,z:number,bearing:number,width:number,depth:number,level:number,rise:number,hip:number];

export interface Belfry {at:P;open:boolean;niche:boolean;cap:P[];skyline:P[]}
type Aisle={pitch:number;lower:boolean[]};
export interface Basilica extends Landmark {
  towers:Belfry[];arcade:[Aisle,Aisle];clerestory:number[];
  spire:{z:number;paint:number;cap:number}|null;
  recess:{z:number;datum:P;drop:number};
  door:{z:number;fan:[steps:number,radius:number,going:number,rise:number,sill:number]};
}
export interface Gallery extends Site {
  datum:P;ridge:P;sides:{pitch:number;arches:[radius:number,barred:boolean][]}[];
}
export interface Chapel extends Site {
  datum:P;ridge:number;paint:number;bays:Row;dormers:number[];bell:number|null;statue:Pose|null;
}
export interface ShopRow {
  parcel:Parcel;eave:number;colour:number;style:'shutters'|'brackets';
  roof:[rise:number,inset:number,angle:number,tile:number];
  fronts:{edge:number;shutter:number;bays:['door'|'display',number|null][]}[];
}
export interface Terrace {
  basilica:Basilica;island:{focus:P;hall:Gallery;chapel:Chapel}|null;
  walls:P[][];steps:{a:P;b:P;count:number;half:number;tread:number;accent:number}|null;
  shops:ShopRow[];
}

export interface Cross extends Landmark {
  kind:'cross';tower:P;year:string;radius:number;lights:Row;buttresses:number[];
  openings:number[];door:number;roofs:Roof[];tile:number;
}
export interface Hip extends Landmark {
  kind:'hip';tower:P;radius:number;helm:P[];roof:Roof;tile:number;sides:number[];west:number[];east:number[];
}
export interface House {
  parcel:Parcel;rows:number;colour:number;shutter:number;fronts:[first:number,last:number,bays:number][];
  gable:string|null;awning:number|null;tile:number;
}
export interface Wings extends Site {
  kind:'wings';fronts:[x:number,z:number,bearing:number,width:number,bays:number,balcony:boolean][];
  wings:number[];tile:number;
}
export interface Stepped extends Landmark {kind:'stepped';roofs:Roof[];tile:number;turrets:number[];bays:P}
interface Cloister extends Site {kind:'cloister';height:number;ridge:[number,number,number,number];tile:number}
export interface Square {
  churches:(Cross|Hip)[];houses:House[];courts:(Wings|Stepped|Cloister)[];
  fountain:Pose|null;benches:Pose[];tables:Pose[];
}
export interface Precinct {schema:1;frame:string;walk:string;credit:string;terraces:Terrace[];squares:Square[]}

function reject(reason:string):never{throw Error('Invalid precinct '+reason);}
const list=<T>(v:T[],max:number,test:(x:T,i:number)=>boolean,min=0)=>
  Array.isArray(v)&&count(v.length,min,max)&&v.every(test);
const rgb=(x:number)=>count(x,0,0xffffff);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,56}$/.test(s);
const dist=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=(p:P)=>tuple(p,2)&&Math.abs(p[0])<20000&&Math.abs(p[1])<20000;
const angle=(a:number)=>range(a,-Math.PI,Math.PI);
const pose=(a:Pose)=>tuple(a,3)&&angle(a[2]);
const ordered=(a:number[],l:number,h:number,gap:number,min=0)=>
  list(a,16,(x,i)=>range(x,l,h)&&(!i||x-a[i-1]>=gap),min);
const row=([n,x,p]:Row,end:number)=>count(n,3,10)&&range(p,3.3,6.5)&&range(x,1.7,4)&&range(x+(n-1)*p,end-4,end-1.6);
const roof=(r:Roof)=>tuple(r,8)&&angle(r[2])&&range(r[3],5,54)&&range(r[4],4,28)&&
  range(r[5],7,22)&&range(r[6],2,13)&&range(r[7],0,r[3]/2);

// Each ridge caps one supporting masonry block. A hip can change, not its bearing or seat.
function covers(r:Roof,x:number,z:number,angle:number,w:number,d:number,y:number){
  return roof(r)&&Math.abs(r[2]-angle)<.025&&Math.abs(r[5]-y)<.2&&
    range(r[3]-w,0,4)&&range(r[4]-d,0,3)&&
    Math.abs(r[0]-x)<1&&Math.abs(r[1]-z)<1;
}

// Fit the complete site in its own axes before applying the detailed architectural kit.
function fit(s:Site,w:number,n:number,e:number,b:number){
  if(!pose(s.at))reject('origin');
  const [x,z,a]=s.at,c=Math.cos(a),t=Math.sin(a);
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [u,v] of s.parcel.ring){
    const i=c*(u-x)+t*(v-z),j=c*(v-z)-t*(u-x);
    left=Math.min(left,i);top=Math.min(top,j);right=Math.max(right,i);bottom=Math.max(bottom,j);
  }
  if(Math.max(Math.abs(left-w),Math.abs(top-n),Math.abs(right-e),Math.abs(bottom-b))>2)reject('site fit');
}

function profile(a:P[],y:number,r:number,top:number,tolerance:number){
  return list(a,12,(p,i)=>tuple(p,2)&&range(p[1],.025,6)&&(!i?p[0]===y&&p[1]===r:
    p[0]>a[i-1][0]&&p[1]<a[i-1][1]),3)&&Math.abs(a[a.length-1][0]-top)<=tolerance&&a[a.length-1][1]<.25;
}

function basilica(b:Basilica){
  fit(b,-15,-55,13,0);
  if(!fields(b,10)||!point(b.focus)||dist(b.focus,b.at)>48||!point(b.datum)||dist(b.datum,[13,-16])>3||
    !list(b.towers,2,t=>fields(t,5)&&tuple(t.at,2)&&range(Math.abs(t.at[0]),9.1,9.55)&&range(t.at[1],-4.2,-3.5)&&
      typeof t.open==='boolean'&&typeof t.niche==='boolean'&&profile(t.cap,53.53,2.72,57.52,3)&&
      profile(t.skyline,41.23,3.128,t.cap[t.cap.length-1][0],.3))||
    b.towers.length===2&&dist(b.towers[0].at,b.towers[1].at)<9||
    !list(b.arcade,2,(a,i)=>fields(a,2)&&range(a.pitch,3.5,7.5)&&list(a.lower,8,v=>typeof v==='boolean',3)&&
      Math.abs(a.pitch*a.lower.length-(i?28.408:22.413))<.12,2)||
    !ordered(b.clerestory,-12,12,5,2))reject('basilica');
  const {spire:s,recess:r,door:d}=b;
  if(s!==null&&(!fields(s,3)||!range(s.z,-51,-12)||!rgb(s.paint)||!rgb(s.cap))||
    !fields(r,3)||!range(r.z,-24,-12)||!point(r.datum)||dist(r.datum,[-15.4,r.z])>1||!range(r.drop,.5,1.2)||
    !fields(d,2)||!range(d.z,-30,-11)||!tuple(d.fan,5))reject('portal');
  const [steps,radius,going,rise,sill]=d.fan;
  if(!count(steps,4,10)||!range(radius,2.3,3.6)||!range(going,.19,.35)||!range(rise,.12,.19)||
    !range(radius-going*(steps-1),1.3,2)||Math.abs(steps*rise-sill)>.01)reject('fan');
}

function island({focus,hall:h,chapel:c}:NonNullable<Terrace['island']>){
  fit(h,-13,-10,13,10);fit(c,-8,0,8,31);
  if(!point(focus)||dist(focus,h.at)>35||dist(focus,c.at)>35||!fields(h,5)||!point(h.datum)||dist(h.datum,h.at)>20||
    !tuple(h.ridge,2)||!range(h.ridge[0],1,8)||!range(h.ridge[1],21,26)||
    !list(h.sides,4,(s,i)=>fields(s,2)&&range(s.pitch,3.4,6)&&
      list(s.arches,6,a=>Array.isArray(a)&&a.length===2&&range(a[0],1,s.pitch/2-.25)&&typeof a[1]==='boolean',2)&&
      Math.abs(s.pitch*s.arches.length-(i%2?16:22))<.45,4))reject('gallery');
  if(!fields(c,9)||!point(c.datum)||dist(c.datum,c.at)>28||!range(c.ridge,21.9,23)||!rgb(c.paint)||
    !tuple(c.bays,3)||!row(c.bays,25)||!ordered(c.dormers,2,23,2)||
    c.bell!==null&&!range(c.bell,1,21)||c.statue!==null&&(!pose(c.statue)||dist(c.statue,c.at)>40))reject('chapel');
}

function shop(s:ShopRow){
  const {ring}=s.parcel;
  if(!fields(s,6)||!rgb(s.colour)||!range(s.eave,14,30)||!['shutters','brackets'].includes(s.style)||
    !tuple(s.roof,4)||!range(s.roof[0],2,6)||!range(s.roof[1],.35,.8)||!angle(s.roof[2])||!rgb(s.roof[3])||
    !list(s.fronts,8,f=>fields(f,3)&&count(f.edge,0,ring.length-1)&&rgb(f.shutter)&&
      list(f.bays,12,b=>Array.isArray(b)&&b.length===2&&['door','display'].includes(b[0])&&(b[1]===null||rgb(b[1])),1)&&
      range(dist(ring[f.edge],ring[(f.edge+1)%ring.length])/f.bays.length,2,5))||
    new Set(s.fronts.map(f=>f.edge)).size!==s.fronts.length)reject('shop');
  return s.fronts.reduce((n,f)=>n+f.bays.length,0);
}

function church(h:Cross|Hip){
  if(!point(h.focus)||dist(h.at,h.focus)>65||!point(h.datum)||dist(h.at,h.datum)>60||!point(h.tower)||!rgb(h.tile))
    reject('church');
  if(h.kind==='cross'){
    fit(h,-1,-15,60,16);
    if(!fields(h,14)||dist(h.tower,[46,-9])>1.6||typeof h.year!=='string'||!/^\d{4}$/.test(h.year)||!range(h.radius,2.6,3.8)||
      !tuple(h.lights,3)||!row(h.lights,30.3)||!ordered(h.openings,2,28.8,3.5,3)||
      !count(h.door,0,h.openings.length-1)||!ordered(h.buttresses,1,29,3)||
      h.buttresses.some(x=>h.openings.some(y=>Math.abs(x-y)<1.9))||
      !Array.isArray(h.roofs)||h.roofs.length!==5||
      !covers(h.roofs[0],15.12,0,0,30.82,11.95,19.71)||
      !covers(h.roofs[1],35.91,0,Math.PI/2,27.77,11.24,19.97)||
      !covers(h.roofs[2],50.27,.24,0,17.46,15.68,18.33)||
      !covers(h.roofs[3],52.04,-10.49,0,5.72,6.02,8.4)||
      !covers(h.roofs[4],45.7,10.99,0,7.43,6.05,14.4))reject('cross');
  }else if(h.kind==='hip'){
    fit(h,0,-15,43,14);
    if(!fields(h,13)||dist(h.tower,[38,0])>1.5||!range(h.radius,3.2,4.6)||
      !profile(h.helm,38.82,5.65,61.53,6)||!covers(h.roof,17.32,-.3,0,34.64,21.98,14.64)||
      !ordered(h.sides,16,32,3.4,2)||!ordered(h.west,-9,9,3)||
      !ordered(h.east,-9,9,3)||h.east.some(x=>Math.abs(x)<6))reject('hip');
  }else reject('church type');
}

function house(h:House){
  const used=new Set<number>();
  if(!fields(h,8)||!count(h.rows,2,6)||!rgb(h.colour)||!rgb(h.shutter)||!rgb(h.tile)||
    h.awning!==null&&!rgb(h.awning)||h.gable!==null&&(!label(h.gable)||h.rows!==3||h.awning!==null)||
    !list(h.fronts,2,(f,i)=>{
      if(!tuple(f,3)||!count(f[2],1,14))return false;
      const w=frontSpan(h.parcel.ring,f[0],f[1],used);
      return range(w/f[2],2,4.6)&&(i!==0||!h.gable||w>=10);
    },1))reject('house');
  return h.fronts.reduce((sum,f)=>sum+f[2]*h.rows,0);
}

function court(h:Square['courts'][number]){
  if(!rgb(h.tile))reject('tile');
  if(h.kind==='wings'){
    fit(h,-11,-18,14,14);
    if(!fields(h,6)||!list(h.fronts,5,f=>Array.isArray(f)&&f.length===6&&range(f[0],-12,15)&&range(f[1],-18,16)&&
      angle(f[2])&&range(f[3],8,32)&&count(f[4],2,13)&&range(f[3]/f[4],2,5)&&typeof f[5]==='boolean')||
      !ordered(h.wings,-11,11,10)||h.wings.some(z=>Math.abs(z)<8))reject('wings');
  }else if(h.kind==='stepped'){
    fit(h,-32,-15,35,38);
    if(!fields(h,9)||!point(h.focus)||dist(h.focus,h.at)>50||!point(h.datum)||dist(h.datum,h.at)>48||
      !list(h.roofs,4,r=>roof(r)&&range(r[0],-30,32)&&range(r[1],-12,34)&&range(r[5],19,19.2))||
      !ordered(h.turrets,-13,26,6)||h.turrets.length>2||!tuple(h.bays,2)||!h.bays.every(n=>count(n,3,7)))reject('stepped');
  }else if(h.kind==='cloister'){
    fit(h,-6,-6,36,9);
    if(!fields(h,6)||!range(h.height,5,10)||!tuple(h.ridge,4)||!range(h.ridge[0],9,16)||
      !range(h.ridge[1],8,14)||!range(h.ridge[2],2,6)||!range(h.ridge[3],0,h.ridge[0]/2))reject('cloister');
  }else reject('court type');
}

export function readPrecinct(value:unknown,frame:string,walk:string):Precinct {
  const p=value as Precinct;
  if(!fields(p,6)||p.schema!==1||p.frame!==frame||p.walk!==walk||!label(p.credit)||!p.credit.includes('ODbL')||
    !Array.isArray(p.terraces)||p.terraces.length>2||!Array.isArray(p.squares)||p.squares.length>2)reject('selection');
  let windows=0,bays=0,wall=0,vertices=0;
  const seen=new Set<string>();
  function parcel(s:{parcel:Parcel},focus:P,d:number){
    const a=s?.parcel;
    if(!fields(a,2)||!range(a.height,2,42)||!list(a.ring,128,q=>point(q)&&dist(q,focus)<=d,3))reject('parcel');
    const key=parcelKey(a.ring);
    if(seen.has(key))reject('duplicate parcel');
    seen.add(key);vertices+=a.ring.length;
  }
  for(const t of p.terraces){
    const b=t?.basilica;
    if(!fields(t,5)||!point(b?.focus)||!Array.isArray(t.shops)||t.shops.length>12)reject('terrace');
    parcel(b,b.focus,75);basilica(b);
    if(t.island!==null){
      const i=t.island;
      if(!fields(i,3))reject('island');
      parcel(i.hall,b.focus,150);parcel(i.chapel,b.focus,150);island(i);
    }
    if(!list(t.walls,8,line=>list(line,16,(q,j)=>{
      if(!point(q)||dist(q,b.focus)>90)return false;
      if(!j)return true;
      const d=dist(q,line[j-1]);wall+=d;
      return range(d,.5,24);
    },2)))reject('wall');
    const s=t.steps;
    if(s!==null&&(!fields(s,6)||!point(s.a)||!point(s.b)||dist(s.a,b.focus)>80||
      !count(s.count,3,36)||!range(dist(s.a,s.b)/s.count,.28,.62)||!range(s.half,1,2.4)||
      !rgb(s.tread)||!rgb(s.accent)))reject('steps');
    for(const h of t.shops){parcel(h,b.focus,165);bays+=shop(h);}
  }
  for(const s of p.squares){
    if(!fields(s,6)||!Array.isArray(s.churches)||!count(s.churches.length,1,3)||!Array.isArray(s.houses)||
      s.houses.length>48||!Array.isArray(s.courts)||s.courts.length>6)reject('square');
    for(const h of s.churches){
      if(!point(h?.focus)||!pose(h.at))reject('church');
      parcel(h,h.focus,90);church(h);
    }
    const origin=s.churches[0].focus;
    for(const h of s.houses){parcel(h,origin,300);windows+=house(h);}
    for(const h of s.courts){parcel(h,origin,180);court(h);}
    const local=(a:Pose)=>pose(a)&&s.churches.some(h=>dist(a,h.focus)<160);
    if(s.fountain!==null&&!local(s.fountain)||!list(s.benches,32,local)||!list(s.tables,16,local))reject('furniture');
  }
  if(seen.size>72||vertices>1400||wall>120||bays>96||windows>940)reject('budget');
  return p;
}
