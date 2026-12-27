import {count,fields,range,tuple} from '../design-checks.ts';

type Pair=[number,number];
type Axis=[number,number,number,number];
type Pose=[number,number,number];
export type Crossing={axis:Axis;half:number}&(
  | {kind:'vault';north:number;bays:number;pitch:number;opening:number;rise:number;signals:number[]}
  | {kind:'haunch';piers:number[];navigation:number}
  | {kind:'gallery';bays:number}
  | {kind:'lattice';piers:number[];locks:number[]}
  | {kind:'splay';road:number;bays:number;edges:[Pair[],Pair[]]}
);
export type Market={
  kind:'market';center:Pair;ring:Pair[];rails:number[];canopy:Pose|null;
  dry:[...Axis,number][];shores:number[];detours:number[];
  joints:[first:number,pitch:number,count:number,start:number,end:number,skew:number][];
};
export type Bridge<K extends Crossing['kind']>=Extract<Crossing,{kind:K}>;
type Way={way:number;kind:string;half:number;grade:number;flags:number;foot:{x:number;z:number;count:number};steps:number[]};
export interface River {
  schema:1;frame:string;walk:string;credit:string;level:number;
  crossings:(Crossing|Market)[];
  bank:['rail'|'stone'|'spindles',...Axis][];
  steps:{center:Pair;runs:Axis[]};paths:{half:number;line:Pair[]}[];
  floats:[...Axis,ramp:number,side:-1|0|1][];canvas:number[];
  launch:Pose|null;landings:Axis[];survey:Way[];
}

const coord=(v:number)=>range(v,-40000,40000);
const point=(p:Pair)=>tuple(p,2)&&p.every(coord);
const pose=(p:Pose)=>tuple(p,3)&&coord(p[0])&&coord(p[1])&&Math.abs(p[2])<=Math.PI;
const axis=(p:Axis,min:number,max:number)=>tuple(p,4)&&p.every(coord)&&range(Math.hypot(p[2]-p[0],p[3]-p[1]),min,max);
const list=<T>(a:T[],min:number,max:number,test:(v:T)=>boolean)=>Array.isArray(a)&&count(a.length,min,max)&&a.every(test);
const colors=(a:number[])=>list(a,1,12,c=>count(c,0,0xffffff));
const indices=(a:number[],n:number)=>list(a,0,n,v=>count(v,0,n-1))&&new Set(a).size===a.length;
const ordered=(a:number[],from:number,to:number,gap:number)=>list(a,1,10,x=>range(x,from+gap,to-gap))&&
  a.every((x,i)=>!i||x>=a[i-1]+gap);

// The drawn parapets bound the dry floor. A wider hall or a different
// bridge section requires a matching provider, never a wider invisible strip.
function crossing(b:Crossing){
  if(!b||!axis(b.axis,20,160)||!range(b.half,.8,16))return false;
  const [x,z,u,v]=b.axis,l=Math.hypot(u-x,v-z);
  switch(b.kind){
    case 'vault':return fields(b,9)&&range(b.north,Math.min(z,v)-410,Math.min(z,v)-320)&&b.half<=4.58&&count(b.bays,2,8)&&range(b.pitch,11,22)&&
      Math.abs(b.bays*b.pitch-l)<3&&range(b.opening,b.pitch-2.5,b.pitch-2.3)&&range(b.rise,.8,3)&&indices(b.signals,b.bays);
    case 'haunch':return fields(b,5)&&b.half<=15&&ordered(b.piers,-l/2,l/2,8)&&count(b.navigation,0,b.piers.length);
    case 'gallery':return fields(b,4)&&b.half<=10.8&&count(b.bays,2,10)&&range(l/b.bays,8,24);
    case 'lattice':return fields(b,5)&&b.half<=1.65&&ordered(b.piers,0,l,4)&&colors(b.locks);
    case 'splay':return fields(b,6)&&count(b.bays,2,6)&&l/b.bays>=10&&range(b.road,3,b.half-.5)&&Array.isArray(b.edges)&&b.edges.length===2&&
      b.edges.every((line,i)=>list(line,2,24,p=>point(p)&&range(p[0],-10,l+10)&&
        range(p[1]*(i?1:-1),b.half+.1,32))&&line[0][0]<=6&&line[line.length-1][0]>=l-6&&line.every(([a],j)=>!j||a>line[j-1][0]+.1));
    default:return false;
  }
}

