import {readCarving} from '../../../../packages/sdk/src/carving.ts';

type Pair=[number,number];
type Triple=[number,number,number];
type Metal='alloy'|'graphite'|'bronze';
export interface BayFitout {
  schema:1;
  viewer:{column:[number,number,number,Metal][];barrel:[number,number,Metal|'eyepiece'|'lens'][]};
  bench:{legs:number[];seat:('wood'|'seat')[];back:('wood'|'back')[]};
  planter:{reach:number;plants:number[];sway:Pair};
  lamps:{flags:[-1|1,'gold'|'blue'][];trim:Triple};
  museum:{sign:Triple;post:Pair;shades:Triple;chairs:Pair;screen:number;pattern:Pair};
  park:{trunk:Pair;pulse:number;postSides:number;bedSides:number;baseSides:number;contactSides:number;
    jet:Triple;spray:Triple};
  walk:{rail:Triple;strip:Pair};
}
interface Point {x:number;z:number}
interface Statue {
  center:Point;plinth:{radius:number;level:number;depth:number};
  jet:{start:number;reach:number;height:number;rise:number;fall:number;
    drops:{count:number;cycle:number};ripples:{count:number;radius:number;width:number;step:number}};
  palette:Record<string,number>;carving:unknown;
}
interface Cafe {shade:number;rim:number;top:number;reach:number;seat:number;level:number}
const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
const count=(x:number,a:number,b:number)=>Number.isInteger(x)&&range(x,a,b);
const list=(a:unknown[],n:number,m=n)=>Array.isArray(a)&&a.length>=n&&a.length<=m;
const fields=(v:object,n:number)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===n;
function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error('Invalid bay fitout: '+why);
}

// Bay 1. Keep interaction positions and the directed shoreline independent
// of decoration. Bind each installation to its host before drawing.
export function readBayFitout(input:unknown,cafe:Cafe){
  const f=input as BayFitout;
  check(fields(f,8)&&f.schema===1,'version');
  const {viewer:v,bench:b,planter:p,lamps:l,museum:m,park:k,walk:w}=f;
  const metals=['graphite','alloy','bronze'];
  check(fields(v,2)&&list(v.column,1,16)&&v.column.every((r,i)=>list(r,4)&&range(r[0],.02,.32)&&
    range(r[1],0,1.28)&&range(r[2],r[1]+.01,1.3)&&metals.includes(r[3])&&
    (!i?r[1]<=.02:r[1]<=v.column[i-1][2]&&r[2]>v.column[i-1][2]))&&v.column.at(-1)![2]>=1.28,'viewer column');
  check(list(v.barrel,3,24)&&v.barrel.every((r,i)=>list(r,3)&&range(r[0],-.32,.32)&&
    range(r[1],i===v.barrel.length-1?0:.01,.11)&&(metals.includes(r[2])||r[2]==='lens'||r[2]==='eyepiece'))&&
    v.barrel[0][0]<0&&v.barrel.at(-1)![0]>0&&v.barrel.at(-1)![1]===0,'viewer barrel');
  check(fields(b,3)&&list(b.legs,2,6)&&b.legs.every((n,i)=>range(n,-1.18,1.18)&&(!i||n-b.legs[i-1]>=.2))&&
    list(b.seat,4,5)&&b.seat.every(c=>c==='seat'||c==='wood')&&list(b.back,2,3)&&b.back.every(c=>c==='back'||c==='wood'),'bench');
  check(fields(p,3)&&range(p.reach,60,400)&&list(p.plants,1,7)&&p.plants.every((n,i)=>count(n,-3,3)&&(!i||n>p.plants[i-1]))&&
    list(p.sway,2)&&range(p.sway[0],0,.15)&&range(p.sway[1],0,10),'planter');
  check(fields(l,2)&&list(l.flags,0,2)&&l.flags.every((t,i)=>list(t,2)&&(t[0]===-1||t[0]===1)&&
    (!i||t[0]!==l.flags[0][0])&&(t[1]==='gold'||t[1]==='blue'))&&list(l.trim,3)&&
    range(l.trim[0],2.45,3)&&range(l.trim[1],2.45,3)&&range(l.trim[2],.01,.1),'pennants');
  check(fields(m,6)&&list(m.sign,3)&&range(m.sign[0],1,2)&&range(m.sign[1],0,.3)&&
    range(m.sign[2],.6,m.sign[0])&&list(m.post,2)&&range(m.post[0],.16,.3)&&range(m.post[1],2,4)&&
    count(m.screen,2,12)&&list(m.pattern,2)&&m.pattern.every(v=>count(v,0,16)),'museum');
  check(list(m.shades,3)&&range(m.shades[0],cafe.shade,2.2)&&range(m.shades[1],2.4,cafe.rim)&&
    range(m.shades[2],cafe.top,3.4)&&list(m.chairs,2)&&range(m.chairs[0],cafe.reach+cafe.seat,1.5)&&
    range(m.chairs[1],cafe.level,1.2),'café clearance');
  check(fields(k,8)&&list(k.trunk,2)&&range(k.trunk[0],.18,.36)&&range(k.trunk[1],5,12)&&range(k.pulse,0,12)&&
    count(k.postSides,5,12)&&count(k.bedSides,8,24)&&count(k.baseSides,24,64)&&count(k.contactSides,20,48)&&
    list(k.jet,3)&&count(k.jet[0],12,48)&&count(k.jet[1],6,16)&&count(k.jet[2],12,48)&&
    list(k.spray,3)&&k.spray.every(x=>range(x,0,32)),'park');
  check(fields(w,2)&&
    list(w.rail,3)&&range(w.rail[0],0,.1)&&range(w.rail[1],.05,.15)&&range(w.rail[2],1.1,1.3)&&
    list(w.strip,2)&&w.strip.every(v=>count(v,1,4)),'boardwalk');
  return f;
}

