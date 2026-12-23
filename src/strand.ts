import {count,fields,range,tuple} from './design-checks.ts';
import {distance2} from './city-shapes.ts';

type P={x:number;z:number};
type Pair=[number,number];
type Triple=[number,number,number];
type Four=[number,number,number,number];
type Five=[number,number,number,number,number];
type Patch=[Pair,Pair,Pair,Pair];

export interface Marine {
  sand:{skew:number;lip:Five;wet:[...Five,number,number];bands:Triple;toe:number;foam:Four;breaker:Four;spray:Patch;shell:Patch};
  granite:{crest:Pair;pace:Triple;inner:Four;outer:Four;chance:number;taper:Five};
  formation:{jitter:Pair;swing:number;heading:number;reverse:number};
  sail:{hull:Triple;deck:Triple;cabin:Four;jib:Four;boom:Five;batten:Triple;lamp:Four};
  hull:{stern:Triple;sides:Pair;shoulder:Pair;bow:Pair;flare:Pair;keel:number;foredeck:number};
  bridge:{house:Four;wings:Four;cap:Triple;stack:Five;aerial:Four;yard:Triple;windows:Five};
  tanker:{deck:Pair;stripe:number;aft:number;pipe:Four;hatches:number[];covers:Triple;derricks:number[];posts:Pair;jib:Four};
  cargo:{aft:Pair;stripe:number;hold:Triple;boxes:Four};
  rig:{fore:Five;aft:Five;stay:Four;lights:number[];rail:number};
}
interface Drawing {
  height:number;rise:number;side:number;stern:number;bow:number;beam:number;mast:number;heightOfMast:number;
  jib:number;peak:number;scale:number;variation:number;freighter:number;width:number;hold:number;spacing:number;
}
function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid shore '+part);
}
const sizes=(v:number[],n:number,max:number)=>tuple(v,n)&&v.every(x=>x>0&&x<=max);
const row=(v:number[],lo:number,hi:number)=>Array.isArray(v)&&count(v.length,1,12)&&
  v.every((x,i)=>range(x,lo,hi)&&(!i||x>v[i-1]));

export function readMarine(input:unknown,inland:number){
  const m=input as Marine;
  check(fields(m,9),'profile');
  const {sand:s,granite:g,formation:f}=m;
  const patch=(q:Patch)=>Array.isArray(q)&&q.length===4&&q.every(v=>tuple(v,2)&&range(v[0],-.4,.4)&&range(v[1],-.2,1));
  check(fields(s,9)&&range(s.skew,-2,2)&&sizes(s.lip,5,4)&&sizes(s.wet,7,8)&&sizes(s.bands,3,6)&&
    range(s.toe,.01,.2)&&sizes(s.foam,4,1)&&s.foam[0]+s.foam[1]<1&&s.foam[2]+s.foam[3]<.5&&
    sizes(s.breaker,4,.5)&&patch(s.spray)&&patch(s.shell),'sand');
  const [lip,a,,b]=s.lip,[wet,c,,e,,h]=s.wet;
  check(lip>a+b&&wet-c-e-h>s.bands[0]&&s.bands[1]<s.bands[2]&&wet+c+e+h+s.bands[2]<inland,'tide bands');
  const layer=(v:Four)=>sizes(v,4,3)&&v[0]+v[1]<=4&&v[2]+v[3]<=2;
  check(fields(g,6)&&tuple(g.crest,2)&&range(g.crest[0],-.026,-.005)&&range(g.crest[1],.43,1)&&
    sizes(g.pace,3,4)&&g.pace[1]>=.7&&layer(g.inner)&&layer(g.outer)&&g.inner[0]<g.outer[0]&&
    range(g.chance,0,1)&&sizes(g.taper,5,1)&&g.taper[0]+g.taper[1]<=1&&g.taper[2]+g.taper[3]<=1,'granite');
  check(fields(f,4)&&tuple(f.jitter,2)&&range(f.jitter[0],.05,.8)&&range(f.jitter[1],0,.95-f.jitter[0])&&
    range(f.swing,0,Math.PI)&&range(f.heading,-Math.PI,Math.PI)&&range(f.reverse,0,1),'formation');
  return m;
}

