import {count,fields,range,tuple} from '../design-checks.ts';

// Static, frame-bound rail scenery. Chainage is in metres along the
// directed axis, not a timetable, route graph or a passenger surface.
type Pair=[number,number];
export interface Station {
  name:string;kn:string;walls:Pair[];gates:[along:number,across:number,width:number,depth:number][];
  style?:string;island?:boolean;train?:number;wide?:boolean;
  bearing?:[target:number,tolerance:number,offset:number];
  verge?:[start:number,end:number,west:number,east:number];
}
export interface Viaduct {
  line:'Purple'|'Green'|'Yellow';ramp?:'in'|'out'|'both';path:[number,number,Station?][];
  over?:[x:number,z:number,raise:number,hold:number,grade:number,clear:number];
}
export type Platform=[at:number,length:number,side:number,local:string,english:string];
export interface Suburban {
  line:'WR'|'CR'|'HR'|1|2|7;xy:number[];trains?:number[];ac?:boolean;verge?:-1|1;stops?:Platform[];
  clear?:Pair[];clearZ?:Pair;
  rise?:number;crest?:[x:number,z:number,raise:number,dx:number,dz:number];marine?:boolean;screen?:boolean;
}
const paint=['brown','purple','red','blue','orange','green','pink'] as const;
export type Service=typeof paint[number];
export type Halt=[number,string,('glass'|'wave'|'iron'|'old'|'island'|'twin'|'plain')?,
  {hall?:number;split?:boolean;open?:boolean;rivets?:boolean;pale?:boolean}?];
export interface Trestle {
  name:string;sections:number[];stops?:Halt[];trains?:[metre:number,cars:number,service:Service][];
  surface?:boolean;junction?:boolean;infill?:boolean;ramp?:number;descent?:number;
  concrete?:Pair;shade:number;pitch:number;buff?:boolean;aged?:number;omit?:Pair;low?:boolean;paint?:Service;
  crest?:[raise:number,start:number,rise:number,end:number,fall:number];
}
type Anchor=[ax:number,az:number,x:number,z:number];
export interface Flight {
  name:string;axis:Anchor;style:'iron'|'steel'|'riveted'|'teal';
  exit?:boolean;mapped?:boolean;screen?:boolean;extra?:boolean;shift?:number;inset?:number;
}
export interface Elevated {
  lines:Trestle[];overhead:Pair[];ways:number[];towers:[id:number,x:number,z:number,angle:number,radius:number][];
  flights:Flight[];subway:[string,...Anchor,number,boolean,number?,number?][];
  houses:[string,...Anchor,number,number,Anchor?][];
  lifts:[...Anchor,number,string][];twin:[...Anchor,number,string][];feet:[...Anchor,number,number,number][];
  glass:[...Anchor,number,string][];transfers:[...Anchor,number][];
  halls:{name:string;anchors:[...Anchor,number,number];galleries:Anchor[]}[];
}
export type Office=[x:number,z:number,from:number,to:number,local:string,english:string,
  finish:'plain'|'sky'|'terminus'|'offset'|'harbour'|'raised'|'blue'|'west'|'coast'];
export interface Commuter {
  lines:Suburban[];offices:Office[];edges:Office[];substations:[x:number,z:number,angle:number][];
}
export interface Coastal {
  train:[x:number,z:number,nose:number,pairs:number]|null;decks:number[];
  platforms:[start:number,end:number,west:boolean,high:boolean,roof:boolean][];
  furniture?:PlatformFixture[];
  fences:[start:number,end:number,setback:number][];
  corridor:number[][];lift:Pair[];north:Pair[];south:Pair[];bents:number[];
  datum:number;level:number;crossings:Pair[];inclines:[[number,number,number],[number,number,number,number]];
}
export type Railway={frame:string;walk:string;credit:string}&(
  {schema:1;kind:'viaduct';data:Viaduct[]}|{schema:1;kind:'suburban';data:Commuter}|
  {schema:1;kind:'trestle';data:Elevated}|{schema:1|2;kind:'coastal';data:Coastal});

