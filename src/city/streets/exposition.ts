import {count,fields,frontSpan,parcelKey,range,tuple} from '../design-checks.ts';

type P=[number,number];
type Pose=[x:number,z:number,angle:number];
type V=[x:number,y:number,z:number];
type Box=[x:number,z:number,width:number,depth:number,lo:number,hi:number,paint:number];
type Band=[number,number]|[number,number,'classic'|'stone'|'glass',number,number];
interface Shell {base:number;bands:Band[];cap:number;roof:Box[]}
export interface Dome {
  radius:number;base:number;rise:number;rings:number;sides:number;every:number;paint:number[];
  seams:[edge:number,rib:number,colour:number];
}
// Local metres along the directed wall (+x) and out towards the street (+z).
// A row places the same bay at each x; one linear run may repeat its trim.
export type Member=
  | ['box',...Box]
  | ['rod',V,V,radius:number,paint:number]
  | ['quad',V,V,V,V,paint:number]
  | ['sign',x:number,z:number,u:number,v:number,lo:number,hi:number,text:string,style:'sky'|'stone'|'seafood']
  | ['pane',x:number,z:number,half:number,lo:number,hi:number,paint:number|number[],glow:boolean]
  | ['disc',x:number,z:number,y:number,radius:number,rim:number,paint:number,sides:number]
  | ['shaft',x:number,z:number,lo:number,hi:number,bottom:number,top:number,paint:number,glow:boolean]
  | ['arch',x:number,z:number,y:number,radius:number,rise:number,trim:number,paint:number,fill:number]
  | ['ionic',x:number,z:number,lo:number,hi:number,radius:number,body:number,base:number,shadow:number]
  | ['planter',x:number,z:number,width:number,lo:number,rim:number,stone:number]
  | ['apron',width:number,start:number,end:number,columns:number,rows:number,paint:number[]];
interface Run {count:number;step:V;parts:Member[]}
export interface Row {at:number[];near?:true;parts:(Member|Run)[]}
interface Flight {
  plinth:[z:number,width:number,depth:number,lo:number,hi:number,paint:number];
  treads:[z:number,width:number,depth:number,going:number,top:number,rise:number,count:number,thickness:number,paint:number];
  nosing:[offset:number,width:number,depth:number,thickness:number,paint:number]|null;
  contact:[z:number,width:number,depth:number,height:number];
}
interface Drawing {flight:Flight|null;front:Row[];returns:Row[]}
interface Front {edge:P;at:Pose;near:number|null;drawing:string}
interface Site {
  parcel:{height:number;ring:P[];way:number|null};focus:[x:number,z:number,radius:number];at:Pose;
  shell:Shell|null;dome:Dome|null;fronts:Front[];
}
export interface Exposition {
  schema:1;frame:string;walk:string;credit:string;sites:Site[];drawings:Record<string,Drawing>;
}

function reject(why:string):never{throw Error('Invalid exposition '+why);}
const list=<T>(a:T[],min:number,max:number)=>Array.isArray(a)&&count(a.length,min,max);
const rgb=(v:number)=>count(v,0,0xffffff);
const name=(s:string)=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(s);
const point=(p:number[])=>range(p[0],-40000,40000)&&range(p[1],-40000,40000);
const pose=(a:Pose)=>tuple(a,3)&&point(a)&&Math.abs(a[2])<=Math.PI;
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function local(ring:P[],[x,z,a]:Pose){
  const c=Math.cos(a),s=Math.sin(a);
  return ring.map(([u,v]):P=>[c*(u-x)+s*(v-z),c*(v-z)-s*(u-x)]);
}