// Section heights are measured up from the water, except the sailboat
// deck and rig, which use the same local grade as the shore drawing.
export function checkVessels(m:Marine,d:Drawing){
  const {sail:s,hull:h,bridge:b,tanker:t,cargo:c,rig:r}=m;
  check(range(d.side,.3,1)&&range(d.height,.35,1)&&range(d.rise,.1,1)&&m.granite.taper[4]<d.height,'rock section');
  check(fields(s,7)&&sizes(s.hull,3,2)&&s.hull[0]<d.beam&&range(s.hull[1],d.mast,d.bow-.5)&&s.hull[2]<1&&
    tuple(s.deck,3)&&range(s.deck[0],-.25,0)&&range(s.deck[1],.1,.6)&&range(s.deck[2],s.deck[1]+.05,.85)&&
    tuple(s.cabin,4)&&range(s.cabin[1],1,4)&&range(s.cabin[2],.5,2*d.beam)&&range(s.cabin[3],s.deck[2]+.1,1.5)&&
    s.cabin[0]-s.cabin[1]/2>-d.stern&&s.cabin[0]+s.cabin[1]/2<d.bow&&d.stern<=6&&d.bow<=7,'sailboat');
  check(sizes(s.jib,4,8)&&s.jib[0]>d.mast&&s.jib[0]<s.jib[2]&&s.jib[2]<d.bow&&s.jib[3]>s.deck[2]&&
    s.jib[1]>s.cabin[3]&&s.jib[1]<d.jib&&tuple(s.boom,5)&&tuple(s.batten,3)&&
    range(s.boom[0],-d.stern,-1)&&range(s.boom[1],0,d.beam)&&range(s.boom[2],s.cabin[3],3)&&
    range(s.boom[3],s.cabin[3],3)&&range(s.boom[4],.03,.15)&&range(s.batten[0],s.boom[0],0)&&
    range(s.batten[1],0,d.beam)&&range(s.batten[2],Math.max(s.boom[2],s.boom[3]),d.peak)&&
    sizes(s.lamp,4,16)&&s.lamp[0]<d.mast&&d.mast<s.lamp[1]&&s.lamp[2]<d.heightOfMast&&
    d.heightOfMast<s.lamp[3]&&s.lamp[3]-s.lamp[2]<=.8,'sails or mast');
  check(fields(h,7)&&tuple(h.stern,3)&&tuple(h.sides,2)&&sizes(h.shoulder,2,16)&&sizes(h.bow,2,12)&&
    sizes(h.flare,2,1)&&range(h.flare[0],.65,.95)&&h.flare[0]<h.flare[1]&&h.flare[1]<1&&
    range(h.stern[0],-17,-13)&&range(h.stern[1],.2,2)&&range(h.stern[2],.4,.95)&&
    range(h.sides[0],h.stern[0]+1,-9)&&range(h.sides[1],6,11)&&range(h.shoulder[0],h.sides[1]+1,15)&&
    h.shoulder[1]<1&&h.bow[0]+h.bow[1]*h.flare[0]>h.shoulder[0]&&
    range(h.keel,-.5,-.05)&&range(h.foredeck,.2,1)&&range(d.hold,1.8,3.5)&&range(d.width,d.hold,4),'hull');
  const stern=h.stern[0]-h.stern[1],bow=h.bow[0]+h.bow[1];
  check(range(d.scale+d.variation,.2,2)&&bow<=19&&fields(b,7)&&sizes(b.house,4,5)&&b.house[0]>=2&&b.house[1]<=2*d.hold&&b.house[2]>=2&&
    sizes(b.wings,4,4)&&b.wings[1]<=b.house[0]&&range(b.wings[2],2,2.4)&&sizes(b.cap,3,4)&&
    b.cap[0]>=b.wings[1]&&range(b.cap[1],b.wings[2],2.5)&&range(b.cap[2],b.wings[3]+.1,1.5)&&
    tuple(b.stack,5)&&range(b.stack[1],.5,2)&&range(b.stack[2],.5,d.hold)&&b.stack[0]-b.stack[1]/2>stern&&
    range(b.stack[3],0,.4)&&range(b.stack[4],b.stack[3]+.1,1.5),'bridge');
  check(sizes(b.aerial,4,4)&&range(b.aerial[1],b.cap[2]-.1,b.cap[2])&&sizes(b.yard,3,3)&&
    range(b.yard[1],b.cap[2],b.aerial[2])&&tuple(b.windows,5)&&range(b.windows[0],-1,0)&&
    range(b.windows[1],0,1)&&range(b.windows[2],1,1.3)&&range(b.windows[3],0,b.wings[3])&&
    range(b.windows[4],.05,.25),'bridge rig');
  const aft=(x:number)=>x-b.house[0]/2>b.stack[0]+b.stack[1]/2&&x<=-5;
  check(fields(t,9)&&sizes(t.deck,2,3)&&range(t.stripe,.1,t.deck[0]-.2)&&Number.isFinite(t.aft)&&aft(t.aft)&&
    tuple(t.pipe,4)&&range(t.pipe[1],8,24)&&range(t.pipe[2],.2,d.width)&&range(t.pipe[3],.1,1)&&
    t.pipe[0]-t.pipe[1]/2>t.aft+b.house[0]/2&&t.pipe[0]+t.pipe[1]/2<h.shoulder[0]&&
    sizes(t.covers,3,2)&&t.covers[2]>t.pipe[3]&&row(t.hatches,t.aft+(b.house[0]+t.covers[0])/2,h.sides[1])&&
    row(t.derricks,t.aft+b.house[0]/2,h.sides[1])&&sizes(t.posts,2,4)&&sizes(t.jib,4,5)&&
    t.posts[1]<.4&&t.jib[3]<.4&&t.jib[0]<=t.posts[0]&&t.jib[2]>t.posts[0]&&t.derricks.at(-1)!+t.jib[1]<bow,'tanker');
  check(fields(c,4)&&tuple(c.aft,2)&&aft(c.aft[0])&&c.aft[1]>=0&&aft(c.aft[0]+c.aft[1])&&
    range(c.stripe,.1,d.freighter-.2)&&sizes(c.hold,3,16)&&range(c.hold[0],6,h.shoulder[0])&&
    range(c.hold[1],b.house[0]/2,4)&&range(c.hold[2],1.5,4)&&sizes(c.boxes,4,3)&&
    c.boxes[0]<.5&&c.boxes[1]<.5&&c.boxes[2]/2<=c.boxes[3]&&c.boxes[2]/2+c.boxes[3]<=d.hold,'cargo hold');
  const mast=(v:Five,lo:number,hi:number)=>tuple(v,5)&&range(v[0],lo,hi)&&range(v[1],0,1)&&
    range(v[2],v[1]+.5,5)&&range(v[3],.04,.2)&&range(v[4],v[3],.4);
  check(fields(r,5)&&mast(r.fore,h.shoulder[0],bow)&&mast(r.aft,stern,b.stack[0])&&
    sizes(r.stay,4,21)&&range(r.stay[0],h.shoulder[0],bow)&&r.stay[2]>bow&&r.stay[1]<h.foredeck&&
    r.stay[3]<.2&&row(r.lights,h.sides[0]/d.spacing,h.sides[1]/d.spacing)&&range(r.rail,.03,.3),'navigation lights');
}

