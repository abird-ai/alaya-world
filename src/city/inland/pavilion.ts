import {count,fields,range,tuple} from '../design-checks.ts';

type Pair=[number,number];
type Triple=[number,number,number];
type Four=[number,number,number,number];
export interface PavilionDesign {
  base:{stone:Pair;floor:Pair;steps:[...Four,...Triple]};
  frame:{
    post:Pair;collars:number[];depth:number;stud:Triple;brace:Four;lintel:Triple;lattice:Pair;
    panel:Four;cross:Four;rails:Triple;bars:Pair;
  };
  roof:{soffit:number;eave:number;hip:number;peak:number;courses:number;boss:Triple;spire:Triple};
  hedge:{count:number;radius:number;width:Pair;levels:Pair};
  border:{range:number;count:number;gap:number;radius:number;fan:Pair;spray:Pair;skip:Pair};
  trees:{seed:number;count:number;radius:Pair;height:Pair;form:number;setback:number;lawn:number;border:number};
}
export interface PavilionDrawing {
  foot:number;columns:number;eave:number;finial:number;hip:number;
  post:number;collar:number;slat:number;lattice:number;balusters:number;bar:number;rib:number;
}
interface Point {x:number;z:number}
interface Site {
  center:Point;foot:Point;
  pavilion?:{schema:number;design:unknown;forecourt:{center:Point;end:Point;radius:number};
    approach:{foot:Point;kind:string;grade:number;flags:number;half:number}};
}
function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid garden pavilion '+part);
}
const pair=(v:Pair,lo:number,hi:number)=>tuple(v,2)&&v[0]>=lo&&v[0]<v[1]&&v[1]<=hi;
const rod=(v:Triple,lo:number,hi:number)=>tuple(v,3)&&v[0]>=lo&&v[0]<v[1]&&v[1]<=hi&&range(v[2],.01,.12);

