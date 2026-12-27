import {count,fields,range,tuple} from '../design-checks.ts';

type Point={x:number;z:number};
type Pair=[number,number];
type Triple=[number,number,number];
type Trace={foot:Point&{count:number};steps:number[]};
type Outline=Trace&{height:number};
type Way=Trace&{way:number;kind:string;half:number;grade:number;flags:number};
type Wing={end:number;half:number;eave:number;bays:number;gable?:{portalHalf:number;sideBays:1|2}};
interface Fountain {
  origin:Point;rim:[radius:number,wall:number,lip:number,inside:number,paint:number];
  terrace:[end:number,paint:number][];shaft:[foot:number,neck:number,top:number,paint:number];
  tiers:[radius:number,level:number,paint:number,water:number][];
  lamps:{bases:Pair[];branches:[offset:number,level:number][];paint:number};
  posts:number;rails:number[];jets:{count:number;start:number;reach:number;arcs:number[];paint:number};
}
export interface Conservatory {
  schema:1;frame:string;walk:string;credit:string;origin:Point;angle:number;
  fit:{cross:Way;aisle:Way;steps:Way;loop:Way;approach:Way;lawn:Outline;water:Outline};
  metal:{iron:number;cream:number;bronze:number};
  lantern:{half:number;sill:number;seat:number;eave:number;ridge:number;post:number;
    bars:[x:number,low:number,high:number][];rose:Triple;glass:Triple};
  arch:{profile:[offset:number,drop:number][];ties:number[];band:number};
  roof:{section:Pair[];trusses:number[];strut:number;fan:Pair;glass:Triple};
  ranges:{aisle:Wing;cross:Wing};clearings:Triple[];plants:[x:number,z:number,scale:number,form:number][];
  beds:{start:Pair;pitch:number;count:number;flowers:number;paint:Pair;blooms:number[]};
  fountain:Fountain;
}

function reject(why:string):never{throw Error('Invalid conservatory '+why);}
const list=<T>(a:T[],min:number,max:number,test:(v:T,i:number)=>boolean)=>
  Array.isArray(a)&&count(a.length,min,max)&&a.every(test);
const paint=(v:number)=>count(v,0,0xffffff);
const glass=(v:Triple)=>tuple(v,3)&&v.every(paint);
const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);
const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

// Complete directed traces, including the closing link of the circular walk.
function fit({fit:f,origin:o,angle,ranges,fountain}:Conservatory){
  const ways=new Set<number>();
  function trace(t:Trace,min:number,max:number){
    if(!fields(t.foot,3)||!range(t.foot.x,-40000,40000)||!range(t.foot.z,-40000,40000)||
      !count(t.foot.count,min,max)||!tuple(t.steps,2*t.foot.count-2)||!t.steps.every(n=>count(n,-10000,10000)))
      reject('trace');
    let x=Math.round(t.foot.x*100),z=Math.round(t.foot.z*100);
    const points:Point[]=[t.foot];
    for(let i=0;i<t.steps.length;i+=2){
      if(!t.steps[i]&&!t.steps[i+1])reject('zero step');
      x+=t.steps[i];z+=t.steps[i+1];
      points.push({x:x/100,z:z/100});
    }
    if(points.some(p=>!range(p.x,-40000,40000)||!range(p.z,-40000,40000)||distance(p,o)>160))reject('bounds');
    return points;
  }
  function way(w:Way,kind:string,min:number,max=min){
    if(!fields(w,7)||!count(w.way,1,0xffffffff)||ways.has(w.way)||w.kind!==kind||w.flags!==0||w.grade!==0||
      !range(w.half,.65,2.5))reject('way');
    ways.add(w.way);
    return trace(w,min,max);
  }
  const c=Math.cos(angle),s=Math.sin(angle);
  function axis(w:Way,r:Wing,across:boolean){
    const [a,b,d]=way(w,'footway',3),portalHalf=r.gable?.portalHalf??r.half/3;
    if(!same(b,o))reject('crossing');
    for(const p of [a,d]){
      const x=(p.x-o.x)*c+(p.z-o.z)*s,z=(p.z-o.z)*c-(p.x-o.x)*s;
      const run=(across?-x:z)*(p===a?-1:1),drift=Math.abs(across?z:x);
      if(run<r.end+1)reject('portal');
      // New openings clear the visitor even at the path edge, past the
      // far corner of each .31 m post. Retain the original three-bay fit.
      const slope=drift/run;
      const width=r.gable?(r.end+.155)*slope+(w.half+.36)*Math.hypot(1,slope)+.155:drift*r.end/run+w.half+.3;
      if(width>portalHalf)reject('portal');
    }
    return d;
  }
  if(!fields(f,7)||!fields(f.lawn,3)||f.lawn.height!==0||!fields(f.water,3)||f.water.height!==0)reject('grounds');
  trace(f.lawn,4,96);
  const water=trace(f.water,8,48),pool=fountain.origin;
  axis(f.cross,ranges.cross,true);
  const end=axis(f.aisle,ranges.aisle,false),steps=way(f.steps,'steps',2,12),loop=way(f.loop,'footway',9,48);
  const approach=way(f.approach,'pedestrian',2,16);
  if(!same(end,steps[0])||!loop.some(p=>same(p,steps.at(-1)!))||!same(loop[0],loop.at(-1)!)||
    !same(loop[0],approach[0])||same(steps.at(-1)!,loop[0]))reject('join');
  if(water.some(p=>Math.abs(distance(p,pool)-fountain.rim[1])>.2)||
    loop.some(p=>!range(distance(p,pool),fountain.rim[2]+f.loop.half+1,fountain.terrace.at(-1)![0]+.25))||
    Math.abs((pool.x-o.x)*c+(pool.z-o.z)*s)>.6||!range((pool.z-o.z)*c-(pool.x-o.x)*s,ranges.aisle.end+18,96))
    reject('basin fit');
}

