import {count,fields,frontSpan,range,tuple} from '../design-checks.ts';
import {drawingCost,type Drawing} from './civic.ts';

type Point=[number,number];
type Triple=[number,number,number];
type Quad=[number,number,number,number];
interface Light {at:Point;heads:1|2;spill:Point|null;planter?:Point}
interface Elevation {
  base:Drawing;gable:[half:number,peak:number];bond:[rows:number,pitch:number];
  sash:Drawing;groups:[offset:number,lights:number][];exit:number;
  upper:[offset:number,projection:number,lights:number][];dormer:[offset:number,setback:number,lights:number];
  crest:Drawing;door:{orders:[radius:number,projection:number,colour:number][];mullions:Point;rails:number[];label:string;exit:string};
}
interface Hall {
  parcel:{height:number;ring:Point[]};front:Point;at:Triple;size:[half:number,depth:number,eave:number];
  paint:[brick:number,trim:number,clay:number,tile:number];
  roof:{eaves:Point;ridge:Triple;stack:Triple;ends:[bottom:number,top:number,lights:number][]};
  face:Elevation;clearance:number;lamp:Quad;posts:Point[];lights:Light[];
}
interface Monument {
  plinth:{width:number;steps:number;taper:number;rise:number;paint:Point;stop:number};
  pedestal:[width:number,bottom:number,top:number,colour:number][];
  plaque:Quad;shaft:[foot:number,neck:number,top:number,colour:number];cap:Triple;
  figure:[Triple,Triple,number,number][];
}
interface Square {
  at:Triple;clearance:Triple;paving:{rows:number;from:Quad;to:Quad;paint:number};
  lights:Light[];monument:Monument;
}
export interface Depot {schema:1;frame:string;walk:string;credit:string;hall:Hall;square:Square}

function reject(reason:string):never{throw Error('Invalid depot '+reason);}
const list=<T>(v:T[],max:number,test:(x:T,i:number)=>boolean,min=0)=>
  Array.isArray(v)&&count(v.length,min,max)&&v.every(test);
const rgb=(c:number)=>count(c,0,0xffffff);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,48}$/.test(s);
const pose=(p:Triple)=>tuple(p,3)&&Math.abs(p[0])<=20000&&Math.abs(p[1])<=20000&&Math.abs(p[2])<=Math.PI;
function local([x,z,a]:Triple,[u,v]:number[]){
  return [(u-x)*Math.cos(a)+(v-z)*Math.sin(a),(v-z)*Math.cos(a)-(u-x)*Math.sin(a)];
}

// The flush street face spans a directed wall. Allow a projecting bay at the rear,
// not a detached façade or a roof sitting on the platform.
function survey(h:Hall){
  if(!fields(h,11)||!fields(h.parcel,2)||!range(h.parcel.height,10,16)||
    !list(h.parcel.ring,64,p=>tuple(p,2)&&p.every(n=>Math.abs(n)<=20000),4)||
    !tuple(h.front,2)||!pose(h.at)||!tuple(h.size,3)||!tuple(h.paint,4)||!h.paint.every(rgb))reject('survey');
  const {ring}=h.parcel,[i,j]=h.front,[half,depth,eave]=h.size;
  if(!range(half,23,38)||!range(depth,12,20)||!range(eave,13,13.4)||Math.abs(h.parcel.height-eave)>1.25||
    !range(frontSpan(ring,i,j,new Set()),2*half-.3,2*half+.3))reject('front');
  const lot=ring.map(p=>local(h.at,p));
  if(Math.abs(lot[i][0]+half)>.15||Math.abs(lot[j][0]-half)>.15||
    lot.slice(i,(j||lot.length-1)+1).some(p=>Math.abs(p[1])>.08)||Math.abs(lot[j][1])>.08||
    lot.some(([x,z])=>Math.abs(x)>half+.3||!range(z,-depth-3.5,.15))||
    ![-half,half].every(end=>lot.some(([x,z])=>Math.hypot(x-end,z+depth)<.35)))reject('fit');
  const r=h.roof;
  if(!fields(r,4)||!tuple(r.eaves,2)||!tuple(r.ridge,3)||!tuple(r.stack,3)||
    !range(r.eaves[0]-half,0,1)||!range(r.eaves[1]-depth/2,.1,1)||Math.abs(r.ridge[1]+depth/2)>.1||
    !range(r.ridge[0],half*.4,half*.75)||!range(r.ridge[2],19,24)||!range(r.stack[0],2,r.ridge[0]-1)||
    !range(r.stack[1],eave,r.ridge[2]-1)||!range(r.stack[2],r.ridge[2]+.3,r.ridge[2]+4)||
    !list(r.ends,4,(p,i)=>tuple(p,3)&&range(p[0],i?r.ends[i-1][1]+.3:.5,eave-1)&&range(p[1],p[0]+.6,eave-.4)&&
      count(p[2],1,8)&&(p[2]-1)*2.44+2<=depth))reject('roof');
}