// The octagon opens east. The measured stair projection is still part of
// the solid building; neither drawing nor planting may extend the path.
export function readPavilion({pavilion,center,foot}:Site,seed:number|undefined,d:PavilionDrawing){
  if(pavilion===undefined){check(seed===undefined,'selection');return;}
  check(fields(pavilion,4)&&pavilion.schema===1&&pavilion.approach&&d&&seed!==undefined&&count(seed,0,0xffffffff),'selection');
  const {approach:a}=pavilion,v=pavilion.design as PavilionDesign;
  const landing=a.foot.x-center.x,apothem=d.foot*Math.cos(Math.PI/8);
  check(fields(v,6)&&a.kind==='footway'&&!a.flags&&!a.grade&&range(a.half,.7,1.5)&&
    range(landing,6.1,6.6)&&Math.abs(a.foot.z-center.z)<.55&&
    Math.abs(center.x-foot.x-apothem)<.18&&Math.abs(center.z-foot.z-d.foot/2)<.24,'approach');
  const {forecourt}=pavilion;
  check(fields(forecourt,3)&&range(forecourt.radius,3,9)&&
    [forecourt.center,forecourt.end].every(p=>p&&range(p.x-center.x,14,26))&&
    range(center.z-forecourt.center.z,6,16)&&range(forecourt.end.z-center.z,6,16),'forecourt');
  const {base:b,frame:f,roof:r,hedge:h,border:g,trees:t}=v;
  check(fields(b,3)&&tuple(b.stone,2)&&tuple(b.floor,2)&&tuple(b.steps,7),'base');
  const [deck,lip]=b.floor,[n,start,run,half,first,drop,riser]=b.steps;
  const last=first-drop*(n-1);
  check(range(deck,.36,.72)&&range(b.stone[0],deck-.14,deck-.02)&&range(b.stone[1],b.stone[0],1)&&
    range(lip,deck-b.stone[0],.2)&&count(n,3,6)&&Math.abs(start-apothem)<.15&&range(run,.28,.65)&&
    range(start+n*run,landing-.7,landing-.15)&&range(half,.5,a.half)&&Math.abs(a.foot.z-center.z)<half&&
    range(drop,.08,.2)&&range(deck-first,.04,drop+.01)&&range(last,0,drop)&&range(riser,drop,.24),'steps');
  check(fields(r,7)&&range(r.soffit,4,5.2)&&range(r.eave,r.soffit+.1,r.soffit+.5)&&
    range(r.hip,r.eave+.06,r.eave+.6)&&range(r.peak,r.hip+1,11)&&count(r.courses,6,36)&&
    tuple(r.boss,3)&&range(r.boss[0],d.finial,.4)&&r.boss[1]<r.peak&&r.boss[1]>r.hip&&r.boss[2]>r.peak&&
    tuple(r.spire,3)&&range(r.spire[0],.02,r.boss[0])&&range(r.spire[1],r.peak,r.boss[2])&&
    range(r.spire[2],r.boss[2]+.1,r.peak+1.2)&&d.foot<d.hip&&d.hip<d.eave&&d.eave<landing-.5&&
    range(d.rib,.015,.15),'roof');
  check(fields(f,11)&&pair(f.post,deck-.1,r.eave)&&f.post[0]<=deck&&f.post[1]>=r.soffit&&
    range(d.columns,d.foot-.9,d.foot-d.collar)&&range(d.post,.05,.2)&&range(d.collar,d.post,.3)&&
    range(f.depth,.04,.2)&&Array.isArray(f.collars)&&count(f.collars.length,2,8)&&
    f.collars.every((y,i)=>range(y,(i?f.collars[i-1]:f.post[0])+f.depth,f.post[1])),'posts');
  check(tuple(f.stud,3)&&range(f.stud[0],.04,.16)&&range(f.stud[1],r.soffit-.25,r.soffit)&&
    range(f.stud[2],.01,.09)&&tuple(f.brace,4)&&range(f.brace[0],.2,.46)&&
    range(f.brace[1],deck+2,f.brace[2]-.2)&&f.brace[2]<=f.stud[1]&&range(f.brace[3],.01,.11)&&
    rod(f.lintel,deck+2,r.soffit)&&pair(f.lattice,f.lintel[0]-f.lintel[2],f.lintel[1]+f.lintel[2])&&
    f.lattice[0]<=f.lintel[0]+f.lintel[2]&&f.lattice[1]>=f.lintel[1]-f.lintel[2],'bracing');
  const span=2*d.columns*Math.sin(Math.PI/8);
  check(tuple(f.panel,4)&&range(f.panel[0],.12,.29)&&count(f.panel[1],1,6)&&
    (1-2*f.panel[0])*span>=2*half&&range(f.panel[2],f.lintel[0],f.lintel[1])&&range(f.panel[3],.01,.05)&&
    tuple(f.cross,4)&&count(f.cross[0],6,26)&&range(f.cross[1],deck,deck+.26)&&range(f.cross[2],.1,.45)&&
    range(f.cross[1]+(f.cross[0]-1)*f.cross[2],f.panel[2]-.4,f.panel[2])&&range(f.cross[3],.01,.05),'grille');
  check(rod(f.rails,deck,deck+1.35)&&pair(f.bars,f.rails[0]-f.rails[2],f.rails[1]+f.rails[2])&&
    f.bars[0]<=f.rails[0]+f.rails[2]&&f.bars[1]>=f.rails[1]-f.rails[2]&&
    count(d.lattice,4,32)&&count(d.balusters,4,32)&&range(d.slat,.006,span/(2*d.lattice))&&
    range(d.bar,.006,span/(2*d.balusters)),'rails');
  // Omit station zero on the stair axis. Keep a break in the clipped
  // hedge and a wider opening in the next ring of flower sprays.
  check(fields(h,4)&&count(h.count,20,48)&&tuple(h.width,2)&&range(h.width[1],.35,h.width[0])&&
    range(h.width[0],.45,1.1)&&pair(h.levels,-.1,1)&&h.levels[0]<=0&&h.levels[1]>=.35&&
    range(h.radius,d.foot+.45,landing-h.width[0])&&h.radius*Math.sin(2*Math.PI/h.count)>h.width[0]+.12,'hedge');
  check(fields(g,7)&&range(g.range,90,240)&&count(g.count,32,80)&&count(g.gap,2,5)&&
    range(g.radius,h.radius+h.width[0],7)&&tuple(g.fan,2)&&range(g.fan[0],.4,1.1)&&count(g.fan[1],5,16)&&
    g.radius*Math.sin(g.gap*2*Math.PI/g.count)-g.fan[0]>=.5&&tuple(g.spray,2)&&
    range(g.spray[0],0,.3)&&range(g.spray[1],.3,1)&&tuple(g.skip,2)&&count(g.skip[0],2,6)&&count(g.skip[1],0,g.skip[0]-1),'border');
  check(fields(t,8)&&count(t.seed,0,0xffffffff)&&count(t.count,8,20)&&range(t.lawn,16,24)&&range(t.border,28,40)&&
    tuple(t.radius,2)&&range(t.radius[0],t.lawn,t.border-2)&&range(t.radius[1],0,t.border-t.radius[0])&&
    tuple(t.height,2)&&range(t.height[0],8,16)&&range(t.height[1],0,20-t.height[0])&&
    count(t.form,0,2)&&range(t.setback,1.2,3),'planting');
  return v;
}
