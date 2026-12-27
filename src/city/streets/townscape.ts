import {count,fields,range,tuple} from '../design-checks.ts';

interface Survey {schema:1;frame:string;credit:string}
export interface TramStop {ends:number[];post:number[];route:number;name:string;to:string;colour:number;dark:boolean}
export interface Tramway extends Survey {
  walk:string;license:string;source:string;
  tracks:number[][];spans:number[][];stops:TramStop[];
}
export interface RoofProfiles extends Survey {
  profiles:Record<string,0|[angle:number,rise:number,grade:number]>;
}
export interface Ridges extends Survey {bearing:number;step:number;bands:[number,number][][]}
const label=(t:string,n=160)=>typeof t==='string'&&t.length>0&&t.length<=n&&!/[\x00-\x1f\x7f]/.test(t);
const header=(s:Survey,frame:string,n:number)=>fields(s,n)&&s.schema===1&&s.frame===frame&&label(s.credit);

// First vertex, in local centimetres. No height, footprint or support change.
export function readRoofProfiles(value:unknown,frame:string){
  const p=value as RoofProfiles;
  if(!header(p,frame,4)||!p.profiles||typeof p.profiles!=='object'||Array.isArray(p.profiles)||
    Object.keys(p.profiles).length>4096)throw Error('Invalid roof survey');
  for(const [key,v] of Object.entries(p.profiles)){
    if(!/^-?\d{1,7},-?\d{1,7}$/.test(key)||v!==0&&(!tuple(v,3)||!count(v[0],0,179)||
      !count(v[1],1,240)||!count(Math.abs(v[2]),1,40)))throw Error('Invalid roof profile');
  }
  return p;
}

// Equiangular slope × 10000 and height in tens of metres, far to near.
export function readRidges(value:unknown,frame:string){
  const r=value as Ridges;
  if(!header(r,frame,6)||!range(r.bearing,0,360)||!range(r.step,.05,1)||
    !Array.isArray(r.bands)||!count(r.bands.length,1,3)||r.bands.some(b=>!Array.isArray(b)||
      !count(b.length,2,3601)||b.length!==r.bands[0].length||(b.length-1)*r.step>360||
      b.some(p=>!tuple(p,2)||!count(p[0],0,8000)||!count(p[1],0,900))))throw Error('Invalid ridge survey');
  return r;
}

const coordinates=(a:number[])=>Array.isArray(a)&&a.every(x=>count(x,-130000,130000));
function distance(x:number,z:number,a:number[],i:number){
  const u=a[i],w=a[i+1],dx=a[i+2]-u,dz=a[i+3]-w;
  const t=Math.max(0,Math.min(1,((x-u)*dx+(z-w)*dz)/(dx*dx+dz*dz)));
  return (x-u-t*dx)**2+(z-w-t*dz)**2;
}