// Check the full perimeter of each market strip, including the joins
// to the two irregular quays. Allow the metre-wide lip at the shore.
function market(m:Market){
  if(!fields(m,9)||!list(m.detours,0,8,id=>count(id,1,0xffffffff))||new Set(m.detours).size!==m.detours.length||
    !Array.isArray(m.joints)||m.joints.length!==2||!m.joints.every(a=>tuple(a,6)&&range(a[0],-45,45)&&
      range(a[1],.5,5)&&count(a[2],0,60)&&a[0]+a[1]*(a[2]-1)<=45&&range(a[3],-45,45)&&
      range(a[4],a[3]+.5,45)&&range(a[5],-10,10))||
    !point(m.center)||!list(m.ring,4,32,point)||!indices(m.rails,m.ring.length)||
    !tuple(m.shores,4)||!indices(m.shores,m.ring.length)||m.canopy!==null&&
    (!pose(m.canopy)||Math.hypot(m.canopy[0],m.canopy[1])>48))return false;
  const {ring}=m;
  if(!ring.every(([x,z],i)=>Math.hypot(x-m.center[0],z-m.center[1])<45&&axis([x,z,...ring[(i+1)%ring.length]],1,80)))return false;
  function onDeck(x:number,z:number){
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [a,b]=ring[j],[u,w]=ring[i],dx=u-a,dz=w-b;
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
      if((x-a-dx*t)**2+(z-b-dz*t)**2<=1.05**2)return true;
      if((b>z)!==(w>z)&&x<a+(z-b)*dx/dz)inside=!inside;
    }
    return inside;
  }
  if(!onDeck(...m.center)||m.canopy&&!onDeck(m.center[0]+m.canopy[0],m.center[1]+m.canopy[1]))return false;
  return list(m.dry,1,12,s=>{
    if(!tuple(s,5)||!axis([s[0],s[1],s[2],s[3]],1,80)||!range(s[4],.5,12))return false;
    const [x,z,u,w,h]=s,l=Math.hypot(u-x,w-z),dx=(u-x)/l,dz=(w-z)/l;
    const fits=(a:number,b:number)=>onDeck(x+dx*a-dz*b,z+dz*a+dx*b);
    for(let j=0,n=Math.ceil(l*2);j<=n;j++)if(!fits(l*j/n,h)||!fits(l*j/n,-h))return false;
    for(let j=0,n=Math.ceil(h*4);j<=n;j++)if(!fits(0,h*(2*j/n-1))||!fits(l,h*(2*j/n-1)))return false;
    return true;
  });
}

// Each side needs a longitudinal public walkway. The axis must meet
// surveyed nodes at both ends, not just two unconnected shore paths.
function follows({axis:[x,z,u,w],half}:Crossing,ways:Map<Way,Pair[]>,matched:Set<Way>){
  const l=Math.hypot(u-x,w-z),dx=(u-x)/l,dz=(w-z)/l;
  let start=false,end=false,left=false,right=false;
  for(const [way,line] of ways){
    let a=Infinity,b=-Infinity,lo=Infinity,hi=-Infinity;
    for(const [i,j] of line){
      if(Math.hypot(i-x,j-z)<2)start=true;
      if(Math.hypot(i-u,j-w)<2)end=true;
      const t=(i-x)*dx+(j-z)*dz,s=(j-z)*dx-(i-x)*dz;
      a=Math.min(a,t);b=Math.max(b,t);lo=Math.min(lo,s);hi=Math.max(hi,s);
    }
    if(a< -6||b>l+6||lo< -half-3||hi>half+3)continue;
    if(matched.has(way))return false;
    matched.add(way);
    if(way.kind!=='footway'||way.flags&12||a>6||b<l-6||hi-lo>6)continue;
    const offset=(lo+hi)/2;
    if(Math.abs(offset+half)<=3)left=true;
    if(Math.abs(offset-half)<=3)right=true;
  }
  return start&&end&&left&&right;
}

