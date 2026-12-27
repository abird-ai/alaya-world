import {count,fields,parcelKey,range,tuple} from '../design-checks.ts';

type P=[number,number];
type V=[number,number,number];
type Rect=[number,number,number,number];
type Solid=[x:number,z:number,width:number,depth:number,height:number];
type Line=[x:number,z:number,u:number,v:number,lo:number,hi:number];
type Parcel={height:number;ring:P[]};
export type Course=
  | ['box'|'wall',...Line,number]
  | ['rod',V,V,number,number]
  | ['drum',...Line,number,number?]
  | ['quad',V,V,V,V,number]
  | ['sign',...Line,string,'sky'|'deli'|'ceramics']
  | ['turn',number,number,number,[P,...V[]]]
  | ['arch',number,number,number,number,number,number,number|null,number,boolean]
  | ['glazing',number,number,number,number,number,number,number[],number]
  | ['ashlar',number,number,number,number,number,number,number,number]
  | ['inscription',number,number,number,number,number,number,number,string,string[]]
  | ['steps',number,number,number,number,number,number,number,number,number,number,Rect|null];

interface Bay {parts:(Course|{near:Course[];far:Course[]})[];solids:Solid[]}
export interface Drawing {bays:Record<string,Bay>;mounts:[string,...V,'mirror'?][]}
interface Building {parcel:Parcel;range:number;near:number;sheets:string[];lights:Rect[]}
export interface Screen {
  parcel:Parcel;plan:P[];range:number;center:P;height:number;rim:P;face:number;mullion:number;
  pierced:boolean;entry:number;glass:number[];signs:[number,number,number,number,number,number,string][];
}
export interface Plaza {
  focus:V;
  paving:{start:number;pitch:number;rows:number;left:[number,number,number,number,number];right:P;paint:number[];drains:V[]};
  fountain:{at:P;rim:P;jets:P;rings:P;rise:V}|null;
  chairs:Rect[];tables:[...V,boolean][];lamps:V[];
}
export interface Civic {
  schema:1;frame:string;walk:string;credit:string;
  origin:P;angle:number;focus:V;drawings:Record<string,Drawing>;
  buildings:Building[];screens:Screen[];square:Plaza|null;
}

function reject(why:string):never{throw Error('Invalid civic '+why);}
const list=<T>(a:T[],n:number,test:(v:T)=>boolean)=>Array.isArray(a)&&a.length<=n&&a.every(test);
const local=(x:number)=>range(x,-192,192);
const vector=(v:number[],n:number)=>tuple(v,n)&&v.every(local);
const pt=(v:P)=>vector(v,2);
const xyz=(v:V)=>vector(v,3);
const angle=(v:number)=>range(v,-Math.PI,Math.PI);
const paint=(c:number)=>count(c,0,0xffffff);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,72}$/.test(s);
const id=(s:string)=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(s);
const focus=(v:V)=>tuple(v,3)&&local(v[0])&&local(v[1])&&range(v[2],40,600);
function names(record:object,n:number){
  if(!record||typeof record!=='object'||Array.isArray(record))reject('library');
  const keys=Object.keys(record);
  if(!list(keys,n,id))reject('library');
  return keys;
}