// A replacement always wraps and caps the complete lot. An overlay leaves
// the original model intact; its drum and wall are checked against that model.
function building({parcel:{ring},shell:s,dome:d,at}:Site){
  if(d!==null){
    if(s!==null||!fields(d,8)||!range(d.radius,2,42)||!range(d.base,3,60)||!range(d.rise,1,36)||
      !count(d.rings,4,32)||!count(d.sides,12,96)||!count(d.every,1,8)||d.sides%d.every||
      !list(d.paint,1,12)||!d.paint.every(rgb)||!tuple(d.seams,3)||!range(d.seams[0],.01,.3)||
      !range(d.seams[1],.01,.3)||!rgb(d.seams[2])||ring.some(p=>distance(p,at)<d.radius))reject('dome');
    return d.rings*d.sides*(2+2/d.every);
  }
  if(s===null)return 0;
  if(!fields(s,4)||!range(s.base,-2,-.1)||!list(s.bands,1,18)||!rgb(s.cap)||!list(s.roof,0,16))reject('shell');
  let top=s.base;
  for(const b of s.bands){
    if(!Array.isArray(b)||!range(b[0],top+.01,60)||!rgb(b[1])||b.length!==2&&
      !(b.length===5&&['classic','stone','glass'].includes(b[2])&&count(b[3],1,16)&&range(b[4],1,10)))reject('band');
    top=b[0];
  }
  if(top<3)reject('wall');
  const plan=local(ring,at),xs=plan.map(p=>p[0]),zs=plan.map(p=>p[1]);
  for(const b of s.roof){
    if(!tuple(b,7))reject('roof');
    const [x,z,w,h,y,t,c]=b;
    if(w<1||h<1||x-w/2<Math.min(...xs)-1||x+w/2>Math.max(...xs)+1||
      z-h/2<Math.min(...zs)-1||z+h/2>Math.max(...zs)+1||!range(y,top-1,top)||!range(t,top+.01,72)||!rgb(c))reject('roof fit');
    top=t;
  }
  return ring.length*(s.bands.length+1)+6*s.roof.length;
}

// The landing and treads are scenery, never a walkable flight. Keep the
// continuous stop from the wall to the foot, allowing one low bevel at grade.
function flight(f:Flight,width:number){
  if(!fields(f,4)||!tuple(f.plinth,6)||!tuple(f.treads,9)||!tuple(f.contact,4))reject('stair');
  const [z,w,d,lo,hi,c]=f.plinth,[start,span,depth,going,top,rise,n,thick,tint]=f.treads;
  const [center,breadth,length,height]=f.contact,nose=f.nosing;
  const foot=start+going*(n-1)+depth/2,last=top-rise*(n-1);
  if(!range(z,.1,2)||Math.abs(w-width)>1.25||!range(d,.5,5)||!range(z-d/2,-1,0)||!range(lo,-1,0)||
    !range(hi,.4,8)||!rgb(c)||!range(start-depth/2,z+d/2-.1,z+d/2+4)||!range(span,w*.7,Math.min(w,width))||
    !range(going,.2,.5)||!range(depth,going,going+.06)||!range(top,hi-.15,hi+.05)||!range(rise,.09,.23)||
    !count(n,3,48)||!range(last,0,.22)||!range(thick,rise,.6)||!rgb(tint))reject('stair fit');
  if(nose!==null&&(!tuple(nose,5)||Math.abs(nose[0]-depth/2)>.04||Math.abs(nose[1]-span)>.04||
    !range(nose[2],.01,.08)||!range(nose[3],.01,rise)||!rgb(nose[4])))reject('nosing');
  const bevel=!nose&&last<=.15?going:0;
  if(!range(center-length/2,Math.max(-.4,z-d/2),.35)||!range(center+length/2,foot-.05-bevel,foot+.08)||
    !range(breadth,span-.02,span+.18)||Math.abs(height-hi)>.1||Math.abs(height-top)>.1)reject('stair contact');
  return 6+n*(nose?12:6);
}

