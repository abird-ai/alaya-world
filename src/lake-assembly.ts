import {count,fields,range,tuple} from './design-checks.ts';
import {distance2,surrounds} from './city-shapes.ts';
import {surveyPoints} from './garden-walk.ts';

type Pair=[number,number];
type Triple=[...Pair,number];
interface P {x:number;z:number}
interface Foot extends P {count:number}
interface Trace {foot:Foot;steps:number[]}
interface Site {
  assembly?:{schema:number;design:unknown};
  lodge:Foot;drawOff:{foot:Foot;center:P};shelter:{foot:Foot;center:P};
}
interface Surveys {
  ways:Record<'dam'|'spur'|'zigzag',Trace&{half:number}>;buildings:Trace[];
}
interface Bank {start:P;end:P;length:number;half:number;lip:number;spillway:number;cuts:number[];benches:number[]}
interface Drawing {
  bandstandRoof:{tiers:number[][]};pavilion:{column:number;roof:number;finial:number};
  spillway:{wall:number;eave:number};
}
export interface LakeDesign {
  pavilion:{floor:number;posts:number;angle:number;gate:number;deck:Pair;base:number;rails:Pair;bars:number;beams:number[]};
  crest:{strips:number;markers:Pair[];walls:number[];posts:number[]};
  tower:Triple[];
  pier:{reach:number;width:number;span:Pair;fingers:number[];length:number;boats:number[];pitch:number};
  lodge:{bays:number[];racks:number[];overhang:number};
  shed:[...Triple,number];shelter:Pair;bunker:Triple;
  wood:{seed:number;palm:Pair;forest:Triple;lawn:Triple;border:Triple};
}

function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid lake '+part);
}
const same=(a:P,b:P)=>a.x===b.x&&a.z===b.z;
const length=(a:P,b:P)=>Math.hypot(b.x-a.x,b.z-a.z);
const stations=(xs:number[],lo:number,hi:number,gap:number,max:number)=>
  Array.isArray(xs)&&count(xs.length,2,max)&&xs.every((x,i)=>range(x,lo,hi)&&(!i||x-xs[i-1]>=gap));

