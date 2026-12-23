import {count,fields,range,tuple} from './design-checks.ts';
import {distance2,surrounds} from './city-shapes.ts';

type P={x:number;z:number};
type Pair=[number,number];
type Triple=[number,number,number];

export interface ParkLayout {
  landing:number;
  shelter:{bays:number;posts:Triple;contact:Pair;brace:Triple;beam:Triple;rim:number;throat:number;
    lantern:Triple;collar:Triple;plate:number;lamp:[number,number,number,number];camera:Triple;seated:boolean};
  table:{half:number;legs:number;gap:number;pad:Pair;rows:Triple[]};
  parasol:{pole:Pair;contact:Pair;camera:Triple;valance:Pair;mat:[number,number,number,number,number]};
  board:{half:number;depth:number;post:number;head:number;face:number;contact:number;lower:Pair;upper:Pair};
  track:{lamps:boolean[];inland:number[];shadeWave:number;trees:Triple;
    seats:('none'|'parasol'|'table'|'shelter')[];fill:boolean[];picnicWave:Pair;palms:Triple};
  pier:{depth:number;kerb:Pair;lampInset:number;piles:Triple;ringOffset:number};
}
interface Host {
  jetty:{line:P[];half:number;cross:P[];head:number};signs:{at:P}[];picnic:P;
  lawn:{center:P;radius:number};playground:{center:P;radius:number};
}
interface Drawing {floor:number;roof:number;eave:number;hip:number;cap:number;shade:number;hem:number;peak:number}
const cycle=<T>(a:T[],ok:(x:T)=>boolean)=>Array.isArray(a)&&a.length>0&&a.length<=32&&a.every(ok);
const flag=(x:boolean)=>typeof x==='boolean';
const scale=(p:Triple)=>tuple(p,3)&&range(p[0],.5,2)&&range(p[1],0,p[0]-.3)&&range(p[2],0,7);
function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error('Invalid park '+why);
}