type Fit=(x:number,z:number,lo:number,hi:number,rx?:number,rz?:number)=>boolean;
function faces(p:Member,fit:Fit,bays:number){
  if(!Array.isArray(p))reject('member');
  const numbers=(n:number)=>tuple(p.slice(1,n+1) as number[],n);
  const vertex=(v:V)=>tuple(v,3)&&fit(v[0],v[2],v[1],v[1]);
  switch(p[0]){
    case 'box':
      if(p.length===8&&numbers(6)&&p[3]>=.001&&p[4]>=.001&&p[6]>p[5]&&rgb(p[7])&&fit(p[1],p[2],p[5],p[6],p[3]/2,p[4]/2))return 6;
      break;
    case 'sign':
      if(p.length===9&&numbers(6)&&p[3]>p[1]&&p[6]>p[5]&&fit(p[1],p[2],p[5],p[6])&&fit(p[3],p[4],p[5],p[6])&&
        typeof p[7]==='string'&&/^[^\x00-\x1f\x7f]{1,56}$/.test(p[7])&&['sky','stone','seafood'].includes(p[8]))return 48;
      break;
    case 'rod':
      if(p.length===5&&vertex(p[1])&&vertex(p[2])&&Math.hypot(distance(p[1],p[2]),p[1][2]-p[2][2])>.001&&range(p[3],.001,.5)&&rgb(p[4]))return 2;
      break;
    case 'quad':
      if(p.length===6&&vertex(p[1])&&vertex(p[2])&&vertex(p[3])&&vertex(p[4])&&rgb(p[5]))return 1;
      break;
    case 'pane':
      if(p.length===8&&numbers(5)&&p[3]>.01&&p[5]>p[4]&&fit(p[1],p[2],p[4],p[5],p[3])&&typeof p[7]==='boolean'&&
        (Array.isArray(p[6])?p[6].length===bays&&p[6].every(rgb):rgb(p[6])))return 1;
      break;
    case 'disc':
      if(p.length===8&&numbers(5)&&range(p[4],.01,4)&&range(p[5],.001,p[4])&&rgb(p[6])&&count(p[7],6,32)&&
        fit(p[1],p[2],p[3]-p[4],p[3]+p[4],p[4]))return p[7];
      break;
    case 'shaft':{
      if(p.length!==9||!numbers(6)||p[4]<=p[3]||!range(p[5],.01,2)||!range(p[6],0,2)||!rgb(p[7])||typeof p[8]!=='boolean')break;
      const r=Math.max(p[5],p[6]);
      if(fit(p[1],p[2],p[3],p[4],r,r))return 10;
      break;
    }
    case 'arch':
      if(p.length===9&&numbers(6)&&range(p[4],.15,6)&&range(p[5],.1,8)&&range(p[6],.01,.8)&&rgb(p[7])&&rgb(p[8])&&
        fit(p[1],p[2],p[3],p[3]+p[5]+p[6],p[4]+p[6]))return 28;
      break;
    case 'ionic':
      if(p.length===9&&numbers(5)&&range(p[5],.1,1.5)&&p[4]-p[3]>2*p[5]&&rgb(p[6])&&rgb(p[7])&&rgb(p[8])&&
        fit(p[1],p[2],p[3],p[4],1.4*p[5],1.4*p[5]))return 168;
      break;
    case 'planter':
      if(p.length===7&&numbers(4)&&range(p[3],.3,4)&&rgb(p[5])&&rgb(p[6])&&fit(p[1],p[2],p[4],p[4]+1.4,p[3]/2+.2,.55))
        return 18+13*Math.floor(p[3]*5);
  }
  return reject('member '+p[0]);
}