// Worst-case work in faces, including closed soffits and close trim.
function faces(p:Course,scenery:boolean):number{
  if(!Array.isArray(p))reject('member');
  if(scenery&&!['box','wall','sign','quad','rod','drum'].includes(p[0]))reject('scenic member');
  const numbers=(n:number)=>vector(p.slice(1,n+1) as number[],n);
  switch(p[0]){
    case 'box':case 'wall':case 'sign':
      if(!numbers(6)||p[5]>=p[6])break;
      if(p[0]==='box'){
        if(p.length===8&&paint(p[7])&&p[3]>=.001&&p[4]>=.001)return 6;
      }else if(Math.hypot(p[3]-p[1],p[4]-p[2])>=.001){
        if(p[0]==='sign'?p.length===9&&label(p[7])&&['sky','deli','ceramics'].includes(p[8]):
          p.length===8&&paint(p[7]))return 1;
      }
      break;
    case 'drum':{
      const sides=p[8]??10;
      if(scenery&&(p.length===8||p.length===9&&count(p[8]!,4,32))&&numbers(6)&&p[3]<p[4]&&
        range(p[5],.001,12)&&range(p[6],0,12)&&paint(p[7])&&sides%2===0)return sides*1.5;
      break;
    }
    case 'rod':
      if(p.length===5&&xyz(p[1])&&xyz(p[2])&&range(p[3],.001,4)&&paint(p[4])&&
        Math.hypot(p[1][0]-p[2][0],p[1][1]-p[2][1],p[1][2]-p[2][2])>=.001)return 6;
      break;
    case 'quad':
      if(p.length===6&&xyz(p[1])&&xyz(p[2])&&xyz(p[3])&&xyz(p[4])&&paint(p[5]))return 1;
      break;
    case 'turn':{
      const profile=p[4];
      if(p.length!==5||!numbers(2)||!count(p[3],3,48)||!Array.isArray(profile)||
        !count(profile.length,2,32)||!pt(profile[0])||profile[0][1]<0)break;
      for(let i=1;i<profile.length;i++){
        const row=profile[i];
        if(!tuple(row,3)||!local(row[0])||row[0]<=profile[i-1][0]||
          !range(row[1],0,32)||!paint(row[2]!))reject('turned course');
      }
      return (profile.length-1)*p[3];
    }
    case 'arch':
      if(p.length===10&&numbers(5)&&p[4]>=.01&&p[5]>=.001&&paint(p[6])&&
        (p[7]===null||paint(p[7]))&&paint(p[8])&&typeof p[9]==='boolean')
        return (p[9]?20:10)*(p[7]===null?1:3);
      break;
    case 'ashlar':
      if(p.length===9&&numbers(5)&&p[1]>=.1&&range(p[3],.08,3)&&count(p[4],1,64)&&
        range(p[5],.15,6)&&paint(p[6])&&paint(p[7])&&paint(p[8]))
        return 1+p[4]*(2+Math.ceil(p[1]/p[5]));
      break;
    case 'glazing':
      if(p.length===9&&numbers(5)&&count(p[6],1,96)&&p[3]-p[1]>=.3*p[6]&&p[5]>=.45&&
        list(p[7],8,paint)&&p[7].length&&paint(p[8]))return 2*p[6];
      break;
    case 'inscription':
      if(p.length===10&&numbers(6)&&p[4]>0&&p[5]>0&&p[6]>0&&paint(p[7])&&label(p[8])&&
        list(p[9],64,s=>typeof s==='string'&&/^[0-8 ]{0,32}$/.test(s)&&!/(\d)\1/.test(s))&&p[9].length===p[8].length)
        return p[9].reduce((sum,path)=>sum+path.length+2,0);
      break;
    case 'steps':{
      const t=p[11];
      if(p.length===12&&numbers(8)&&range(p[3],.4,40)&&range(p[5],.16,.6)&&range(p[4],p[5],p[5]+.05)&&
        range(p[7],.04,.25)&&count(p[8],1,48)&&range(p[6]-(p[8]-1)*p[7],0,.3)&&
        paint(p[9])&&paint(p[10])&&(t===null||tuple(t,4)&&paint(t[0])&&paint(t[1])&&
        range(t[2],.4,4)&&range(t[3],0,t[2])))return p[8]*(t?7+Math.floor(p[3]/t[2]):6);
    }
  }
  return reject('member');
}

// A solid must fit a continuous run of boxes or treads, present at both
// distances. Allow the stone nosing and the bevel at the back of a plinth.
function supported([x,z,w,d,h]:Solid,parts:Bay['parts']){
  const spans:[number,number,number][]=[];
  for(const p of parts)if(Array.isArray(p)&&(p[0]==='box'||p[0]==='steps')&&
    Math.abs(p[1]-x)+w/2<=p[3]/2+.04){
    if(p[0]==='box'&&p[5]<=.1&&p[6]>0)spans.push([p[2]-p[4]/2,p[2]+p[4]/2,p[6]]);
    if(p[0]==='steps')spans.push([p[2]-p[4]/2,p[2]+(p[8]-1)*p[5]+p[4]/2,p[6]]);
  }
  let end=z-d/2,top=0;
  for(const [a,b,y] of spans.sort((a,b)=>a[0]-b[0])){
    if(a>end+.02||b<=end)continue;
    end=b;top=Math.max(top,y);
    if(end>=z+d/2-.1)return Math.abs(top-h)<=.15;
  }
  return false;
}

