import {count,fields,range,tuple} from './design-checks.ts';
import {distance2,surrounds} from './city-shapes.ts';
import {surveyPoints} from './garden-walk.ts';

interface P {x:number;z:number}
interface Foot extends P {count:number}
interface Trace {foot:Foot;steps:number[]}
interface Path extends Trace {way:number;kind:string;grade:number;flags:number;half:number}
type Pair=[number,number];
type Triple=[...Pair,number];
type Four=[...Triple,number];
export interface HillDesign {
  stair:{wall:Triple;landing:number;lip:Pair;apron:Pair[];branch:Pair[];tree:Pair};
  fort:Four;gothic:Four;depth:number;courses:Triple[];wings:Four;paving:Pair;
  planting:{seed:number;canopy:Triple;palm:Triple;broad:Triple;beds:Four;ferns:Pair;rails:number[]};
  garden:{portals:number[];opening:number;pools:number[];offset:number};
  buildings:{bays:number;stairs:number;halls:Triple;hotel:Four;bungalow:Triple;yards:number[]};
}
export interface HillAssembly {schema:number;paths:Path[];design:unknown}
export interface HillDrawing {
  summit:{spring:number;point:number;lintel:number;curve:number;pitch:number;wing:number;roof:number;
    spire:number;mast:number;setback:number;taper:number};
}
interface Site {
  assembly?:HillAssembly;arches:{center:P;axis:P}[];approach:{west:number;eastStart:number;split:number};
  gates:{north:P;south:P};
}
interface Grid {
  gate:Foot;well:P&{inner:number;outer:number;walk:number;landing:number;tree:P;exit:P;rise:number;sides:number};
}
interface Surveys {
  buildings:Trace[];ways:{fortSteps:Trace&{half:number};fortPassage:Trace&{half:number}};
}
function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid hill '+part);
}
const same=(a:P|undefined,b:P)=>!!a&&a.x===b.x&&a.z===b.z;
const series=(v:number[],min:number,max:number,lo:number,hi:number,gap:number)=>
  Array.isArray(v)&&count(v.length,min,max)&&v.every((x,i)=>range(x,lo,hi)&&(!i||x-v[i-1]>=gap));

