import {count,fields,range,tuple} from '../design-checks.ts';

type Pair=[number,number];
type Triple=[number,number,number];
type Four=[number,number,number,number];
type Five=[...Four,number];
export interface ConcertDesign {
  deck:{height:number;base:Pair;lip:Pair;back:number};
  canopy:{spring:number;bays:number;rib:Pair;bands:number[];rail:Pair;lights:Five};
  stays:{count:number;first:Pair;step:Pair;foot:number;radius:number};
  stacks:{at:number;levels:Pair;straps:Five};
  steps:{count:number;front:number;width:Pair;tread:number;levels:Triple};
  bank:{range:Pair;spacing:Pair;skip:number;wave:Triple;fern:Triple;pool:Five;pad:Triple;bud:Four};
  palms:{offset:Pair;setback:number;gap:number;clear:number;height:Pair;cycle:Pair[]};
}
export interface ConcertDrawing {
  angle:number;width:number;flare:number;back:number;depth:number;bow:number;rise:number;pitch:number;
  lip:number;arch:number;panels:number;brace:number;rim:number;speaker:number;radius:number;
}
interface Point {x:number;z:number}
interface Way {way:number;kind:string;flags:number;grade:number;half:number;publicFoot?:boolean;foot:Point}
interface Garden {
  stage:{center:Point;skew:number;concert?:{schema:number;lake:number;shore:Way;avenues:Way[];design:unknown}};
  lakes:unknown[];valley:{center:Point;end?:Point;radius:number};avenue:{north:number;south:number};
}
function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid concert '+part);
}