interface Site {
  beach:{from:P&{index:number};to:P&{index:number};reaches:number[][];step:number};
  anchorage:{
    channel:{start:P&{index:number};end:P;half:number};frontage:number[];sailboat:{center:P;angle:number};
    east:number;run:number;rows:{spacing:number;depth:number;spread:number;sail:boolean}[];ships:P[];
  };
  jetty:{line:P[];cross:P[];head:number;half:number};
}
interface Vessel {q:P;angle?:number;row?:number;index?:number}

function outdoorRandom(seed:number){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export const scatter=(i:number,j:number)=>outdoorRandom(Math.imul(i,73856093)^Math.imul(j,19349663));

// Project along the beach axis: the eastmost rows can extend past the
// first vertex in x. Require open water beyond every crossing of the ray.
function offshore(p:P,r:P[],out:P,margin:number){
  let crossed=false;
  for(let i=1;i<r.length;i++){
    const a=r[i-1],b=r[i];
    const u=(p.x-a.x)*out.z-(p.z-a.z)*out.x,v=(p.x-b.x)*out.z-(p.z-b.z)*out.x;
    const crosses=(u>0)!==(v>0);
    if(crosses){
      const t=u/(u-v);
      if((p.x-a.x-(b.x-a.x)*t)*out.x+(p.z-a.z-(b.z-a.z)*t)*out.z<=0)return false;
      crossed=true;
    }
    if((crosses||Math.min(Math.abs(u),Math.abs(v))<=margin)&&distance2(p,a,b)<=margin*margin)return false;
  }
  return crossed;
}

// Resolve rows from the complete shore once, never from a clipped window.
// A channel excludes station centres; the deck needs actual hull clearance.
export function moorings({beach,anchorage,jetty}:Site,m:Marine,r:P[],first:number,strict:boolean){
  const {from,to}=beach,{channel,frontage,sailboat:boat,rows,ships,east,run}=anchorage;
  const {jitter,swing}=m.formation;
  const dx=to.x-from.x,dz=to.z-from.z,n=Math.hypot(dx,dz),seaward={x:dz/n,z:-dx/n};
  const at=(i:number)=>r[i-first];
  if(strict){
    const inside=(i:number)=>count(i,first,first+r.length-1);
    check(dx<0&&[from,to,channel.start].every(p=>inside(p.index)&&p.x===at(p.index).x&&p.z===at(p.index).z)&&
      count(frontage.length,2,128)&&frontage.every((v,i)=>inside(v)&&(!i||v>frontage[i-1]&&at(v).x<at(frontage[i-1]).x)),
      'stations');
    let rocks=0;
    check(range(beach.step,1,10)&&count(beach.reaches.length,1,128)&&beach.reaches.every((row,i)=>{
      if(!count(row.length,2,3)||!row.every((v,j)=>inside(v)&&(!j||v>row[j-1]))||
        i&&row[0]<beach.reaches[i-1].at(-1)!)return false;
      if(row.length===3){
        if(row[2]-row[1]<2)return false;
        for(let j=row[1];j<row[2];j++)rocks+=Math.ceil(Math.hypot(at(j).x-at(j+1).x,at(j).z-at(j+1).z)/m.granite.pace[1]);
      }
      return rocks<=8192;
    }),'reaches');
    const tip=jetty.cross[1];
    check(range(channel.half,1,500)&&Math.hypot(channel.end.x-tip.x,channel.end.z-tip.z)<=1&&
      jetty.cross.every(q=>distance2(q,channel.start,channel.end)<(channel.half-jetty.head)**2)&&
      jetty.line.every(q=>distance2(q,channel.start,channel.end)<(channel.half-jetty.half)**2)&&
      channel.half>Math.max(jetty.head,jetty.half),'pier channel');
    check(Number.isFinite(boat.angle)&&Number.isFinite(east)&&count(ships.length,0,64)&&count(rows.length,0,12)&&range(run,1,20000)&&
      rows.every(o=>count(o.spacing,20,2000)&&range(o.depth,1,500)&&range(o.spread,0,500)&&typeof o.sail==='boolean')&&
      rows.reduce((sum,o)=>sum+Math.ceil(run/o.spacing),0)<=512,'rows');
  }
  const fleet:Vessel[]=[];
  function add(v:Vessel){
    const {q,angle}=v;
    if(distance2(q,channel.start,channel.end)<channel.half**2){
      check(!strict||v.row,'fixed mooring in channel');
      return;
    }
    if(strict){
      // Stay up to 21 m at 2× scale; sailboat bow up to 7 m.
      const radius=angle===undefined?43:9;
      const clear=(path:P[],width:number)=>path.every((b,i)=>!i||distance2(q,path[i-1],b)>(radius+width)**2);
      check(offshore(q,r,seaward,radius)&&clear(jetty.line,jetty.half)&&clear(jetty.cross,jetty.head),'offshore clearance');
    }
    fleet.push(v);
  }
  add({q:boat.center,angle:boat.angle});
  const west=at(frontage.at(-1)!).x,limit=at(frontage[0]).x;
  for(const {spacing,depth,spread,sail} of rows){
    let j=1;
    for(let i=0;i*spacing<run;i++){
      const random=scatter(i,spacing),x=east-spacing*(i+jitter[0]+jitter[1]*random());
      if(x<west)break;
      if(x>limit)continue;
      while(j<frontage.length-1&&at(frontage[j]).x>x)j++;
      const a=at(frontage[j-1]),b=at(frontage[j]),t=(a.x-x)/(a.x-b.x),d=depth+random()*spread;
      const q={x:a.x+(b.x-a.x)*t+seaward.x*d,z:a.z+(b.z-a.z)*t+seaward.z*d};
      add({q,row:spacing,index:i,angle:sail?(random()-.5)*swing:undefined});
    }
  }
  for(const q of ships)add({q});
  return {fleet,seaward};
}