// Harbour sheets share the finite course language but cannot emit contacts.
export function drawingCost(d:Drawing,scenery=false){
  if(!fields(d,2)||!Array.isArray(d.mounts)||!count(d.mounts.length,1,256))reject('drawing');
  const costs=new Map<string,number>(),unused=new Set(names(d.bays,96));
  for(const key of unused){
    const b=d.bays[key];
    if(!fields(b,2)||!Array.isArray(b.parts)||!count(b.parts.length,1,256))reject('bay');
    let cost=0;
    for(const p of b.parts){
      if(Array.isArray(p))cost+=faces(p,scenery);
      else{
        if(!fields(p,2)||!Array.isArray(p.near)||!Array.isArray(p.far)||
          !count(p.near.length+p.far.length,1,384)||
          p.near.some(row=>row?.[0]==='steps')||p.far.some(row=>row?.[0]==='steps'))reject('trim');
        cost+=Math.max(p.near.reduce((n,v)=>n+faces(v,scenery),0),p.far.reduce((n,v)=>n+faces(v,scenery),0));
      }
    }
    if(!list(b.solids,scenery?0:8,v=>vector(v,5)&&v[2]>.01&&v[3]>.01&&v[4]>.01&&supported(v,b.parts)))reject('contact');
    // Display steps are never an entrance. A shortened or dropped
    // envelope must not let the visitor walk through the last treads.
    for(const p of b.parts)if(Array.isArray(p)&&p[0]==='steps'){
      const [,x,z,width,depth,going,top,,n]=p;
      if(!b.solids.some(([cx,cz,w,d,h])=>Math.abs(cx-x)+width/2<=w/2+.04&&
        cz-d/2<=z-depth/2+.04&&cz+d/2>=z+going*(n-1)+depth/2-.04&&h>=top-.15))reject('stair contact');
    }
    costs.set(key,cost);
  }
  let cost=0,contacts=0;
  for(const m of d.mounts){
    if(!Array.isArray(m)||m.length!==4&&!(scenery&&m.length===5&&m[4]==='mirror')||
      !costs.has(m[0])||!local(m[1])||!local(m[2])||!angle(m[3]))reject('mount');
    unused.delete(m[0]);cost+=costs.get(m[0])!;contacts+=d.bays[m[0]].solids.length;
  }
  if(unused.size||contacts>48)reject('mounts');
  return cost;
}

function plaza(s:Plaza){
  if(!fields(s,6)||!focus(s.focus)||!list(s.chairs,48,v=>vector(v,4)&&angle(v[2])&&count(v[3],2,3))||
    !list(s.tables,32,v=>Array.isArray(v)&&v.length===4&&local(v[0])&&local(v[1])&&angle(v[2])&&typeof v[3]==='boolean')||
    !list(s.lamps,32,v=>xyz(v)&&angle(v[2])))reject('plaza');
  const {paving:p,fountain:f}=s;
  if(!fields(p,7)||!local(p.start)||!range(p.pitch,.24,1.5)||!count(p.rows,1,320)||!vector(p.left,5)||
    !pt(p.right)||!list(p.paint,24,paint)||!p.paint.length||!list(p.drains,12,v=>xyz(v)&&v[2]>0))reject('paving');
  const [x,slope,split,u,after]=p.left;
  for(let i=0;i<p.rows;i++){
    const z=p.start+i*p.pitch,l=z<split?x+slope*z:u+after*(z-split),r=p.right[0]+p.right[1]*z;
    if(!local(l)||!local(r)||!local(z)||!range(r-l,1,136))reject('course width');
  }
  if(f!==null&&(!fields(f,5)||!pt(f.at)||!pt(f.rim)||!pt(f.jets)||!pt(f.rings)||!xyz(f.rise)||
    !f.rim.every((r,i)=>range(r,1,16)&&range(f.jets[i],.4,r-.25)&&count(f.rings[i],3,24))||
    !f.rise.every(v=>range(v,.1,4))))reject('fountain');
}

const distance=([x,z]:P,[a,b]:P)=>Math.hypot(x-a,z-b);
function onEdge([x,z]:P,ring:P[],margin:number){
  return ring.some(([a,b],i)=>{
    const [c,d]=ring[(i+1)%ring.length],u=c-a,v=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
    return Math.hypot(x-a-t*u,z-b-t*v)<=margin;
  });
}

// Compare edges, not just vertices: skipping a concave corner must not
// put a screen across the open approach. Preserve outward orientation.
function follows(a:P[],b:P[]){
  let area=0;
  for(let i=0;i<a.length;i++){
    const [x,z]=a[i],[u,v]=a[(i+1)%a.length];
    area+=x*v-z*u;
    const n=Math.ceil(Math.hypot(u-x,v-z)/.5);
    if(!n||n>128)reject('screen edge');
    for(let j=0;j<n;j++)if(!onEdge([x+(u-x)*j/n,z+(v-z)*j/n],b,.2))reject('screen outline');
  }
  return area;
}