function hall({lantern:l,arch:a,roof:r,ranges}:Conservatory){
  if(!fields(l,9)||!range(l.half,7,12)||!range(l.sill,6,9)||!range(l.seat,l.sill+2,14)||
    !range(l.eave,l.seat+1,18)||!range(l.ridge,l.eave+2,24)||!range(l.post,l.eave,l.eave+.2)||!glass(l.glass)||
    !tuple(l.rose,3)||!range(l.rose[0],1,l.half*.6)||!range(l.rose[1],1,l.ridge-l.eave)||!count(l.rose[2],3,16)||
    !list(l.bars,4,20,(b,i)=>tuple(b,3)&&range(b[0],(i?l.bars[i-1][0]:0)+.35,l.half)&&
      Math.abs(b[1]-l.seat+(l.seat-l.sill)*b[0]/l.half)<.12&&Math.abs(b[2]-l.ridge+(l.ridge-l.eave)*b[0]/l.half)<.12)||
    l.bars.at(-1)![0]!==l.half)reject('lantern');
  if(!fields(a,3)||!range(a.band,.04,.15)||!list(a.profile,3,16,(p,i)=>tuple(p,2)&&
      (i?p[0]>=a.profile[i-1][0]+.001&&p[1]>a.profile[i-1][1]:p[0]===0&&range(p[1],-.45,-.2)))||
    a.profile.at(-1)![0]!==.5||a.profile.at(-1)![1]!==0||
    !list(a.ties,0,8,(n,i)=>count(n,i?a.ties[i-1]+1:1,a.profile.length-2)))reject('arch');
  if(!fields(r,5)||!glass(r.glass)||!list(r.section,3,14,(p,i)=>tuple(p,2)&&
      (i?p[0]>=r.section[i-1][0]+.03&&p[1]<r.section[i-1][1]:p[0]===0&&range(p[1],5.5,9)))||
    !range(r.section.at(-1)![0],8,12)||r.section.at(-1)![1]!==0||!range(r.strut,5,r.section[0][1])||
    !tuple(r.fan,2)||!count(r.fan[0],2,12)||!range(r.fan[1],2,5)||
    !list(r.trusses,1,7,(n,i)=>range(n,i?r.trusses[i-1]+.1:.1,1))||r.trusses.at(-1)!==1)reject('roof');
  if(!fields(ranges,2))reject('ranges');
  const {aisle,cross}=ranges;
  function pair(w:Wing,seat:number){
    const g=w?.gable;
    if(!fields(w,g===undefined?4:5)||!range(w.half,7,13)||!range(w.end,17,36)||!range(w.eave,4,7)||!count(w.bays,2,10)||
      !range((w.end-seat)/w.bays,2.4,5)||w.eave+w.half*a.profile[0][1]<1.4)reject('range');
    if(g!==undefined&&(!fields(g,2)||!range(g.portalHalf,2,4)||!count(g.sideBays,1,2)||
      !range((w.half-g.portalHalf)/g.sideBays,2.4,7)||w.eave-.22+2*g.portalHalf*a.profile[0][1]<2.4))reject('gable');
    // Two wings, two sides each. Count repeated members at the closest detail.
    const gableArches=1+2*(g?.sideBays??1);
    const arches=2*w.bays+gableArches+2*r.trusses.length;
    return 4*(arches*(a.profile.length-1+a.ties.length)+(r.section.length-1)*(4+3*w.bays));
  }
  const work=pair(aisle,l.half)+pair(cross,aisle.half);
  const peak=(w:Wing)=>w.eave+w.half/r.section.at(-1)![0]*r.section[0][1];
  if(Math.abs(peak(aisle)-l.seat)>.5||!range(peak(cross),l.sill,l.eave)||
    !range(aisle.half-l.half,0,3)||!range(l.half-cross.half,0,3))reject('roof seat');
  return work;
}