// Reuse Civic's ordered near/far bays, but only as shallow relief. No
// contact, replacement wall, steps or change of plane in a decorative sheet.
function relief(d:Drawing,half:number,low:number,high:number){
  const cost=drawingCost(d,true);
  if(cost>512)reject('relief budget');
  for(const [id,x,z,a,mirror] of d.mounts){
    if(a||mirror)reject('mount');
    const fits=(u:number,v:number)=>Math.abs(x+u)<=half&&range(z+v,-.3,.7);
    for(const row of d.bays[id].parts)for(const p of Array.isArray(row)?[row]:[...row.near,...row.far]){
      if(p[0]==='quad'){
        if(![p[1],p[2],p[3],p[4]].every(([u,y,v])=>fits(u,v)&&range(y,low,high)))reject('panel');
      }else if(p[0]==='box'||p[0]==='wall'||p[0]==='sign'){
        const [,u,v,w,t,y,h]=p;
        if(y<low||h>high||!(p[0]==='box'?fits(u-w/2,v-t/2)&&fits(u+w/2,v+t/2):fits(u,v)&&fits(w,t)))reject('course');
      }else reject('relief');
    }
  }
  return cost;
}

function elevation({face:f,size:[half,,eave],roof}:Hall){
  if(!fields(f,10)||!tuple(f.gable,2)||!range(f.gable[0],10,half-6)||Math.abs(f.gable[1]-roof.ridge[2])>.3||
    !tuple(f.bond,2)||!count(f.bond[0],1,32)||!range(f.bond[1],.32,.65)||
    eave+.4+(f.bond[0]-1)*f.bond[1]>f.gable[1]||!range(f.exit,6,half-2))reject('gable');
  let last=2.7,lights=0;
  if(!list(f.groups,6,g=>{
    if(!tuple(g,2)||!count(g[1],1,8))return false;
    const a=g[0]-.77*g[1],b=g[0]+.77*g[1];
    if(a<last||b>half-.25||a<f.exit+1.32&&b>f.exit-1.32)return false;
    last=b;lights+=g[1];return true;
  },1))reject('waiting room');
  last=0;
  if(!list(f.upper,8,g=>{
    if(!tuple(g,3)||!range(g[1],.01,.35)||!count(g[2],1,6))return false;
    const w=Math.max(g[0]<f.gable[0]?2.565:0,.79*g[2]);
    if(g[0]-w<last||g[0]+w>half)return false;
    last=g[0]+w;return true;
  },1)||!tuple(f.dormer,3)||!range(f.dormer[0],5,half-5)||!range(f.dormer[1],-2.5,-.8)||
    !count(f.dormer[2],1,5))reject('upper lights');
  const d=f.door;
  if(!fields(d,5)||!label(d.label)||!label(d.exit)||!tuple(d.mullions,2)||!count(d.mullions[0],1,18)||
    !range(d.mullions[1],.18,.65)||(d.mullions[0]-1)*d.mullions[1]>4||
    !list(d.rails,12,(y,i)=>range(y,i?d.rails[i-1]+.07:3.5,5.96))||
    !list(d.orders,5,(o,i)=>tuple(o,3)&&range(o[0],i?d.orders[i-1][0]+.09:2,2.5)&&range(o[1],.27,.5)&&rgb(o[2]),1))
    reject('fanlight');
  return 2*(relief(f.base,half+.4,-1,eave+.1)+relief(f.crest,f.gable[0]+.1,8,f.gable[1])+2*lights*relief(f.sash,.77,1.4,6.4))+
    4*lights*54+f.bond[0]*Math.ceil(f.gable[0]/.51)*2+32*d.orders.length;
}

