import {count,fields,range,tuple} from './design-checks.ts';
import {distance2,surrounds} from './city-shapes.ts';
import {checkBank,type ConcertDesign} from './concert.ts';

type Pair=[number,number];
type Triple=[...Pair,number];
type Four=[...Triple,number];
type Five=[...Four,number];
export interface WalkDesign {
  arbor:{half:number;post:Triple;arch:Triple;vine:Four;spray:Triple;flowers:Triple};
  borders:{clump:Pair;shoots:Triple;height:Triple;plume:Four;spray:Triple};
  trees:{palm:Four;broad:number;avenue:Pair;fan:Pair;forest:Pair;display:Pair;park:Pair;understory:Four;root:Four};
  veranda:{hall:Triple;cottage:Pair;plan:Triple;floor:Triple;post:Triple;rail:Five;roof:Four};
  houses:{glass:Five;shelter:Five;eaves:Pair;gallery:Four};
  gate:{wall:Four;sign:Four;posts:Triple[];finial:Pair;leaves:Four;bars:Four;rails:Four;crest:Triple};
  dial:{tiers:Triple[];blade:Triple;ticks:Four;radius:number;hedge:Four};
  falls:{rocks:Five;rise:Triple;plants:Pair;jets:Four;mist:Triple};
  flock:{base:Four;flight:Four;sweep:Triple;wings:Four;tips:Four};
  birds:{back:Triple;cap:Triple;neck:Four;head:Four;bill:Four};
  bank:ConcertDesign['bank'];
}
export interface WalkDrawing {
  symphony:{spacing:number;fall:number;wave:number;segments:number;stream:number;variation:number;apron:number;inset:number};
  orchids:{post:number;sections:number;near:number;rib:number;wire:number;foliage:number;blossom:number;
    taper:number;radius:number;body:number;width:number;vertebrae:number;rise:number};
}
interface P {x:number;z:number}
interface Foot extends P {count:number}
interface Trace {foot:Foot;steps:number[]}
interface Way extends Trace {way:number;kind:string;grade:number;flags:number;half:number}
export interface GardenWalk {
  schema:number;design:unknown;ponds:{falls:number;swan:number;eco:number};
  paths:Record<'gateIn'|'gateOut'|'dial'|'hall'|'falls'|'bridge'|'bank'|'rain'|'wetland',Way>;
}
interface Site {
  walk?:GardenWalk;gate:{center:P;axis:P};sundial:{center:P;hedges:number[]};falls:P;flock:P;
  swans:{center:P;black:boolean}[];lakes:Foot[];orchids:Foot;hall:Foot;arbors:{north:number;south:number};
}
interface Inland {
  garden:{arbor:number};parks:Trace[];water:Trace[];buildings:Trace[];ways:{orchid:Trace&{half:number}};
}
function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid garden walk '+part);
}
const same=(a:P,b:P)=>a.x===b.x&&a.z===b.z;
export function surveyPoints({foot,steps}:Trace){
  let x=Math.round(foot.x*100),z=Math.round(foot.z*100);
  return Array.from({length:foot.count},(_,i)=>{
    if(i){x+=steps[2*i-2];z+=steps[2*i-1];}
    return {x:x/100,z:z/100};
  });
}
function outline(rows:Trace[],key:Foot){
  const row=rows.find(({foot:f})=>f.count===key.count&&same(f,key));
  check(row,'outline');
  return surveyPoints(row);
}

// Preserve the distance from the start of the whole way across bends.
// Select whole segments by their first node, not by the flower position.
function stations(line:P[],{north,south}:Site['arbors'],pitch:number){
  check(range(pitch,1,32),'pitch');
  const result:{p:P;u:P}[]=[];
  let along=0;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);
    if(a.z>north&&a.z<south){
      const u={x:dx/n,z:dz/n};
      for(let m=pitch-along%pitch;m<n;m+=pitch){
        check(result.length<64,'arbor count');
        result.push({p:{x:a.x+u.x*m,z:a.z+u.z*m},u});
      }
    }
    along+=n;
  }
  return result;
}