// Metre gauge, static articulated cars only. Centimetres throughout.
// Stop solids must follow selected tracks; no service or public deck.
export function readTram(value:unknown,frame:string,walk:string){
  const l=value as Tramway;
  if(!header(l,frame,9)||l.walk!==walk||l.license!=='https://opendatacommons.org/licenses/odbl/1-0/'||
    !label(l.source)||!Array.isArray(l.tracks)||!count(l.tracks.length,1,500)||
    !Array.isArray(l.spans)||l.spans.length>800||!Array.isArray(l.stops)||l.stops.length>24)
    throw Error('Invalid tram survey');
  let length=0,segments=0;
  for(const a of l.tracks){
    if(!coordinates(a)||a.length<4||a.length>256||a.length%2)throw Error('Invalid tram track');
    for(let i=2;i<a.length;i+=2){
      const d=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);
      if(!range(d,20,40000)||(length+=d)>6000000||++segments>6000)throw Error('Invalid tram track');
    }
  }
  for(const a of l.spans){
    if(!coordinates(a)||!count(a.length,6,16)||!count(a[0],0,3))throw Error('Invalid tram span');
    const d=Math.hypot(a[1]-a[3],a[2]-a[4]);
    if(d>5000||a[5]<100||d-a[a.length-1]<100||a.some((r,i)=>i>5&&r<=a[i-1]))
      throw Error('Invalid tram wire');
  }
  const onTrack=(x:number,z:number)=>l.tracks.some(a=>{
    for(let i=0;i<a.length-2;i+=2)if(distance(x,z,a,i)<=35**2)return true;
    return false;
  });
  for(const s of l.stops){
    if(!fields(s,7)||!tuple(s.ends,4)||!coordinates(s.ends)||!tuple(s.post,2)||!coordinates(s.post)||
      !count(s.route,1,99)||!count(s.colour,0,0xffffff)||typeof s.dark!=='boolean'||
      !label(s.name,31)||!label(s.to,31))throw Error('Invalid tram stop');
    const [x,z,u,w]=s.ends,d=Math.hypot(u-x,w-z);
    if(Math.min(Math.abs(d-2140),Math.abs(d-2800))>10||distance(s.post[0],s.post[1],s.ends,0)>600**2)
      throw Error('Invalid tram placement');
    for(let i=0;i<=8;i++)if(!onTrack(x+(u-x)*i/8,z+(w-z)*i/8))throw Error('Tram off track');
  }
  return l;
}

// The ordered list owns the whole selection. An omitted quarter must have
// no drawing in the package and must never resurrect an older inventory.
const quarters=['precinct','oldTown','boulevard','civic','harbour'] as const;
type Quarter=typeof quarters[number];
type Base='river'|'fabric'|'tram'|'roofProfiles'|'ridges'|'gatherings'|'streetLife';
type Pair=[number,number];
type Tint=[red:number,green:number,blue:number];
export interface Townscape {
  schema:1;frame:string;walk:string;quarters:Quarter[];
  sett:[east:number,south:number,width:number,depth:number];eaves:[low:number,variation:number];
  water:{
    axis:Pair;ripple:[start:number,end:number,sheltered:number,open:number];blend:Pair;
    sheltered:Tint;open:Tint;shallows:Tint;
  };
}

export function readTownscape(value:unknown,frame:string,walk:string,art:Partial<Record<Quarter|Base,unknown>>){
  const t=value as Townscape;
  if(!fields(t,7)||t.schema!==1||t.frame!==frame||t.walk!==walk||
    !Array.isArray(t.quarters)||t.quarters.length>quarters.length||
    t.quarters.some(k=>!quarters.includes(k))||new Set(t.quarters).size!==t.quarters.length||
    quarters.some(k=>t.quarters.includes(k)!==(art[k]!==undefined)||art[k]===null)||
    !art.river||!art.fabric||!art.tram||!art.roofProfiles||!art.ridges||!art.gatherings||!art.streetLife)
    throw Error('Incomplete townscape composition');
  const axis=(d:number[])=>Math.abs(Math.hypot(d[0],d[1])-1)<.001;
  const tint=(c:Tint)=>tuple(c,3)&&c.every(x=>range(x,0,.35));
  const band=(d:number[])=>range(d[0],-20000,20000)&&range(d[1]-d[0],10,12000);
  const {sett:s,eaves:e,water:w}=t;
  if(!tuple(s,4)||!axis(s)||!range(s[2],.1,.6)||!range(s[3],.1,.6)||
    !tuple(e,2)||!range(e[0],.02,.5)||!range(e[1],0,.45)||e[0]+e[1]>.8||
    !fields(w,6)||!tuple(w.axis,2)||!axis(w.axis)||!tuple(w.ripple,4)||!band(w.ripple)||
    !range(w.ripple[2],.1,1)||!range(w.ripple[3],.1,1)||!tuple(w.blend,2)||!band(w.blend)||
    !tint(w.sheltered)||!tint(w.open)||!tint(w.shallows))throw Error('Invalid townscape finish');
  return t;
}