// One dry footprint; the jet must cross an open span of the actual pier
// and the entire splash must land beyond it.
export function checkLookout(statue:Statue,park:{solid:number;range:number;near:number;detail:number},
  edge:Point[],rails:{rail:boolean;count:number}[],gap:number){
  const {plinth:p,center:c,jet:j,palette}=statue;
  check(range(p.radius,1,5)&&range(p.level,.1,1)&&p.depth>=p.level&&range(park.solid,1,12)&&
    range(park.near,500,park.range)&&park.near<park.range&&range(park.detail,1,park.near),'plinth');
  check(list(rails,1,32)&&edge.length===rails.length+1&&range(gap,1,10)&&
    rails.every(r=>typeof r.rail==='boolean'&&count(r.count,1,128)),'pier');
  check(range(j.start,0,p.radius)&&range(j.reach,1,30)&&Math.abs(j.height+j.rise-j.fall)<.2&&
    count(j.drops.count,1,128)&&count(j.drops.cycle,1,64)&&count(j.ripples.count,1,8),'stream');
  const r=j.ripples,landing=c.x+j.start+j.reach,radius=r.radius+r.width+(r.count-1)*r.step;
  // At an oblique bank, horizontal distance alone can admit a clipped disc.
  for(let i=1;i<edge.length;i++){
    const a=edge[i-1],dx=edge[i].x-a.x,dz=edge[i].z-a.z;
    const distance=(x:number)=>{
      const t=Math.min(1,Math.max(0,((x-a.x)*dx+(c.z-a.z)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(x-a.x-dx*t,c.z-a.z-dz*t);
    };
    check(distance(c.x)>p.radius&&distance(landing)>radius,'pier clearance');
  }
  check(rails.some(({rail},i)=>{
    const a=edge[i],b=edge[i+1];
    if(rail||(a.z>c.z)===(b.z>c.z))return false;
    const x=a.x+(c.z-a.z)*(b.x-a.x)/(b.z-a.z);
    return x>c.x+p.radius&&x<landing-radius;
  }),'jet opening');
  check(palette&&Object.keys(palette).length<=32&&Object.values(palette).every(v=>count(v,0,0xffffff)),'paint');
  return readCarving(statue.carving,palette,p.radius,park.solid);
}
