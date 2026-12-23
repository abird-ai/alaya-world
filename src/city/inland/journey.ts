import {count,fields,range,tuple} from '../design-checks.ts';
import {surveyPoints} from './garden-walk.ts';

interface P {x:number;z:number}
interface Trace {foot:P&{count:number};steps:number[];half:number}
interface Way extends Trace {way:number}
interface Leg {way:number;reverse:boolean;min?:number;max?:number}
export interface Spine {axis:'x'|'z';half:number;look:number;legs:Leg[]}
export interface Journey {
  schema:number;
  sights:('skyline'|'merlion'|'pavilion')[];
  entrance:[number,number,number];
  gallery:{roof:number;floor:number;distance:number;lift:number;fov:number};
  crossing:{pitch:number;lift:number};
  routes:Spine[];
}
function check(ok:unknown,label:string):asserts ok{
  if(!ok)throw Error('Invalid journey '+label);
}

// Half-open bounds on the complete link, never a cut through a segment.
export function onLeg({min,max}:Leg,k:'x'|'z',a:P,b:P){
  return (min===undefined||Math.min(a[k],b[k])>=min)&&(max===undefined||Math.max(a[k],b[k])<max);
}

export function readJourney({journey}:{journey?:unknown},hill:Way[]|undefined,garden:{rain:Way;wetland:Way}|undefined,
  ways:Record<'orchid'|'fortPassage',number>,inland:Record<'orchid'|'fortPassage',Trace>){
  if(journey===undefined)return;
  const j=journey as Journey;
  check(fields(j,6)&&j.schema===1&&hill&&garden,'surveys');
  const {sights,entrance,gallery:g,crossing:c,routes}=j;
  check(Array.isArray(sights)&&count(sights.length,1,3)&&new Set(sights).size===sights.length&&
    sights.every(x=>['skyline','merlion','pavilion'].includes(x)),'sights');
  check(tuple(entrance,3)&&range(entrance[0],2,4)&&range(entrance[1],1,1.5)&&range(entrance[2],0,1),'entrance');
  check(fields(g,5)&&range(g.roof,-.25,.5)&&range(g.floor,-.25,.5)&&range(g.distance,2,5)&&
    range(g.lift,0,.5)&&range(g.fov,.9,1.45)&&fields(c,2)&&range(c.pitch,-.25,.5)&&range(c.lift,0,.5),'views');

  // Only reviewed public paths. Never add the lower stair tunnel or a
  // service link just because its endpoints happen to join.
  const paths=new Map<number,Trace>();
  for(const r of [...hill.slice(0,3),...hill.slice(5),garden.rain,garden.wetland])paths.set(r.way,r);
  paths.set(ways.orchid,inland.orchid);
  paths.set(ways.fortPassage,inland.fortPassage);
  check(Array.isArray(routes)&&count(routes.length,1,12),'routes');
  for(const route of routes){
    check(fields(route,4),'route');
    const {axis:k,half,look,legs}=route;
    check((k==='x'||k==='z')&&(half===0||range(half,.6,1.6))&&range(look,1,3)&&
      Array.isArray(legs)&&count(legs.length,1,8)&&(half!==0||legs.length===1),'spine');
    let end:P|undefined;
    for(const leg of legs){
      check(fields(leg,2+Number(leg.min!==undefined)+Number(leg.max!==undefined))&&
        typeof leg.reverse==='boolean'&&[leg.min,leg.max].every(x=>x===undefined||range(x,-50000,50000)),'leg');
      const trace=paths.get(leg.way);
      check(trace&&count(trace.foot.count,2,512)&&trace.steps.length===2*(trace.foot.count-1)&&
        half<=trace.half+.6,'path');
      const line=surveyPoints(trace);
      if(leg.reverse)line.reverse();
      let selected=false;
      for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i];
        if(!onLeg(leg,k,a,b))continue;
        check(a[k]<b[k]&&(!end||end.x===a.x&&end.z===a.z),'join');
        selected=true;end=b;
      }
      check(selected,'empty leg');
    }
  }
  return j;
}