// Keep the original opening around the table even when the roof changes.
export function readPark(input:unknown,host:Host,walk:P[],shelters:{center:P;outline:P[]}[]){
  const f=input as ParkLayout;
  check(fields(f,7),'layout');
  const {shelter:s,table:t,parasol:p,board:b,track:r,pier:j,landing}=f;
  check(fields(s,13)&&count(s.bays,5,12)&&flag(s.seated)&&tuple(s.posts,3)&&tuple(s.contact,2)&&
    tuple(s.brace,3)&&tuple(s.beam,3)&&tuple(s.lantern,3)&&tuple(s.collar,3)&&tuple(s.lamp,4)&&
    tuple(s.camera,3)&&range(s.rim,.05,.4)&&range(s.throat,.35,1.4)&&range(s.plate,s.throat,1.6),'shelter');
  const [radius,width,head]=s.posts,[post,height]=s.contact;
  check(range(radius,3,4.25)&&range(width,.05,.22)&&range(post,width,.28)&&range(height,2.6,head)&&
    range(head,2.8,4.5)&&range(s.brace[0],2.1,head)&&range(s.brace[1],.1,.65)&&range(s.brace[2],head,5)&&
    range(s.beam[0],height-.3,head)&&range(s.beam[1],head,6)&&range(s.beam[2],.04,.2),'posts or braces');
  check(fields(t,5)&&range(t.half,.65,1.4)&&range(t.legs,.3,t.half-.05)&&range(t.gap,0,.04)&&
    tuple(t.pad,2)&&range(t.pad[0],t.half,1.5)&&range(t.pad[1],.35,1.2)&&
    Math.hypot(...t.pad)+post+1<=radius&&Array.isArray(t.rows)&&t.rows.length>=1&&t.rows.length<=5&&
    t.rows.every((v,i)=>tuple(v,3)&&range(v[1],.3,1.1)&&range(v[2],.1,.5)&&Math.abs(v[0])+v[2]<=t.pad[1]+.02&&
      (!i||v[0]-v[2]>t.rows[i-1][0]+t.rows[i-1][2])),'table or aisle');
  check(fields(p,5)&&tuple(p.pole,2)&&tuple(p.contact,2)&&tuple(p.camera,3)&&tuple(p.valance,2)&&tuple(p.mat,5)&&
    range(p.pole[0],.02,.1)&&range(p.contact[0],p.pole[0],.15)&&range(p.contact[1],2,p.pole[1])&&
    range(p.mat[0],-2,0)&&range(p.mat[1],.1,.5)&&count(p.mat[2],3,16)&&p.mat[0]+p.mat[1]*p.mat[2]<=2&&
    range(p.mat[3],0,.5)&&range(p.mat[4],1,2),'parasol');
  check(fields(b,8)&&tuple(b.lower,2)&&tuple(b.upper,2)&&range(b.half,1,1.8)&&range(b.post,.7,b.half)&&
    range(b.face,.05,.2)&&range(b.depth,b.face,.25)&&range(b.head,1.8,3)&&range(b.lower[0],.3,1)&&
    b.lower[0]<b.lower[1]&&b.lower[1]<b.upper[0]&&b.upper[0]<b.upper[1]&&b.upper[1]<=b.head&&
    range(b.contact,b.upper[0],b.head),'sign');
  check(fields(r,8)&&cycle(r.lamps,flag)&&cycle(r.inland,n=>count(n,0,2))&&cycle(r.fill,flag)&&
    cycle(r.seats,v=>['none','parasol','table','shelter'].includes(v))&&scale(r.trees)&&scale(r.palms)&&
    range(r.shadeWave,0,4)&&tuple(r.picnicWave,2)&&range(r.picnicWave[0],0,10)&&range(r.picnicWave[1],0,7),'track');
  check(fields(j,5)&&tuple(j.kerb,2)&&tuple(j.piles,3)&&range(j.depth,.2,1)&&range(j.kerb[0],.05,.2)&&
    range(j.kerb[1],j.kerb[0],.3)&&range(j.lampInset,.15,host.jetty.half-1.5)&&range(j.ringOffset,.5,2)&&
    range(j.piles[0],.2,1)&&range(j.piles[1],-4,-j.depth)&&range(j.piles[2],-j.depth,0),'pier section');

  const root=host.jetty.line[0];
  check(count(landing,1,walk.length-2)&&walk[landing].x===root.x&&walk[landing].z===root.z,'jetty join');
  const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
  function clear(q:P,r:number){
    const {line,half,cross,head}=host.jetty;
    const away=(path:P[],width:number)=>path.every((a,i)=>!i||distance2(q,path[i-1],a)>(r+width)**2);
    return away(walk,1)&&away(line,half)&&away(cross,head);
  }
  check(host.signs.every(s=>clear(s.at,Math.hypot(b.half,b.depth)))&&clear(host.picnic,2),'approach');
  for(const {center:q,outline} of shelters){
    const x=outline.map(p=>p.x),z=outline.map(p=>p.z);
    const mid={x:(Math.max(...x)+Math.min(...x))/2,z:(Math.max(...z)+Math.min(...z))/2};
    check(distance(q,mid)<.5&&clear(q,radius+post)&&distance(q,host.lawn.center)>=host.lawn.radius+5.2&&
      distance(q,host.playground.center)>=host.playground.radius+5.2,'shelter placement');
  }
  return f;
}