export function readLake(site:Site,{center,spur}:{center:P;spur:P},dam:Bank,s:Surveys,d:Drawing,opening:number){
  if(site.assembly===undefined)return;
  const {schema,design}=site.assembly,model=design as LakeDesign;
  check(fields(site.assembly,2)&&schema===1&&fields(model,9),'assembly');
  const {pavilion:p,crest,tower,pier,lodge,shed,shelter,bunker,wood}=model;
  const {tiers}=d.bandstandRoof;
  check(fields(p,9)&&range(p.floor,5.4,6.2)&&range(p.posts,4.9,p.floor-.32)&&
    range(p.base,d.pavilion.column+.04,.29)&&range(tiers[0][0],p.floor+.2,6.9)&&
    range(tiers[0][1],3.82,4.2)&&range(tiers.at(-1)![1],8.92,d.pavilion.finial)&&
    tuple(p.deck,2)&&p.deck.every(n=>range(n,2.5,3.8))&&Math.hypot(...p.deck)<p.posts*Math.cos(Math.PI/8)&&
    tuple(p.rails,2)&&range(p.rails[0],.1,.3)&&range(p.rails[1],.9,1.2)&&count(p.bars,9,22)&&
    stations(p.beams,3.1,3.69,.15,4)&&range(p.angle,-Math.PI,Math.PI)&&count(p.gate,0,7),'pavilion');
  // Both rail cuts must face the whole spur, not merely share an endpoint.
  const [a,b]=surveyPoints(s.ways.spur),zig=surveyPoints(s.ways.zigzag);
  const j=zig.findIndex(q=>same(q,spur)),half=s.ways.spur.half;
  const delta=Math.atan2(spur.z-center.z,spur.x-center.x)-p.angle-(p.gate+1)*Math.PI/4;
  check(s.ways.spur.foot.count===2&&same(a,center)&&same(b,spur)&&length(a,b)>p.floor+1&&
    Math.cos(delta)>.95&&p.posts*(Math.sin(Math.PI/8)-Math.abs(Math.sin(delta)))>half+p.base+.18&&
    j>0&&j<zig.length-1&&opening>=half+.2&&[zig[j-1],zig[j+1]].every((q,i)=>{
      const side=((q.x-b.x)*(a.z-b.z)-(q.z-b.z)*(a.x-b.x))*(i?-1:1);
      return side>.96*length(q,b)*length(a,b)&&length(q,b)>opening+.4;
    }),'spur');
  const line=surveyPoints(s.ways.dam),{start,end,lip,spillway,cuts}=dam;
  check(same(line[0],start)&&same(line.at(-1)!,end)&&Math.abs(length(start,end)-dam.length)<.001&&
    line.every(q=>Math.sqrt(distance2(q,start,end))+s.ways.dam.half+.35<Math.min(lip,dam.half))&&
    dam.benches.every(q=>range(q,cuts[2]+1,cuts[3]-1)),'crest');
  check(fields(crest,4)&&count(crest.strips,3,8)&&Array.isArray(crest.markers)&&
    count(crest.markers.length,3,6)&&crest.markers.every((v,i)=>tuple(v,2)&&range(v[0],.25,.47)&&
      range(v[1],.2,1.55)&&(!i||v[1]>crest.markers[i-1][1]))&&
    stations(crest.walls,Math.max(-12,-spillway+1),Math.min(12,cuts[4]-spillway-1),2,8)&&
    stations(crest.posts,.1,8.95,1,7),'spillway');
  function ring(key:Foot){
    const trace=s.buildings.find(r=>same(key,r.foot)&&key.count===r.foot.count);
    check(trace,'footprint');
    return surveyPoints(trace);
  }
  const r=ring(site.lodge);
  check(fields(lodge,3)&&stations(lodge.bays,.5,length(r[0],r[1])-5.5,6,6)&&
    stations(lodge.racks,.3,3,.45,6)&&range(lodge.overhang,1.02,1.11)&&range(d.pavilion.roof,4,7)&&
    tuple(shed,4)&&range(shed[0],3,4.5)&&range(shed[1]-shed[0],.1,.4)&&range(shed[2],shed[1]+1,7)&&
    range(shed[3],1.02,1.1)&&tuple(shelter,2)&&range(shelter[0],1,1.5)&&range(shelter[1],2,2.8)&&
    surrounds(ring(site.shelter.foot),site.shelter.center,.25),'boathouse');
  check(surrounds(ring(site.drawOff.foot),site.drawOff.center,2)&&Array.isArray(tower)&&tower.length===4&&
    tower.every((v,i)=>tuple(v,3)&&range(v[0],3.4,d.spillway.eave)&&range(v[1],.3,5.05)&&
      range(v[2],.1,4.5)&&range(v[1]-v[2]-(i?tower[i-1][1]:0),-.2,.001))&&
    tower[2][1]>4.4&&tower[3][1]>=5&&range(d.spillway.wall-tower[2][0],0,.16),'tower');
  check(fields(pier,7)&&range(pier.reach,12,22)&&range(pier.width,3,5)&&tuple(pier.span,2)&&
    range(pier.span[0],-25,-6)&&range(pier.span[1],8,28)&&range(pier.length,12,20)&&
    stations(pier.fingers,pier.span[0],pier.span[1]-3,8,5)&&stations(pier.boats,2,pier.length-2,3,5)&&
    range(pier.pitch,3,6),'jetty');
  check(tuple(bunker,3)&&range(bunker[0],4,6)&&range(bunker[1],7,10)&&range(bunker[2],.12,.3)&&
    fields(wood,5)&&count(wood.seed,0,0xffffffff)&&tuple(wood.palm,2)&&wood.palm.every(x=>range(x,0,1))&&
    [wood.forest,wood.lawn].every(v=>tuple(v,3)&&range(v[0],.7,1.45)&&range(v[1],.5,1.4)&&range(v[2],4,15))&&
    tuple(wood.border,3)&&range(wood.border[0],0,1)&&range(wood.border[1],9,13)&&range(wood.border[2],6,10),'planting');
  return model;
}