// Ordered physical dependencies. The lower tunnel is an anchor, not a
// pedestrian connection under the road.
export function readHill(site:Site,{gate,well:w}:Grid,s:Surveys,ways:Record<'fortEast'|'fortPath'|'fortWalk'|'fortSteps'|'fortPassage',number>,
  groups:Record<'fortApproach'|'fortCovered'|'fortGreen',number[]>,{summit:d}:HillDrawing){
  const {assembly,approach,gates,arches}=site;
  if(assembly===undefined)return;
  check(fields(assembly,3)&&assembly.schema===1,'assembly');
  const {paths,design}=assembly,model=design as HillDesign;
  const [west,passage,east,turn]=groups.fortApproach,[steps,upper,covered,lower]=groups.fortCovered;
  const expected=[west,east,turn,upper,lower,...groups.fortGreen,ways.fortPath,ways.fortWalk];
  check(groups.fortApproach.length===4&&groups.fortCovered.length===4&&groups.fortGreen.length===6&&
    covered===passage&&passage===ways.fortPassage&&turn===ways.fortEast&&steps===ways.fortSteps&&
    new Set([...expected,steps,passage]).size===expected.length+2&&
    Array.isArray(paths)&&paths.length===expected.length,'path selection');
  const lines=paths.map((r,i)=>{
    check(fields(r,7)&&r.way===expected[i]&&r.kind==='footway'&&r.grade===(i===4?-1:0)&&
      r.flags===(i===4?64:0)&&range(r.half,.6,2)&&count(r.foot.count,2,128)&&
      count(r.steps.length,2,254)&&r.steps.length===2*(r.foot.count-1)&&r.steps.every(Number.isSafeInteger),'way');
    return surveyPoints(r);
  });
  const wall=s.buildings.find(r=>r.foot.count===6&&same(r.foot,gate));
  check(wall&&gate.count===6,'wall');
  const ring=surveyPoints(wall),[a,b]=surveyPoints(s.ways.fortPassage);
  const [entry,exit,bend,landing,under]=lines;
  check(s.ways.fortPassage.foot.count===2&&same(a,ring[5])&&same(b,ring[2])&&same(entry.at(-1)!,a)&&
    same(exit[0],b)&&same(bend.find(p=>p.x>=approach.eastStart),exit.at(-1)!)&&
    entry[0].x>=approach.west&&bend.at(-1)!.x<approach.split,'gate approach');
  const flight=surveyPoints(s.ways.fortSteps);
  check(same(under.at(-1)!,flight[0])&&landing.length===3&&same(landing[1],flight.at(-1)!)&&
    distance2(w.exit,landing[0],landing[1])<.09&&w.exit.z<w.z-w.outer&&
    Math.hypot(w.tree.x-w.x,w.tree.z-w.z)>w.outer+1,'landings');
  let angle=-.2;
  for(const p of flight){
    const t=Math.atan2(w.x-p.x,p.z-w.z);
    const next=t< -Math.PI/2?t+2*Math.PI:t;
    check(next>angle&&next-angle<.65&&Math.abs(Math.hypot(p.x-w.x,p.z-w.z)-w.walk)<=.4,'stair order');
    angle=next;
  }
  check(angle>Math.PI-.2&&angle<Math.PI+w.landing,'upper opening');
  const path=lines[11],walk=lines[12];
  check(same(path.at(-1)!,walk.at(-1)!)&&walk.some(p=>same(p,gates.north))&&walk.some(p=>same(p,gates.south)),'garden join');

  check(fields(model,10),'design');
  const {stair,fort,gothic,depth,courses,wings,paving,planting,garden,buildings}=model;
  const apron=(rows:Pair[])=>Array.isArray(rows)&&rows.length===4&&rows.every(x=>tuple(x,2)&&x.every(n=>Math.abs(n)<=12));
  check(fields(stair,6)&&tuple(stair.wall,3)&&stair.wall.every(n=>range(n,.14,.4))&&
    count(stair.landing,4,12)&&tuple(stair.lip,2)&&range(stair.lip[0],w.walk,w.outer)&&
    range(stair.lip[1],.3,w.landing-2*Math.PI/w.sides)&&apron(stair.apron)&&apron(stair.branch)&&
    tuple(stair.tree,2)&&range(stair.tree[0],.45,.92)&&range(stair.tree[1],10,22),'well');
  const world=([x,z]:Pair)=>({x:w.x+x,z:w.z+z});
  check(surrounds(stair.apron.map(world),w.exit,.25)&&
    distance2(landing[2],world(stair.branch[1]),world(stair.branch[2]))<1,'apron');
  const arch=(v:Four,spring:number,rise:number)=>tuple(v,4)&&range(v[0],1.38,2.1)&&
    range(v[1]-v[0],.58,2)&&range(v[2],spring+rise+.26,7.5)&&range(v[3],2.4,spring);
  check(arch(fort,d.lintel,d.curve)&&arch(gothic,d.spring,d.point)&&range(depth,.35,1)&&
    fort[0]>s.ways.fortPassage.half+.3&&fort[2]>=6.1&&tuple(wings,4)&&
    range(wings[0]-wings[1],fort[1]-.1,fort[1])&&range(wings[1],2,4)&&
    range(wings[2],.8,1.5)&&range(wings[3],1.8,3)&&tuple(paving,2)&&
    range(paving[0],fort[0],fort[0]+.4)&&range(paving[1],Math.hypot(b.x-a.x,b.z-a.z)/2,10),'gate');
  // A mapped path can be off-centre. Sweep its centreline through
  // both faces, including the projecting mouldings and a walker.
  const green=lines.slice(5,11);
  check(arches.length===2&&arches.every(({center,axis},i)=>green[1-i].some((p,j,r)=>{
    if(!j)return false;
    const a=r[j-1],x=p.x-a.x,z=p.z-a.z;
    const along=x*axis.x+z*axis.z;
    if(!along)return false;
    const u=a.x-center.x,v=a.z-center.z;
    return [-depth-.14,depth+.14].every(face=>{
      const t=(face-u*axis.x-v*axis.z)/along;
      return range(t,0,1)&&Math.abs((u+t*x)*axis.z-(v+t*z)*axis.x)+.55<gothic[0];
    });
  })),'Gothic approaches');
  check(Array.isArray(courses)&&count(courses.length,2,8)&&courses.every(row=>tuple(row,3)&&
    range(row[0],-1.2,3)&&range(row[1]-row[0],.05,.36)&&range(row[2],.04,.2)),'mouldings');
  check(fields(planting,7)&&count(planting.seed,0,0xffffffff)&&tuple(planting.canopy,3)&&
    planting.canopy.every(v=>range(v,0,1))&&[planting.palm,planting.broad].every(v=>tuple(v,3)&&
      range(v[0],5,16)&&range(v[1],4,18)&&range(v[2],.15,.35))&&tuple(planting.beds,4)&&
    planting.beds.slice(0,3).every(x=>range(x,1,2.5))&&range(planting.beds[3],0,1)&&
    tuple(planting.ferns,2)&&count(planting.ferns[0],32,72)&&count(planting.ferns[1],6,12)&&
    series(planting.rails,2,4,.7,1.78,.12),'planting');
  check(fields(garden,4)&&series(garden.portals,2,6,0,1,.12)&&garden.portals[0]===0&&
    garden.portals.at(-1)===1&&range(garden.opening,1.45,1.7)&&series(garden.pools,1,8,-24,24,5)&&
    range(garden.offset,4.5,5.7),'garden');
  check(fields(buildings,6)&&count(buildings.bays,9,16)&&range(buildings.bays*d.pitch,d.wing-4,d.wing)&&
    count(buildings.stairs,12,24)&&tuple(buildings.halls,3)&&range(buildings.halls[0],.05,.2)&&
    range(buildings.halls[1],3,4)&&range(buildings.halls[2],4.6,7)&&tuple(buildings.hotel,4)&&
    series(buildings.hotel.slice(0,3),3,3,12,23,.3)&&range(buildings.hotel[3],.06,.24)&&
    tuple(buildings.bungalow,3)&&range(buildings.bungalow[0],6,8)&&range(buildings.bungalow[1],8,10)&&
    range(buildings.bungalow[2],6,9)&&series(buildings.yards,2,5,8,Math.min(21,d.mast-2.8),1),'buildings');
  return model;
}