export function readConcert({stage:{concert,center,skew},lakes,valley,avenue}:Garden,
  d:ConcertDrawing,ways:number[],interval:number){
  if(concert===undefined)return;
  check(fields(concert,5)&&concert.schema===1&&count(concert.lake,0,lakes.length-1)&&d,'selection');
  const {shore,avenues}=concert,v=concert.design as ConcertDesign;
  check(shore?.kind==='footway'&&shore.grade===0&&shore.flags===0&&range(shore.half,.7,2)&&
    range(center.x-shore.foot.x,16,23)&&Math.abs(shore.foot.z-center.z)<4&&Math.abs(skew)<=.22,'shore');
  check(Array.isArray(avenues)&&count(ways.length,1,16)&&avenues.length===ways.length&&new Set(ways).size===ways.length&&
    avenues.every((row,i)=>row.way===ways[i]&&row.kind==='service'&&row.grade===0&&row.flags===20&&
      row.publicFoot===true&&range(row.half,1.5,3))&&range(interval,7,20),'avenues');
  check(valley.end&&range(valley.radius,15,26)&&Math.abs(valley.center.x-center.x)<6&&
    range(valley.center.z-center.z,16,24)&&range(valley.end.z-valley.center.z,120,180)&&
    Math.abs(valley.end.x-valley.center.x)<18&&Math.abs(avenue.north-valley.center.z)<5&&
    range(avenue.south-valley.end.z,0,30),'audience lawn');
  check(fields(v,7),'design');
  const {deck:k,canopy:c,stays:s,stacks:a,steps:t,bank:b,palms:p}=v;
  check(fields(k,4)&&tuple(k.base,2)&&tuple(k.lip,2)&&range(k.base[0],.7,1.3)&&range(k.base[1],k.base[0],2)&&
    range(k.lip[0],k.base[0],k.base[0]+.2)&&range(k.lip[1],k.lip[0]-k.base[0],.35)&&
    range(k.back,k.base[0],k.lip[0])&&range(k.height,9,17),'platform');
  const floor=k.base[0];
  check(fields(c,6)&&range(d.angle,1,1.55)&&range(d.width,6,10)&&range(d.flare,2,16-d.width)&&
    range(d.back,6,10)&&range(d.depth,12,18)&&range(d.bow,1,14+d.back-d.depth)&&
    range(d.rise,4,8)&&range(d.pitch,2,7)&&range(d.lip,.2,2)&&range(d.arch,.4,2.5)&&
    range(k.height,d.rise+d.pitch+d.lip-.001,d.rise+d.pitch+d.lip+1.6)&&
    range(c.spring,k.back,k.lip[0]+.15)&&count(c.bays,6,20)&&count(d.panels,12,64)&&
    tuple(c.rib,2)&&count(c.rib[0],2,8)&&d.panels%c.rib[0]===0&&range(c.rib[1],.04,.24)&&
    range(d.brace,.03,.18)&&range(d.rim,d.brace,.35),'shell');
  check(Array.isArray(c.bands)&&count(c.bands.length,1,5)&&c.bands.every((j,i)=>count(j,1,c.bays-1)&&(!i||j>c.bands[i-1]))&&
    tuple(c.rail,2)&&range(c.rail[0],.06,.3)&&range(c.rail[1],.03,c.rail[0])&&tuple(c.lights,5)&&
    c.bands.includes(c.lights[0])&&count(c.lights[1],2,8)&&range(c.lights[2],.08,.36)&&
    range(c.lights[3],c.rail[0]+.1,.9)&&range(c.lights[4],c.rail[0]-c.rail[1],c.rail[0]+c.rail[1]),'lighting');
  check(fields(s,5)&&count(s.count,3,12)&&tuple(s.first,2)&&tuple(s.step,2)&&range(s.foot,floor-.15,floor+.05)&&
    range(s.first[0],4,9)&&range(s.first[1],-8,-3)&&range(s.step[0],0,1.5)&&range(s.step[1],1,5)&&
    s.first[0]+(s.count-1)*s.step[0]<=11&&range(s.first[1]+(s.count-1)*s.step[1],3,8)&&range(s.radius,.06,.25),'stays');
  check(fields(a,3)&&range(a.at,1,6)&&range(d.speaker,7,11)&&range(d.radius,.25,.65)&&tuple(a.levels,2)&&
    range(a.levels[0],floor-.1,floor+.1)&&range(a.levels[1],3,5)&&tuple(a.straps,5),'stacks');
  const [n,r,first,step,depth]=a.straps;
  check(count(n,2,7)&&range(r,d.radius,d.radius+.1)&&range(depth,.03,.16)&&range(step,depth+.1,1.5)&&
    first>=a.levels[0]&&first+(n-1)*step+depth<=a.levels[1],'straps');
  check(fields(t,5)&&count(t.count,1,5)&&tuple(t.width,2)&&tuple(t.levels,3)&&range(t.front,-5,-1)&&
    range(t.width[0],4,d.speaker-d.radius)&&range(t.width[1],0,1.5)&&t.width[0]-(t.count-1)*t.width[1]>=2&&
    range(t.tread,.7,2)&&t.front-t.count*t.tread>=-d.back&&range(t.levels[1],.15,.45)&&
    range(t.levels[2],t.levels[1],.6)&&range(t.levels[0],floor+.1,floor+t.levels[2]),'risers');
  checkBank(b);
  check(fields(p,6)&&tuple(p.offset,2)&&range(p.offset[0],4,6)&&range(p.offset[1],0,2)&&
    range(p.setback,1,2.5)&&range(p.gap,4,8)&&range(p.clear,p.gap,10)&&tuple(p.height,2)&&
    range(p.height[0],7,16)&&range(p.height[1],0,22-p.height[0])&&Array.isArray(p.cycle)&&
    count(p.cycle.length,1,16)&&p.cycle.every(row=>tuple(row,2)&&Math.abs(row[0])<=.75&&
      (row[1]===0||range(row[1],.7,24/(p.height[0]+p.height[1]))))&&p.cycle.some(row=>row[1]>0),'palms');
  return v;
}

export function checkBank(b:ConcertDesign['bank']){
  check(fields(b,8)&&tuple(b.range,2)&&range(b.range[1],50,140)&&range(b.range[0],b.range[1]+20,240)&&
    tuple(b.spacing,2)&&range(b.spacing[1],.75,3)&&range(b.spacing[0],.15,b.spacing[1])&&count(b.skip,2,9)&&
    tuple(b.wave,3)&&range(b.wave[0],.1,2)&&range(b.wave[1],.1,2)&&range(b.wave[2],-.8,.8)&&
    tuple(b.fern,3)&&range(b.fern[0],-.2,.05)&&range(b.fern[1],.35,1)&&count(b.fern[2],4,12),'bank');
  check(tuple(b.pool,5)&&count(b.pool[0],2,8)&&range(b.pool[1],2,8)&&range(b.pool[2],.6,3)&&
    range(b.pool[3],0,1)&&range(b.pool[4],.5,4)&&tuple(b.pad,3)&&range(b.pad[0],.24,.6)&&
    count(b.pad[1],6,14)&&range(b.pad[2],.01,.05)&&tuple(b.bud,4)&&range(b.bud[0],.5,b.pool[1])&&
    range(b.bud[1],0,b.pad[2])&&range(b.bud[2],.12,b.pad[0])&&count(b.bud[3],4,12),'lilies');
}