function screen(s:Screen,ring:P[]){
  const {plan:p}=s;
  if(!fields(s,12)||!list(p,32,pt)||p.length<3||!pt(s.center)||!range(s.height,2.8,6)||
    !pt(s.rim)||!s.rim.every(v=>range(v,0,.4))||!paint(s.face)||!paint(s.mullion)||typeof s.pierced!=='boolean'||
    !p.every(v=>distance(v,s.center)<25)||follows(p,ring)*follows(ring,p)<=0)reject('screen');
  const w=p.map((v,i)=>distance(v,p[(i+1)%p.length]));
  const edge=(i:number)=>count(i,0,p.length-1);
  if(!w.every(v=>v>=.15)||!edge(s.entry)||w[s.entry]<1.6||
    !list(s.glass,p.length,edge)||new Set(s.glass).size!==s.glass.length||s.glass.includes(s.entry)||
    !list(s.signs,8,t=>Array.isArray(t)&&t.length===7&&edge(t[0])&&range(t[1],0,w[t[0]])&&
    range(t[2],t[1]+.1,w[t[0]])&&range(t[3],.12,.4)&&range(t[4],.1,1)&&range(t[5],0,t[4]-.05)&&label(t[6])))
    reject('frontage');
  return w.reduce((a,b)=>a+b,0);
}

// The survey still blocks the whole building. Close trim, paving and
// signs alone cannot stand in for its permanent ground-level shell.
function coversLot(plan:Civic,b:Building,ring:P[]){
  const limits=[Infinity,Infinity,-Infinity,-Infinity];
  for(const name of b.sheets){
    const sheet=plan.drawings[name];
    for(const [id,x,z,a] of sheet.mounts){
      const cos=Math.cos(a),sin=Math.sin(a);
      const cover=(u:number,v:number)=>{
        const px=x+cos*u-sin*v,pz=z+sin*u+cos*v;
        limits[0]=Math.min(limits[0],px);limits[1]=Math.min(limits[1],pz);
        limits[2]=Math.max(limits[2],px);limits[3]=Math.max(limits[3],pz);
      };
      for(const p of sheet.bays[id].parts){
        if(!Array.isArray(p)||(p[0]!=='wall'&&p[0]!=='box')||p[5]>.2||p[6]<1.2)continue;
        if(p[0]==='wall'){cover(p[1],p[2]);cover(p[3],p[4]);}
        else for(const side of [-1,1]){
          cover(p[1]+side*p[3]/2,p[2]+p[4]/2);
          cover(p[1]+side*p[3]/2,p[2]-p[4]/2);
        }
      }
    }
  }
  return ring.every(([x,z])=>x>=limits[0]-1&&z>=limits[1]-1&&x<=limits[2]+1&&z<=limits[3]+1);
}

export function readCivic(input:unknown,frame:string,walk:string){
  const c=input as Civic;
  if(!fields(c,11)||c.schema!==1||c.frame!==frame||c.walk!==walk||!label(c.credit)||
    !tuple(c.origin,2)||!c.origin.every(v=>range(v,-40000,40000))||!angle(c.angle)||!focus(c.focus)||
    !Array.isArray(c.buildings)||!count(c.buildings.length,1,8)||!Array.isArray(c.screens)||c.screens.length>8)
    reject('survey');
  const costs=new Map<string,number>(),unused=new Set(names(c.drawings,20)),lots=new Set<string>();
  for(const key of unused)costs.set(key,drawingCost(c.drawings[key]));
  const cos=Math.cos(c.angle),sin=Math.sin(c.angle);
  function survey({parcel,range:r}:Building|Screen){
    if(!range(r,80,550)||!fields(parcel,2)||!range(parcel.height,.1,160)||
      !list(parcel.ring,256,p=>tuple(p,2)&&distance(p,c.origin)<192)||parcel.ring.length<3)reject('parcel');
    const key=parcelKey(parcel.ring);
    if(lots.has(key))reject('duplicate parcel');
    lots.add(key);
    return parcel.ring.map(([u,v]):P=>{
      const x=u-c.origin[0],z=v-c.origin[1];
      return [x*cos+z*sin,z*cos-x*sin];
    });
  }
  let cost=0,perimeter=0;
  for(const b of c.buildings){
    if(!fields(b,5)||!range(b.range,80,550)||!range(b.near,1,b.range)||!list(b.sheets,20,id)||!b.sheets.length||
      !list(b.lights,16,v=>vector(v,4)&&range(v[2],.1,16)&&range(v[3],.1,14)))reject('building');
    const ring=survey(b);
    for(const key of b.sheets){
      if(!unused.delete(key)||(cost+=costs.get(key)!)>32000)reject('drawing budget');
      for(const [id,x,z,a] of c.drawings[key].mounts)for(const [u,v] of c.drawings[key].bays[id].solids){
        if(!onEdge([x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)],ring,20))reject('detached contact');
      }
    }
    if(!coversLot(c,b,ring))reject('building extent');
  }
  if(unused.size)reject('unused drawing');
  for(const s of c.screens)if(!fields(s,12)||(perimeter+=screen(s,survey(s)))>180)reject('screen budget');
  if(c.square!==null)plaza(c.square);
  return c;
}