function drawing(d:Drawing,width:number,plan:P[]){
  if(!fields(d,3)||!list(d.front,1,32)||!list(d.returns,0,32))reject('drawing');
  const f=d.flight;
  let cost=f===null?0:flight(f,width),paved=false;
  const end=f?f.contact[0]+f.contact[2]/2:0;
  const left=Math.min(...plan.map(p=>p[0]))-4,right=Math.max(...plan.map(p=>p[0]))+4;
  // A projecting landing must stay under a permanent lintel, not near trim.
  let covered=!f||f.treads[0]-f.treads[2]/2<=f.plinth[0]+f.plinth[2]/2+.05;
  for(const row of [...d.front,...d.returns]){
    if(!fields(row,row?.near===true?3:2)||!list(row.at,1,48)||!row.at.every((x,i)=>range(x,-150,150)&&(!i||x>row.at[i-1]))||
      !list(row.parts,1,64))reject('row');
    for(const item of row.parts){
      const run=Array.isArray(item)?null:item;
      if(!Array.isArray(item)&&(!fields(item,3)||!count(item.count,2,96)||!tuple(item.step,3)||
        !range(Math.hypot(...item.step),.01,12)||!list(item.parts,1,16)))reject('run');
      const n=run?.count??1,[dx,dy,dz]=run?.step??[0,0,0];
      // Linear repetitions reach their extrema at the ends; no expansion at admission.
      const fit:Fit=(x,z,lo,hi,rx=0,rz=0)=>{
        const a=x+row.at[0]-rx+Math.min(0,dx*(n-1)),b=x+row.at.at(-1)!+rx+Math.max(0,dx*(n-1));
        const rear=z-rz+Math.min(0,dz*(n-1)),face=z+rz+Math.max(0,dz*(n-1));
        const base=lo+Math.min(0,dy*(n-1));
        if(base< -1||hi+Math.max(0,dy*(n-1))>64)return false;
        if(f&&face<0&&base>=2)return rear>=-25&&a>=left&&b<=right;
        return rear>=(base>=2?-2:-1)&&face<=(f?end+.5:1)&&Math.max(-a,b)<=width/2+2;
      };
      for(const p of Array.isArray(item)?[item]:item.parts){
        if(!Array.isArray(p))reject('member');
        if(p[0]==='apron'){
          if(!f||paved||n!==1||row.at.length!==1||row.at[0]!==0||p.length!==7||!range(p[1],1,width+1)||
            !range(p[2],end-.5,end+.5)||!range(p[3],p[2]+1,p[2]+24)||!count(p[4],1,64)||!count(p[5],1,48)||
            p[1]/p[4]<.25||(p[3]-p[2])/p[5]<.25||!list(p[6],1,12)||!p[6].every(rgb))reject('apron');
          cost+=p[4]*p[5];paved=true;
        }else{
          cost+=n*row.at.length*faces(p,fit,row.at.length);
          if(f&&!row.near&&p[0]==='box'&&row.at.includes(-p[1])&&p[3]>=f.treads[1]&&p[5]>=f.plinth[4]&&
            p[2]-p[4]/2<=f.plinth[0]+f.plinth[2]/2&&p[2]+p[4]/2>=f.treads[0]-f.treads[2]/2)covered=true;
        }
      }
    }
  }
  if(!covered)reject('landing');
  return cost;
}

export function readExposition(input:unknown,frame:string,walk:string):Exposition{
  const e=input as Exposition;
  if(!fields(e,6)||e.schema!==1||e.frame!==frame||e.walk!==walk||e.credit!=='© OpenStreetMap contributors · ODbL 1.0'||
    !list(e.sites,1,8)||!e.drawings||typeof e.drawings!=='object'||Array.isArray(e.drawings))reject('survey');
  const unused=new Set(Object.keys(e.drawings)),seen=new Set<string>();
  if(unused.size>16||![...unused].every(name))reject('library');
  let cost=0;
  for(const s of e.sites){
    if(!fields(s,6)||!pose(s.at)||!tuple(s.focus,3)||!point(s.focus)||!range(s.focus[2],128,720)||
      distance(s.focus,s.at)>4||!list(s.fronts,1,6))reject('site');
    const p=s.parcel;
    if(!fields(p,3)||!range(p.height,1,96)||p.way!==null&&!count(p.way,1,0xffffffff)||!list(p.ring,3,256)||
      !p.ring.every(v=>tuple(v,2)&&point(v)&&distance(v,s.focus)<=Math.min(256,s.focus[2]-64))||
      p.ring.some((v,i)=>distance(v,p.ring[(i+1)%p.ring.length])<.009))reject('parcel');
    const key=parcelKey(p.ring);
    if(seen.has(key))reject('duplicate parcel');
    seen.add(key);cost+=building(s);
    const used=new Set<number>();
    for(const f of s.fronts){
      if(!fields(f,4)||!tuple(f.edge,2)||!pose(f.at)||f.near!==null&&!range(f.near,20,s.focus[2])||
        !name(f.drawing)||!Object.hasOwn(e.drawings,f.drawing))reject('front');
      const [i,j]=f.edge,w=frontSpan(p.ring,i,j,used),plan=local(p.ring,f.at),d=e.drawings[f.drawing];
      if(!range(w,4,72)||plan[j][0]<=plan[i][0]||Math.abs(plan[j][0]+plan[i][0])>(d?.flight?1:4))reject('front fit');
      const depth=d?.flight ? .25 : .5;
      for(let k=i;k<=(j||plan.length);k++)if(Math.abs(plan[k%plan.length][1])>depth)reject('front depth');
      unused.delete(f.drawing);
      if((cost+=drawing(d,w,plan))>32000)reject('drawing budget');
    }
    if(!s.dome&&!s.fronts.some(f=>distance(f.at,s.at)<.01))reject('grade anchor');
  }
  if(unused.size)reject('unused drawing');
  return e;
}