// Camera volumes cover the occupied roof, not the open ground below it.
export function checkParkRoof({shelter:s,parasol:p}:ParkLayout,d:Drawing){
  const [outer,inner,base]=s.lantern,[rim,top,depth]=s.collar,[lamp,low,high,stem]=s.lamp;
  const camera=([r,y,h]:Triple,span:number,eave:number,peak:number)=>
    range(r,span-.2,span+.2)&&range(y,eave-.5,eave)&&range(h,peak-.3,peak+.2);
  check(s.posts[0]+s.contact[0]<d.floor&&d.roof<=5.2&&range(d.eave,2.6,s.posts[2])&&
    range(d.hip,s.posts[2],5.5)&&range(d.cap,d.hip,6)&&range(s.beam[1],d.hip,d.cap)&&
    range(outer,s.plate,2)&&range(inner,.05,s.throat)&&range(base,d.hip,d.cap)&&
    range(rim,s.throat,outer)&&range(top,base,d.cap)&&range(depth,top-d.hip,1)&&
    range(lamp,.1,s.throat)&&range(low,2.5,d.hip)&&range(high,d.hip,d.cap)&&range(stem,.01,.1)&&
    camera(s.camera,d.roof,d.eave,d.cap),'shelter roof');
  check(range(d.shade,1,2)&&range(d.hem,1.9,2.5)&&range(d.peak,d.hem,3.2)&&range(p.pole[1],d.peak-.1,d.peak+.1)&&
    range(p.valance[0],d.hem-.05,d.hem+.05)&&range(p.valance[1],.05,.3)&&
    camera(p.camera,d.shade,d.hem,d.peak),'parasol roof');
}

type Course='base'|'cream'|'middle'|'teal'|'crown';
interface Run {
  start:number;reach:number;swing:number;rise:number;landing:number;
  bands:('cream'|'gold'|'blue')[];supports:number[];
}
interface Structure {
  tower:{radius:number;sides:number;foot:number;tiers:[number,Course][];roof:Pair;posts:Pair;contact:number};
  surface:{mat:Pair;inlay:Pair};support:{radius:number;sides:number;cap:number};runs:[Run,Run];
}
interface Landscape {
  trees:{clear:number;gap:number;mulch:Pair;fern:Triple};
  border:{forms:number[];radii:number[];turn:number;leaf:Triple;flower:Triple;mix:('bud'|'none'|'bloom')[]};
  scatter:{inset:number;gaps:[number,number,number,number];mix:Pair[];scale:Pair};
}
export interface Grounds {structure:Structure;landscape:Landscape}
interface Site extends Host {shade:P[];shelters:{center:P}[]}

// Reserve the open lawn and the full flower beds, not just their trunks.
const bed=3;
export function checkClearings({playground:g,lawn,shade,signs,picnic,shelters}:Site,park:P[],walk:P[]){
  const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clear=(q:P,r:number)=>surrounds(park,q,r)&&distance(picnic,q)>r+2&&
    shelters.every(s=>distance(q,s.center)>r+5.2)&&walk.every((p,i)=>!i||distance2(q,walk[i-1],p)>r*r);
  check(range(lawn.radius,15,40)&&range(g.radius,5,24)&&distance(g.center,lawn.center)>g.radius+lawn.radius&&
    clear(lawn.center,lawn.radius)&&clear(g.center,g.radius)&&
    signs.every(s=>distance(g.center,s.at)>g.radius+2&&distance(lawn.center,s.at)>lawn.radius),'play clearings');
  check(shade.every(q=>clear(q,bed)&&distance(q,lawn.center)>lawn.radius+bed&&
    distance(q,g.center)>g.radius+bed&&signs.every(s=>distance(q,s.at)>bed+2)),'lawn border');
}