export function readRiver(input:unknown,frame:string,walk:string){
  const r=input as River;
  function reject():never{throw Error('Invalid river crossing survey');}
  if(!fields(r,14)||r.schema!==1||r.frame!==frame||r.walk!==walk||typeof r.credit!=='string'||
     !r.credit.includes('ODbL')||r.credit.length>128||!range(r.level,2,5)||!Number.isInteger(r.level*10)||
     !list(r.crossings,1,12,b=>b?.kind==='market'?market(b):crossing(b))||!list(r.bank,0,256,b=>Array.isArray(b)&&b.length===5&&
       ['rail','spindles','stone'].includes(b[0])&&axis([b[1],b[2],b[3],b[4]],.2,180))||
     !fields(r.steps,2)||!point(r.steps.center)||!list(r.steps.runs,0,12,a=>axis(a,3,40)&&
       Math.hypot(a[0]-r.steps.center[0],a[1]-r.steps.center[1])<50)||!list(r.paths,0,12,p=>fields(p,2)&&range(p.half,.7,3)&&
       list(p.line,2,16,point)&&p.line.every((q,i)=>!i||axis([...p.line[i-1],...q],1,80)))||
     !list(r.floats,0,24,f=>tuple(f,6)&&axis([f[0],f[1],f[2],f[3]],4,75)&&range(f[4],0,10)&&count(f[5],-1,1))||
     !colors(r.canvas)||r.launch!==null&&!pose(r.launch)||!list(r.landings,0,12,a=>axis(a,2,36)))reject();
  const markets=r.crossings.filter(b=>b.kind==='market');
  if(markets.length>1||r.bank.reduce((l,[,x,z,u,w])=>l+Math.hypot(u-x,w-z),0)>4800)reject();
  // Retain the exact clipped survey, not a list of feature IDs. The worker
  // additionally compares each whole path and grade with its packed way.
  const ways=new Map<Way,Pair[]>(),ids=new Set<number>();
  if(!list(r.survey,1,96,w=>fields(w,7)&&count(w.way,1,0xffffffff)&&typeof w.kind==='string'&&
    range(w.half,.01,32)&&w.grade===1&&count(w.flags,0,255)&&(w.flags&96)===32&&
    fields(w.foot,3)&&count(w.foot.count,2,64)&&coord(w.foot.x)&&coord(w.foot.z)&&
    tuple(w.steps,2*(w.foot.count-1))&&w.steps.every(Number.isSafeInteger)))reject();
  for(const w of r.survey){
    if(ids.has(w.way))reject();
    ids.add(w.way);
    let x=Math.round(w.foot.x*100),z=Math.round(w.foot.z*100);
    const line:Pair[]=[[x/100,z/100]];
    ways.set(w,line);
    for(let i=0;i<w.steps.length;i+=2){
      if(!range(Math.hypot(w.steps[i],w.steps[i+1]),1,24000))reject();
      x+=w.steps[i];z+=w.steps[i+1];line.push([x/100,z/100]);
    }
  }
  // No unrelated bridge can disappear. A river may also replace short
  // float approaches and the temporary detours around the market site.
  const detours=new Set(markets[0]?.detours),matched=new Set<Way>();
  for(const b of r.crossings)if(b.kind!=='market'&&!follows(b,ways,matched))reject();
  for(const [w,line] of ways){
    if(matched.has(w))continue;
    if(w.kind==='footway'||w.kind==='steps'){
      if(r.floats.some(([x,z])=>line.every(([a,b])=>Math.hypot(a-x,b-z)<7)))continue;
      const same=(p:Pair,i:number)=>p[0]===line[i][0]&&p[1]===line[i][1];
      if(r.paths.some(p=>p.line.length===line.length&&(p.line.every(same)||
        p.line.every((q,i)=>same(q,line.length-1-i)))))continue;
    }
    const m=markets[0];
    if(!m||!detours.delete(w.way)||!['path','footway','service'].includes(w.kind)||w.kind==='service'&&!(w.flags&16)||
      !line.every(([x,z])=>Math.hypot(x-m.center[0],z-m.center[1])<=110))reject();
  }
  if(detours.size)reject();
  return r;
}