const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,64}$/.test(s);
const list=(a:unknown[],lo:number,hi:number)=>Array.isArray(a)&&count(a.length,lo,hi);
const keys=(o:object,allowed:string)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).every(key=>allowed.split(' ').includes(key));
const flag=(v?:boolean)=>v===undefined||typeof v==='boolean';
const xy=(x:number,z:number)=>range(x,-40000,40000)&&range(z,-40000,40000);
const pair=(v:number[])=>tuple(v,2)&&xy(v[0],v[1]);
const color=(n:number)=>count(n,0,0xffffff);

const sign=(x:number)=>x===1||x===-1;
const ways=(ids:number[])=>list(ids,0,256)&&ids.every(id=>count(id,1,0xffffffff))&&new Set(ids).size===ids.length;

// Relative to the middle of a covered bay, +z away from the track.
export interface PlatformFixture {
  model:string;contact:[width:number,depth:number,height:number];
  mounts:[run:number,bay:number,x:number,z:number,facing:1|-1][];
}
export const platformBays=(start:number,end:number)=>Math.ceil((end-start)/5.54);
export const platformWidth=(west:boolean)=>west?3.82:4.12;

function platformLayout({platforms,furniture}:Coastal){
  if(!furniture||!list(furniture,1,16))return false;
  const placed:{run:number;t:number;z:number;w:number;d:number}[]=[];
  const models=new Set<string>();
  for(const f of furniture){
    if(!fields(f,3)||typeof f.model!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(f.model)||models.has(f.model)||
      !tuple(f.contact,3)||!list(f.mounts,1,64))return false;
    models.add(f.model);
    const [w,d,h]=f.contact;
    if(!range(w,.2,2)||!range(d,.2,.65)||!range(h,.3,1.05))return false;
    for(const m of f.mounts){
      if(!tuple(m,5)||!count(m[0],0,platforms.length-1)||!sign(m[4])||placed.length>=64)return false;
      const [run,bay,x,z]=m,[a,b,west,,roof]=platforms[run];
      const n=platformBays(a,b),pitch=(b-a)/n,t=(bay+.5)*pitch+x,half=platformWidth(west)/2;
      // Keep the whole stop on its run, clear of posts and the warning strip.
      if(!roof||!count(bay,0,n-1)||!range(Math.abs(x),w/2+.25,pitch/2)||
        !range(t,w/2,b-a-w/2)||!range(z,d/2+.85-half,half-d/2-.2)||
        placed.some(p=>p.run===run&&Math.abs(t-p.t)<(w+p.w)/2+.1&&Math.abs(z-p.z)<(d+p.d)/2+.1))return false;
      placed.push({run,t,z,w,d});
    }
  }
  return true;
}

// Fitted drawings share the display budget. No independent absolute pose.
export function platformCost(furniture:PlatformFixture[],resolve:(id:string)=>{budget:number;bounds:number[];slots:string[]}){
  let cost=0;
  for(const {model,contact:[w,d,h],mounts} of furniture){
    const {budget,bounds:[x,y,z,u,v,r],slots}=resolve(model);
    cost+=budget*mounts.length;
    if(slots.length||budget>256||cost>4096||Math.abs(x+w/2)>.08||Math.abs(u-w/2)>.08||
      Math.abs(z+d/2)>.08||Math.abs(r-d/2)>.08||Math.abs(y)>.06||Math.abs(v-h)>.1)
      throw Error('Invalid platform drawing: '+model);
  }
  return cost;
}