interface Detail {pad:number;inlay:number;top:number;slide:number;bush:number}
export function readGrounds(play:unknown,planting:unknown,radius:number,d:Detail):Grounds{
  const structure=play as Structure,landscape=planting as Landscape;
  check(fields(structure,4)&&fields(landscape,3),'grounds');
  const {tower:t,surface:f,support:p,runs}=structure;
  check(fields(t,7)&&range(t.radius,1.5,3)&&count(t.sides,8,24)&&range(t.foot,-.2,0)&&
    tuple(t.roof,2)&&range(t.roof[0],t.radius,d.inlay)&&range(t.roof[1],.1,t.radius/2)&&
    tuple(t.posts,2)&&range(t.posts[1],.03,.15)&&Array.isArray(t.tiers)&&count(t.tiers.length,3,10)&&
    t.tiers.every((row,i)=>Array.isArray(row)&&row.length===2&&range(row[0],i?t.tiers[i-1][0]+.1:.3,10)&&
      ['base','cream','middle','teal','crown'].includes(row[1])),'play tower');
  const crown=t.tiers.at(-1)![0];
  check(range(t.posts[0],crown-.1,crown)&&range(t.contact,crown,d.top)&&range(d.top,crown+.2,crown+2),'tower roof');
  check(fields(f,2)&&tuple(f.mat,2)&&tuple(f.inlay,2)&&count(f.mat[0],12,48)&&count(f.inlay[0],12,48)&&
    range(f.mat[1],-.04,-.001)&&range(f.inlay[1],f.mat[1]+.001,0)&&d.inlay<d.pad&&d.pad<=radius,'play surface');
  check(fields(p,3)&&range(d.slide,.3,.75)&&range(p.radius,d.slide,.8)&&count(p.sides,6,12)&&range(p.cap,d.slide-.1,d.slide+.1)&&
    Array.isArray(runs)&&runs.length===2,'slide supports');
  for(const r of runs){
    check(fields(r,7)&&range(r.start,.5,t.radius*Math.cos(Math.PI/t.sides))&&range(r.reach,3,12)&&
      range(r.swing,-3,3)&&range(r.rise,1,8)&&range(r.landing,d.slide,d.slide+.2)&&
      range(r.rise+r.landing,t.tiers[0][0]+d.slide,crown-d.slide)&&
      Math.hypot(r.start+r.reach,r.swing)+p.radius<=d.pad*Math.cos(Math.PI/f.mat[0])&&
      cycle(r.bands,c=>['cream','gold','blue'].includes(c)),'slide run');
    check(Array.isArray(r.supports)&&count(r.supports.length,2,8)&&r.supports.at(-1)===1&&
      r.supports.every((v,i)=>range(v,i?r.supports[i-1]+.05:.25,1)&&r.start+v*r.reach>t.radius+p.radius),'slide contacts');
  }
  const {trees:a,border:b,scatter:s}=landscape;
  const fan=([y,w,n]:Triple)=>range(y,0,.8)&&range(w,.02,1.4)&&count(n,4,16);
  check(fields(a,4)&&range(a.clear,1,2)&&range(a.gap,3,9)&&tuple(a.mulch,2)&&count(a.mulch[0],6,16)&&
    range(a.mulch[1],-.04,0)&&tuple(a.fern,3)&&fan(a.fern),'trees');
  check(fields(b,6)&&cycle(b.forms,v=>count(v,0,2))&&range(b.turn,.1,7)&&
    tuple(b.leaf,3)&&fan(b.leaf)&&b.leaf[1]<d.bush&&tuple(b.flower,3)&&fan(b.flower)&&
    cycle(b.radii,r=>range(r,.6,bed-Math.max(d.bush+b.leaf[1],b.flower[1])))&&
    cycle(b.mix,c=>['bud','none','bloom'].includes(c)),'flower bed');
  check(fields(s,4)&&range(s.inset,0,.5)&&tuple(s.gaps,4)&&range(s.gaps[0],0,1)&&
    range(s.gaps[1],0,Math.min(s.gaps[0],1-s.gaps[0]))&&s.gaps.slice(2).every(x=>range(x,0,7))&&
    tuple(s.scale,2)&&range(s.scale[0],.5,2)&&range(s.scale[1],0,2-s.scale[0])&&
    cycle(s.mix,row=>tuple(row,2)&&count(row[1],0,2))&&s.mix.at(-1)![0]===1&&
    s.mix.every(([v],i)=>v>(i?s.mix[i-1][0]:0)),'planting mix');
  return {structure,landscape};
}