function monument(m:Monument){
  if(!fields(m,6)||!fields(m.plinth,6))reject('monument');
  const {width,steps,taper,rise,paint,stop}=m.plinth;
  if(!range(width,4,9)||!count(steps,1,8)||!range(taper,.15,.9)||!range(rise,.1,.3)||
    !tuple(paint,2)||!paint.every(rgb))reject('plinth');
  let top=steps*rise,w=width-(steps-1)*taper;
  if(!list(m.pedestal,12,p=>{
    if(!tuple(p,4)||!range(p[0],1,Math.min(width,w+.45))||!range(p[1],top-.12,top)||
      !range(p[2],top+.05,9)||!rgb(p[3]))return false;
    w=p[0];top=p[2];return true;
  },1)||!range(stop,Math.max(steps*rise,top-.75),top))reject('pedestal');
  const [base,lo,hi]=m.pedestal[0],p=m.plaque,s=m.shaft,c=m.cap;
  if(!tuple(p,4)||!range(p[0],.2,base)||!range(p[1],lo,hi)||!range(p[2],p[1]+.15,hi)||!rgb(p[3])||
    !tuple(s,4)||!range(s[0],.3,w/2)||!range(s[1],.2,s[0])||!range(s[2],top+1,24)||!rgb(s[3])||
    !tuple(c,3)||!range(c[0],s[1]*2,s[1]*2+.7)||!range(c[1],s[2]+.1,s[2]+1)||!rgb(c[2]))reject('shaft');
  const point=(v:Triple)=>tuple(v,3)&&Math.hypot(v[0],v[2])<=c[0]&&range(v[1],c[1]-.1,c[1]+6);
  if(!list(m.figure,32,r=>Array.isArray(r)&&r.length===4&&point(r[0])&&point(r[1])&&r[1][1]>r[0][1]&&
    range(r[2],.01,c[0]/2)&&rgb(r[3])))reject('figure');
}

function lights(lamps:Light[],posts:Point[],fits:(p:Point)=>boolean){
  const used:Point[]=[];
  function place(p:Point){
    if(!tuple(p,2)||!fits(p)||used.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.9))reject('lamp placement');
    used.push(p);return true;
  }
  if(!list(posts,16,place)||!list(lamps,12,l=>fields(l,l&&Object.hasOwn(l,'planter')?4:3)&&place(l.at)&&count(l.heads,1,2)&&
    (l.spill===null||tuple(l.spill,2)&&range(l.spill[0],3,4.4)&&range(l.spill[1],1,12))&&
    (!Object.hasOwn(l,'planter')||place(l.planter!))))reject('light');
  return used.length-posts.length;
}

export function readDepot(input:unknown,frame:string,walk:string):Depot{
  const d=input as Depot;
  if(!fields(d,6)||d.schema!==1||d.frame!==frame||d.walk!==walk||d.credit!=='© OpenStreetMap contributors · ODbL 1.0')
    reject('selection');
  const {hall:h,square:q}=d;
  survey(h);
  const cost=elevation(h),half=h.size[0];
  const apron=([x,z]:Point)=>range(x,-half,half)&&range(z,1.6,7);
  if(!range(h.clearance,half,half+5)||!tuple(h.lamp,4)||Math.abs(h.lamp[0])>2||!range(h.lamp[1],0,2)||
    !range(h.lamp[2],2,6)||!range(h.lamp[3],1,12))reject('apron');
  if(!fields(q,5)||!pose(q.at)||!tuple(q.clearance,3)||Math.hypot(...local(h.at,q.at))>85||
    local(h.at,q.at)[1]<25||Math.hypot(q.clearance[0],q.clearance[1])>36||!range(q.clearance[2],2,32))reject('square');
  // Keep the entire fan and its furniture on the street side of the hall.
  const p=q.paving,angle=q.at[2]-h.at[2],offset=local(h.at,q.at)[1];
  const outside=(x:number,z:number)=>offset+Math.sin(angle)*x+Math.cos(angle)*z>8;
  if(!fields(p,4)||!rgb(p.paint)||!count(p.rows,1,32)||![p.from,p.to].every(a=>{
    if(!tuple(a,4)||Math.abs(a[0])>40||!range(a[2]-a[1],.02,.4)||!range(a[3],.42,5))return false;
    const extent=a[3]*(p.rows-1)/2;
    return a[1]-extent>=-40&&a[2]+extent<=40&&outside(a[0],a[1]-extent)&&outside(a[0],a[2]+extent);
  })||p.to[0]-p.from[0]<1)reject('paving');
  monument(q.monument);
  const mounts=lights(h.lights,h.posts,apron)+lights(q.lights,[],([x,z])=>Math.hypot(x,z)<=42&&outside(x,z)&&
    Math.max(Math.abs(x),Math.abs(z))>q.monument.plinth.width/2+.5);
  if(mounts>24||cost+mounts*100>6400)reject('work budget');
  return d;
}