function span([x,z,u,w]:number[],min:number,max:number){
  return xy(x,z)&&xy(u,w)&&range(Math.hypot(x-u,z-w),min,max);
}
function flight(f:Flight){
  if(!keys(f,'name axis style exit mapped screen extra shift inset')||!label(f.name)||
    !['iron','steel','riveted','teal'].includes(f.style)||!flag(f.exit)||!flag(f.mapped)||!flag(f.screen)||!flag(f.extra))return false;
  const inset=f.inset===undefined?f.mapped?0:1.13:f.inset;
  return (f.shift===undefined||range(f.shift,-4,4))&&range(inset,0,6)&&tuple(f.axis,4)&&span(f.axis,inset+3,40);
}
function lift(t:Elevated['lifts'][number]){
  return list(t,6,6)&&span([t[0],t[1],t[2],t[3]],0,32)&&label(t[5]);
}
function gates(d:Elevated){
  return fields(d,13)&&list(d.overhead,0,64)&&d.overhead.every(pair)&&ways(d.ways)&&
    list(d.towers,0,16)&&d.towers.every(t=>tuple(t,5)&&count(t[0],1,999)&&xy(t[1],t[2])&&range(t[3],-6.29,6.29)&&range(t[4],1,5))&&
    list(d.flights,0,64)&&d.flights.every(flight)&&list(d.subway,0,48)&&d.subway.every(t=>list(t,7,9)&&label(t[0])&&
      span([t[1],t[2],t[3],t[4]],4,40)&&range(t[5],1,9)&&typeof t[6]==='boolean'&&(t.length===7||t.length===9&&xy(t[7]!,t[8]!)))&&
    list(d.houses,0,12)&&d.houses.every(t=>list(t,7,8)&&label(t[0])&&span([t[1],t[2],t[3],t[4]],0,48)&&
      range(t[5],-6.29,6.29)&&count(t[6],0,128)&&(t.length===7||tuple(t[7]!,4)&&xy(t[7]![0],t[7]![1])&&
      count(t[7]![2],0,128)&&count(t[7]![3],0,128)&&t[7]![2]!==t[7]![3]))&&
    list(d.lifts,0,24)&&d.lifts.every(t=>lift(t)&&range(t[4],1,48))&&
    list(d.twin,0,16)&&d.twin.every(t=>lift(t)&&sign(t[4]))&&
    list(d.feet,0,48)&&d.feet.every(t=>tuple(t,7)&&span(t,0,64)&&sign(t[4])&&sign(t[5])&&range(t[6],0,4))&&
    list(d.glass,0,16)&&d.glass.every(t=>lift(t)&&range(t[4],3,6))&&
    list(d.transfers,0,16)&&d.transfers.every(t=>tuple(t,5)&&span(t,6,48)&&sign(t[4]))&&
    list(d.halls,0,8)&&d.halls.every(h=>fields(h,3)&&label(h.name)&&tuple(h.anchors,6)&&span(h.anchors,0,40)&&
      xy(h.anchors[4],h.anchors[5])&&list(h.galleries,0,4)&&h.galleries.every(t=>tuple(t,4)&&span(t,6,120)));
}
function booking(rows:Office[],finishes:string[]){
  return list(rows,0,32)&&rows.every(t=>list(t,7,7)&&xy(t[0],t[1])&&count(t[2],0,128)&&count(t[3],0,128)&&
    t[2]!==t[3]&&label(t[4])&&label(t[5])&&finishes.includes(t[6]));
}

function station(s:Station){
  return keys(s,'name kn walls gates style island train wide bearing verge')&&flag(s.wide)&&
    (s.bearing===undefined||tuple(s.bearing,3)&&range(s.bearing[0],-150,150)&&range(s.bearing[1],0,14)&&range(s.bearing[2],-150,150))&&
    (s.verge===undefined||tuple(s.verge,4)&&range(s.verge[0],-600,0)&&range(s.verge[1],0,600)&&s.verge[2]<s.verge[3])&&label(s.name)&&label(s.kn)&&flag(s.island)&&
    (s.train===undefined||range(s.train,-200,200))&&(s.style===undefined||label(s.style))&&
    list(s.walls,0,8)&&s.walls.every(pair)&&list(s.gates,0,8)&&s.gates.every(g=>tuple(g,4)&&
      range(g[0],-128,128)&&range(g[1],-80,80)&&range(g[2],1,32)&&range(g[3],1,24));
}

function halt(row:Halt,length:number){
  if(!list(row,2,4)||!range(row[0],0,length)||!label(row[1]))return false;
  const [,,form,s]=row;
  if(form!==undefined&&!['glass','wave','iron','old','island','twin','plain'].includes(form))return false;
  return s===undefined||keys(s,'hall split open rivets pale')&&(s.hall===undefined||range(s.hall,-80,80))&&
    flag(s.split)&&flag(s.open)&&flag(s.rivets)&&flag(s.pale);
}