export function readGardenWalk(g:Site,s:Inland,ways:Record<string,number>,drawings:WalkDrawing){
  const {walk}=g,trace=s.ways.orchid,line=surveyPoints(trace);
  const arbors=stations(line,g.arbors,s.garden.arbor);
  if(walk===undefined)return {arbors};
  const {paths:r,ponds}=walk,v=walk.design as WalkDesign;
  check(fields(walk,4)&&walk.schema===1&&fields(r,9)&&fields(ponds,3)&&fields(v,11),'selection');
  const {symphony:d,orchids:o}=drawings;
  const {arbor:a,borders:b,trees:t,veranda:h,houses,gate,dial,falls,flock,birds}=v;
  const routes=Object.values(r);
  check(new Set([...routes.map(w=>w.way),ways.orchid]).size===10&&r.rain.way===ways.rainForest&&
    r.wetland.way===ways.wetland&&routes.every(w=>{
      const raised=w===r.bridge||w===r.rain||w===r.wetland;
      return w.kind===(w===r.wetland?'path':'footway')&&w.grade===+raised&&
        w.flags===(raised?32:0)&&range(w.half,.8,1.25);
    }),'paths');
  const garden=outline(s.parks,g.orchids),hall=outline(s.buildings,g.hall),approach=surveyPoints(r.hall);
  check(hall.length===6&&[...hall,...approach,...line].every(p=>surrounds(garden,p,1))&&
    approach[0].z>g.hall.z&&approach.at(-1)!.z<g.hall.z&&approach.every(p=>!surrounds(hall,p,0))&&
    [approach[0],approach.at(-1)!].every(q=>hall.some(p=>Math.hypot(p.x-q.x,p.z-q.z)<4)),'hall approach');

  // The post collision ring must clear the whole bent walk, not just
  // the segment normal at its station.
  check(fields(a,6)&&range(a.half,1.55,2.25)&&tuple(a.post,3)&&tuple(a.arch,3)&&
    range(o.post,.05,.15)&&range(a.post[0],o.post,.2)&&range(a.post[2],2.35,3.25)&&
    range(a.post[1],a.post[2]-.1,a.post[2])&&range(a.arch[0],a.post[2]-.1,a.post[2])&&
    range(a.arch[1],1,2)&&range(a.arch[2],.15,.32)&&count(o.sections,10,32)&&
    range(o.near,16,60)&&range(o.rib,.04,.15)&&range(o.wire,.005,o.rib)&&range(o.foliage,.35,.85)&&
    range(o.blossom,.08,.18),'arch');
  check(tuple(a.vine,4)&&count(a.vine[0],2,6)&&range(a.vine[1],.3,a.post[1]/a.vine[0])&&
    range(a.vine[2],.45,.9)&&count(a.vine[3],6,14)&&tuple(a.spray,3)&&range(a.spray[0],.2,.55)&&
    range(a.spray[1],.15,.38)&&range(a.spray[2],.1,.4)&&tuple(a.flowers,3)&&
    count(a.flowers[0],1,3)&&count(a.flowers[1],2,5)&&count(a.flowers[2],1,a.flowers[1]),'orchids');
  check(count(arbors.length,1,16)&&range(s.garden.arbor,3,8)&&range(trace.half,.8,1.2)&&
    arbors.every(({p,u})=>[-a.half,a.half].every(k=>{
      const foot={x:p.x-u.z*k,z:p.z+u.x*k};
      return line.every((q,i)=>!i||distance2(foot,q,line[i-1])>(trace.half+a.post[0]+.36)**2);
    })),'walk clearance');
  check(fields(b,5)&&tuple(b.clump,2)&&range(b.clump[0],.45,.85)&&range(b.clump[1],0,.35)&&
    tuple(b.shoots,3)&&count(b.shoots[0],1,4)&&count(b.shoots[1],1,3)&&range(b.shoots[2],.18,.55)&&
    tuple(b.height,3)&&b.height.every(y=>range(y,.1,.7))&&b.clump[0]-b.clump[1]+b.height[1]>b.height[2]&&
    tuple(b.plume,4)&&range(b.plume[0],.15,.4)&&count(b.plume[1],5,12)&&
    range(b.plume[2],.08,b.plume[0])&&count(b.plume[3],3,9)&&tuple(b.spray,3)&&
    count(b.spray[0],3,6)&&range(b.spray[1],.2,.65)&&range(b.spray[2],.06,(1.001-b.spray[1])/(b.spray[0]-1))&&
    range(o.taper,.003,.03)&&range(o.radius,o.taper*(b.spray[0]-1)+.05,.21),'borders');
  check(fields(t,9)&&tuple(t.palm,4)&&[...t.palm,t.broad].every(p=>range(p,0,1))&&
    [t.avenue,t.fan,t.forest,t.display,t.park].every(row=>tuple(row,2)&&range(row[0],4,20)&&range(row[1],0,34-row[0]))&&
    tuple(t.understory,4)&&count(t.understory[0],1,6)&&count(t.understory[1],1,4)&&
    range(t.understory[2],.6,1.6)&&range(t.understory[3],.1,.4)&&tuple(t.root,4)&&
    range(t.root[0],12,24)&&count(t.root[1],3,8)&&range(t.root[2],.7,1.5)&&range(t.root[3],.9,2),'trees');

  check(fields(h,7)&&tuple(h.hall,3)&&tuple(h.cottage,2)&&tuple(h.plan,3)&&tuple(h.floor,3)&&
    tuple(h.post,3)&&tuple(h.rail,5)&&tuple(h.roof,4),'veranda');
  const {hall:[upper,top,cap],cottage,plan,floor,post,rail,roof}=h;
  check(range(upper,3.6,5)&&range(top,upper+3.3,upper+4.7)&&range(cottage[0],3.8,5.5)&&
    range(plan[0],.65,.9)&&range(plan[1],1.02,1.16)&&range(plan[2],.28,plan[0])&&
    range(floor[0],.3,.7)&&range(floor[1],floor[0],1)&&range(floor[2],.18,.45)&&
    range(post[0],2.5,5)&&range(post[1],.11,.25)&&range(post[2],post[1],.35)&&
    range(rail[0],upper,upper+.25)&&range(rail[1],upper+.85,upper+1.4)&&range(rail[2],.04,.11)&&
    count(rail[3],6,16)&&range(rail[4],.02,rail[2])&&range(roof[0],.06,.25)&&range(roof[1],roof[0],.55)&&
    range(roof[2],2,4)&&count(roof[3],8,24)&&range(cap,top+roof[2],top+roof[2]+.5)&&
    range(cottage[1],cottage[0]+roof[2],cottage[0]+roof[2]+.5),'hall roof or rails');
  const {glass,shelter,eaves,gallery}=houses;
  check(fields(houses,4)&&tuple(glass,5)&&range(glass[0],4,8)&&range(glass[1],glass[0]+3,16)&&
    count(glass[2],2,6)&&count(glass[3],2,6)&&range(glass[4],.05,.2)&&range(d.inset,.15,.55)&&
    tuple(shelter,5)&&range(shelter[0],.08,.22)&&range(shelter[1],2.6,4)&&range(shelter[2],shelter[1]-.4,shelter[1])&&
    range(shelter[3],shelter[1]+.6,6)&&range(shelter[4],shelter[3],shelter[3]+.25)&&
    tuple(eaves,2)&&range(eaves[0],1,1.3)&&range(eaves[1],.1,.4)&&tuple(gallery,4)&&
    range(gallery[0],5,10)&&range(gallery[1],gallery[0],14)&&count(gallery[2],1,4)&&range(gallery[3],.25,.85),'garden houses');

  // Gate leaves open away from the shared pedestrian node.
  const {center,axis}=g.gate,entry=surveyPoints(r.gateIn),exit=surveyPoints(r.gateOut);
  check(same(entry.at(-1)!,center)&&same(exit[0],center)&&range(Math.hypot(axis.x,axis.z),.99,1.01)&&
    fields(gate,8)&&Array.isArray(gate.posts)&&gate.posts.length===5,'gate approaches');
  const {posts,wall,sign,leaves,bars,rails,crest,finial}=gate;
  check(posts.every((row,i)=>tuple(row,3)&&range(row[0],[-7,-2.3,1.9,9,13][i],[-5,-1.9,2.3,11,15][i])&&
    range(row[1],.36,.6)&&range(row[2],3.3,5))&&tuple(finial,2)&&range(finial[0],.15,.35)&&
    range(finial[1],.2,.55)&&tuple(wall,4)&&wall[0]===posts[0][0]&&range(wall[1],-18,-13)&&
    range(wall[2],.4,.85)&&range(wall[3],1.55,2.15)&&tuple(sign,4)&&range(sign[0],wall[0]-1,wall[0]-.35)&&
    range(sign[1],wall[1],wall[1]+.6)&&range(sign[2],.04,.3)&&range(sign[3],wall[3]-.3,wall[3]),'gate wall');
  check(tuple(leaves,4)&&range(leaves[0],0,.35)&&range(leaves[1],1.5,2.5)&&range(leaves[2],0,.5)&&
    range(leaves[3],3,4.5)&&tuple(bars,4)&&count(bars[0],8,20)&&range(bars[1],2.5,3.2)&&range(bars[2],.2,.6)&&
    range(bars[3],.02,.055)&&tuple(rails,4)&&range(rails[0],.1,.24)&&range(rails[1],.4,.7)&&
    range(rails[2],bars[1]-.5,bars[1])&&range(rails[3],.03,.07)&&tuple(crest,3)&&count(crest[0],2,6)&&
    range(crest[1],rails[1],1)&&range(crest[2],.32,.7)&&crest[1]+(crest[0]-1)*crest[2]+.4<=rails[2]+.02,'ironwork');
  const path=[...entry,...exit.slice(1)];
  for(const [x,radius] of posts){
    const post={x:center.x+axis.x*x,z:center.z+axis.z*x};
    check(path.every((p,i)=>!i||distance2(post,p,path[i-1])>(radius+.85)**2),'gate clearance');
  }
  const {tiers,blade,ticks,hedge,radius}=dial,loop=surveyPoints(r.dial);
  check(fields(dial,5)&&range(radius,.82,1.15)&&range(d.apron,1.6,3)&&same(loop[0],loop.at(-1)!)&&
    surrounds(loop.slice(1),g.sundial.center,radius+.36)&&Array.isArray(tiers)&&count(tiers.length,3,8)&&
    tiers.every((p,i)=>tuple(p,3)&&range(p[0],.32,radius+.1)&&range(p[1],.08,1.55)&&range(p[2],.045,1.2)&&
      (i?p[1]>tiers[i-1][1]&&p[1]-p[2]<=tiers[i-1][1]+.001:p[1]<=p[2])),'dial clearance');
  const [width,y]=tiers.at(-1)!;
  check(tuple(blade,3)&&range(blade[0],.3,width)&&range(blade[1],-Math.PI,Math.PI)&&range(blade[2],y+.2,y+.6)&&
    tuple(ticks,4)&&count(ticks[0],12,48)&&range(ticks[1],.2,width-.1)&&range(ticks[2],ticks[1]+.08,width)&&
    range(ticks[3],.009,.024)&&tuple(hedge,4)&&range(hedge[0],3,6)&&count(hedge[1],5,14)&&
    range(hedge[2],1,2)&&range(hedge[3],.25,.6)&&g.sundial.hedges.length===2&&
    g.sundial.hedges.every((z,i)=>range((z-g.sundial.center.z)*(i?1:-1),6,13)),'dial furniture');

  // Keep each splash and both flocks on the selected water, not the
  // nearest visible patch in the current window.
  const {rocks,rise,plants,jets,mist}=falls;
  check(fields(falls,5)&&tuple(rocks,5)&&count(rocks[0],12,30)&&range(rocks[1],1.4,2)&&range(rocks[2],.4,1.25)&&
    range(rocks[3],1,1.6)&&range(rocks[4],.6,rocks[3])&&tuple(rise,3)&&range(rise[0],.5,.9)&&
    range(rise[1],1.6,3)&&range(rise[2],.1,rise[0]-.1)&&tuple(plants,2)&&range(plants[0],1,2)&&
    range(plants[1],.8,1.8)&&tuple(jets,4)&&count(jets[0],9,25)&&range(jets[1],0,.35)&&
    range(jets[2],3,6)&&range(jets[3],.05,.3)&&tuple(mist,3)&&range(mist[0],.2,.5)&&
    range(mist[1],.01,.05)&&range(mist[2],.002,.01)&&range(d.spacing,.13,.28)&&range(d.fall,2,3.4)&&
    range(d.wave,.1,.45)&&count(d.segments,4,16)&&range(d.stream,.06,.19)&&range(d.variation,.01,d.stream-.01),'falls');
  const ids=[ponds.falls,ponds.swan,ponds.eco];
  check(new Set(ids).size===3&&ids.every(i=>count(i,0,g.lakes.length-1)),'ponds');
  const [pool,swan,eco]=ids.map(i=>outline(s.water,g.lakes[i])),trail=surveyPoints(r.falls);
  check(same(trail.at(-1)!,r.bridge.foot)&&surrounds(pool,g.falls,2)&&
    trail.some(q=>Math.hypot(g.falls.x-q.x,g.falls.z-q.z)<12),'waterfall approach');
  for(let i=0;i<jets[0];i++){
    const x=g.falls.x+jets[1]+jets[2]+jets[3]*Math.sin(i),z=g.falls.z+(i-(jets[0]-1)/2)*d.spacing;
    check(surrounds(pool,{x,z},mist[0]),'splash');
  }
  const {base,flight,sweep,wings,tips}=flock;
  check(fields(flock,5)&&tuple(base,4)&&count(base[0],5,12)&&range(base[1],.7,1.6)&&range(base[2],.6,1.25)&&
    range(base[3],.35,base[2])&&tuple(flight,4)&&count(flight[0],3,8)&&range(flight[1],.65,1.3)&&
    range(flight[2],.7,1.3)&&range(flight[3],.2,.7)&&tuple(sweep,3)&&sweep.every(x=>range(x,0,.65))&&
    tuple(wings,4)&&wings.every(x=>range(x,0,2))&&tuple(tips,4)&&count(tips[0],6,14)&&
    range(tips[1],2.5,3.5)&&range(tips[2],.2,.6)&&range(tips[3],1.5,2.2)&&surrounds(swan,g.flock,6)&&
    surveyPoints(r.bank).some(p=>Math.hypot(p.x-g.flock.x,p.z-g.flock.z)<30),'bronze flock');
  const {back,cap:wing,neck,head,bill}=birds;
  check(fields(birds,5)&&range(o.body,.5,.85)&&range(o.width,.28,.44)&&count(o.vertebrae,7,20)&&
    tuple(back,3)&&range(back[0],.18,.32)&&range(back[1],.4,o.body)&&range(back[2],.22,o.width)&&
    tuple(wing,3)&&range(wing[0],back[0]+.08,.5)&&range(wing[1],.15,.35)&&range(wing[2],.1,.2)&&
    tuple(neck,4)&&range(neck[0],.26,.4)&&range(neck[1],.05,.23)&&range(neck[2],.06,.18)&&range(neck[3],5,7)&&
    tuple(head,4)&&range(head[0],.42,.65)&&range(head[1],.9,1.2)&&range(head[2],.12,.21)&&range(head[3],.09,.15)&&
    range(o.rise,head[1]-.21,head[1]-.08)&&Math.abs(head[0]-neck[0]-neck[1]-neck[2]*Math.sin(neck[3]))<head[2]&&
    tuple(bill,4)&&range(bill[0],head[0],head[0]+head[2])&&range(bill[1],head[1],head[1]+.13)&&
    range(bill[2],bill[0]+.14,bill[0]+.32)&&range(bill[3],head[1]-.16,head[1]+.08)&&
    g.swans.every(b=>surrounds(b.black?eco:swan,b.center,1.25)),'swans');
  checkBank(v.bank);
  return {arbors,design:v};
}