function basin(f:Fountain){
  if(!fields(f,9)||!point(f.origin)||!tuple(f.rim,5)||!tuple(f.shaft,4))reject('basin');
  const [r,wall,lip,inside,colour]=f.rim,[base,neck,top,tint]=f.shaft,{lamps,posts,jets}=f;
  if(!range(r,4,7)||!range(wall,r,r+.2)||!range(lip,wall,wall+.2)||!range(inside,r-.2,r)||!paint(colour)||
    !range(base,.4,.85)||!range(neck,.12,base-.1)||!range(top,2,5)||!paint(tint)||
    !list(f.terrace,1,6,(t,i)=>tuple(t,2)&&range(t[0],(i?f.terrace[i-1][0]:lip)+.1,16)&&paint(t[1]))||
    !list(f.tiers,1,5,(t,i)=>tuple(t,4)&&range(t[0],base,(i?f.tiers[i-1][0]:r)-.1)&&
      range(t[1],i?f.tiers[i-1][1]+.5:.7,top)&&paint(t[2])&&paint(t[3])))reject('courses');
  if(!fields(lamps,3)||!paint(lamps.paint)||!list(lamps.bases,0,6,(p,i)=>tuple(p,2)&&
      range(Math.hypot(...p),lip+1,f.terrace.at(-1)![0]-.5)&&
      lamps.bases.every((q,j)=>j>=i||Math.hypot(p[0]-q[0],p[1]-q[1])>=1.5))||
    !list(lamps.branches,1,5,(p,i)=>tuple(p,2)&&range(p[0],i?lamps.branches[i-1][0]+.32:-.8,.8)&&range(p[1],3.2,3.9))||
    !lamps.branches.some(([x,y])=>x===0&&y>=3.75))reject('lamps');
  if(!count(posts,64,192)||posts%4||!list(f.rails,1,4,(y,i)=>range(y,i?f.rails[i-1]+.05:.34,.67))||
    !fields(jets,5)||!count(jets.count,4,32)||!range(jets.start,base+.1,2)||!range(jets.reach,1,inside-jets.start)||
    !list(jets.arcs,1,8,v=>range(v,1,10))||!paint(jets.paint))reject('rail or jet');
  return posts*(1+f.rails.length)+10*jets.count+64*f.terrace.length;
}

export function readConservatory(input:unknown,frame:string,walk:string):Conservatory{
  const p=input as Conservatory;
  if(!fields(p,16)||p.schema!==1||p.frame!==frame||p.walk!==walk||p.credit!=='© OpenStreetMap contributors · ODbL 1.0'||
    !point(p.origin)||!range(p.angle,-Math.PI,Math.PI)||!fields(p.metal,3)||
    ![p.metal.iron,p.metal.cream,p.metal.bronze].every(paint))reject('selection');
  const work=hall(p)+basin(p.fountain),b=p.beds;
  if(!list(p.clearings,1,8,t=>tuple(t,3)&&Math.hypot(t[0],t[1])<=100&&range(t[2],2,50))||
    !list(p.plants,0,96,t=>tuple(t,4)&&Math.hypot(t[0],t[1])<=100&&range(t[2],.25,2)&&count(t[3],7,8))||
    !fields(b,6)||!tuple(b.start,2)||!range(b.start[0],3,12)||!range(b.start[1],p.ranges.aisle.end+1,40)||
    !range(b.pitch,.7,2)||!count(b.count,1,20)||b.start[0]+(b.count-1)*b.pitch>26||!count(b.flowers,1,30)||
    !tuple(b.paint,2)||!b.paint.every(paint)||!list(b.blooms,1,12,paint))reject('garden');
  if(work+2*b.count*b.flowers>4400)reject('expansion');
  fit(p);
  return p;
}