// Limit expanded work as well as input size. No zero tangents, reversed
// mitres, zero-width spans or unbounded car and platform repeats.
export function readRailway(value:unknown,frame:string,walk:string){
  const r=value as Railway;
  function reject():never{throw Error('Invalid railway survey');}
  if(!fields(r,6)||!(r.schema===1||r.schema===2&&r.kind==='coastal')||r.frame!==frame||r.walk!==walk||
    r.credit!=='© OpenStreetMap contributors · ODbL 1.0')reject();
  let points=0,total=0,stops=0,trains=0;
  function chain(){
    let a=0,b=0,u=0,v=0,n=0,length=0;
    return (x:number,z:number)=>{
      if(!xy(x,z)||++points>4096)reject();
      if(n++){
        const dx=x-a,dz=z-b,d=Math.hypot(dx,dz);
        if(!range(d,.5,2400)||u*dx+v*dz<-.94*d)reject();
        u=dx/d;v=dz/d;length+=d;total+=d;
      }
      a=x;b=z;
      return length;
    };
  }
  function path(row:number[],step:number){
    if(!list(row,2*step,1024*step)||row.length%step)reject();
    const add=chain();
    let length=0;
    for(let i=0;i<row.length;i+=step){
      length=add(row[i],row[i+1]);
      if(step===3&&!range(row[i+2],0,32))reject();
    }
    return length;
  }
  if(r.kind==='coastal'){
    const d=r.data;
    if(!fields(d,r.schema===2?14:13)||!ways(d.decks)||!list(d.corridor,3,512)||!count(d.datum,1,d.corridor.length-2)||!range(d.level,5,24)||
      !list(d.lift,4,4)||!d.lift.every(pair)||!list(d.crossings,1,16)||
      !d.crossings.every(x=>pair(x)&&range(x[1],1,32))||!list(d.inclines,2,2)||
      !tuple(d.inclines[0],3)||!tuple(d.inclines[1],4)||!list(d.bents,2,32))reject();
    if(d.train!==null&&(!tuple(d.train,4)||!xy(d.train[0],d.train[1])||!range(d.train[2],-120,160)||!count(d.train[3],1,3))||
       !list(d.platforms,0,16)||!d.platforms.every(t=>list(t,5,5)&&range(t[0],-240,200)&&range(t[1],t[0]+4,240)&&
         t.slice(2).every(v=>typeof v==='boolean'))||
       !list(d.fences,0,12)||!d.fences.every(t=>tuple(t,3)&&range(t[0],-240,200)&&range(t[1],t[0]+3,240)&&range(t[2],0,6)))reject();
    if(r.schema===2 ? !platformLayout(d) : Object.hasOwn(d,'furniture'))reject();
    const [[y,t,g],[h,a,b,s]]=d.inclines;
    if(!range(y,0,16)||!range(t,-5000,5000)||!range(g,-.1,0)||!range(h,0,16)||
       !range(a,-5000,5000)||!range(b,a,5000)||!range(s,0,.1))reject();
    const add=chain();
    for(const q of d.corridor){
      if(!list(q,3,4)||!range(q[2],2.5,12)||q.length===4&&!range(q[3],0,24))reject();
      add(q[0],q[1]);
    }
    if(!d.lift[0].every((x,i)=>x===d.corridor[0][i]))reject();
    for(const line of [d.north,d.south,d.lift]){
      if(!list(line,2,64)||!line.every((p,i)=>pair(p)&&(!i||p[0]>line[i-1][0]+1)))reject();
      if(line!==d.lift&&!d.bents.every((x,i)=>range(x,(i?d.bents[i-1]:line[0][0])+1,line[line.length-1][0]-1)))reject();
    }
  }else if(r.kind==='viaduct'){
    if(!list(r.data,1,32))reject();
    for(const v of r.data){
      if(!keys(v,'line ramp path over')||!['Purple','Green','Yellow'].includes(v.line)||
        v.ramp!==undefined&&!['in','out','both'].includes(v.ramp)||!list(v.path,2,1024))reject();
      const o=v.over;
      if(o!==undefined&&(!tuple(o,6)||!range(o[5],0,150)||!xy(o[0],o[1])||!range(o[2],0,24)||!range(o[3],0,160)||!range(o[4],.005,.1)))reject();
      const add=chain();
      for(const row of v.path){
        if(!list(row,2,3))reject();
        add(row[0],row[1]);
        if(row.length===3&&(!station(row[2]!)||++stops>128))reject();
      }
    }
  }else if(r.kind==='suburban'){
    const d=r.data;
    if(!fields(d,4)||!list(d.lines,1,320)||!booking(d.offices,['plain','sky','terminus','offset'])||
       !booking(d.edges,['plain','harbour','raised','blue','west','coast'])||!list(d.substations,0,8)||
       !d.substations.every(t=>tuple(t,3)&&xy(t[0],t[1])&&range(t[2],-6.29,6.29)))reject();
    for(const v of d.lines){
      if(!keys(v,'line xy trains ac verge stops rise crest marine screen clear clearZ')||!['WR','CR','HR',1,2,7].includes(v.line)||
        !flag(v.ac)||!flag(v.marine)||!flag(v.screen)||v.verge!==undefined&&v.verge!==-1&&v.verge!==1||
        (typeof v.line==='number'?!range(v.rise!,4,36):v.rise!==undefined||v.crest!==undefined))reject();
      const c=v.crest;
      if(c!==undefined&&(!tuple(c,5)||!xy(c[0],c[1])||!range(c[2],0,24)||!range(c[3],0,.1)||!range(c[4],0,.1)))reject();
      if(v.clearZ!==undefined&&(!pair(v.clearZ)||v.clearZ[0]>=v.clearZ[1])||
         v.clear!==undefined&&(!list(v.clear,1,12)||!v.clear.every(c=>pair(c)&&c[0]<c[1])))reject();
      const length=path(v.xy,2)+.5; // Whole-metre terminal stationing.
      if(v.stops!==undefined&&(!list(v.stops,1,64)||!v.stops.every(p=>list(p,5,5)&&range(p[0],0,length)&&
        range(p[1],4,256)&&range(p[2],-24,24)&&label(p[3])&&label(p[4])&&++stops<=128)))reject();
      if(v.trains!==undefined&&(!list(v.trains,1,64)||!v.trains.every(t=>range(t,-length,length)&&++trains<=128)))reject();
    }
  }else if(r.kind==='trestle'){
    if(!gates(r.data)||!list(r.data.lines,1,64))reject();
    for(const v of r.data.lines){
      if(!keys(v,'name sections stops trains surface junction infill ramp descent shade pitch buff aged omit low paint crest concrete')||
        v.concrete!==undefined&&!pair(v.concrete)||
        !label(v.name)||!flag(v.surface)||!flag(v.junction)||!flag(v.infill)||!flag(v.buff)||!flag(v.low)||
        !color(v.shade)||!range(v.pitch,10,40)||v.aged!==undefined&&!color(v.aged)||v.paint!==undefined&&!paint.includes(v.paint)||
        v.ramp!==undefined&&!range(v.ramp,-600,600)||v.descent!==undefined&&!range(v.descent,1,600))reject();
      const length=path(v.sections,3),c=v.crest;
      if(c!==undefined&&(!tuple(c,5)||!range(c[0],0,25)||!c.slice(1).every(x=>range(x,1,length))))reject();
      if(v.omit!==undefined&&(!pair(v.omit)||!range(v.omit[0],0,v.omit[1])||v.omit[1]>length))reject();
      if(v.stops!==undefined&&(!list(v.stops,1,64)||!v.stops.every(p=>halt(p,length)&&++stops<=128)))reject();
      if(v.trains!==undefined&&(!list(v.trains,1,64)||!v.trains.every(p=>list(p,3,3)&&range(p[0],-length,length)&&
        count(p[1],1,12)&&paint.includes(p[2])&&++trains<=128)))reject();
    }
  }else reject();
  if(total>110000)reject();
  return r;
}
