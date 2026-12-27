import {count,fields,range,tuple} from '../design-checks.ts';

type HallSeat=[u:number,v:number]|[u:number,v:number,guest:number];

// References only. Stations are metres along the checked quay. Audience
// slots 1–4 follow the artist; sight numbers index the local journey.
// An occupied hall bench is scenery, not a second interaction target.
export interface Leisure {
  schema:1;frame:string;walk:string;
  dogs?:{players:1|2;throws:('wide'|'short')[]};
  performers?:{stage:number;audience:number[];pause:number}[];
  seating?:{guide?:string;deck?:number[];hall?:HallSeat[]};
  telescopes?:{station:number;sights:number[]}[];
}

const station=(n:number)=>range(n,0,500);
const unique=<T>(items:T[])=>new Set(items).size===items.length;
function list<T>(items:T[],max:number,valid:(item:T)=>boolean){
  if(!Array.isArray(items)||items.length>max)return false;
  for(const item of items)if(!valid(item))return false;
  return true;
}

// An explicit empty programme grants nothing. Only an absent component
// uses the old combined selection.
export function readLeisure(input:unknown,frame:string,walk:string):Leisure{
  const p=input as Leisure;
  if(!p||p.schema!==1||p.frame!==frame||p.walk!==walk||typeof frame!=='string'||typeof walk!=='string'||
    !count(frame.length,1,128)||!count(walk.length,1,128))throw Error('Invalid leisure frame');
  const {dogs,performers,seating,telescopes}=p;
  if(!fields(p,3+[dogs,performers,seating,telescopes].filter(v=>v!==undefined).length))
    throw Error('Invalid leisure selection');
  if(dogs!==undefined&&(!fields(dogs,2)||!count(dogs.players,1,2)||
    !list(dogs.throws,8,t=>t==='wide'||t==='short')||!dogs.throws.length))throw Error('Invalid leisure dogs');
  if(performers!==undefined&&(!list(performers,3,s=>fields(s,3)&&station(s.stage)&&count(s.pause,12,120)&&
    list(s.audience,4,i=>count(i,1,4))&&unique(s.audience))||!unique(performers.map(s=>s.stage))))
    throw Error('Invalid leisure performers');
  if(seating!==undefined){
    if(!seating)throw Error('Invalid leisure seating');
    const {guide,deck,hall}=seating;
    if(!fields(seating,Number(guide!==undefined)+Number(deck!==undefined)+Number(hall!==undefined))||
      guide!==undefined&&(typeof guide!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(guide))||
      deck!==undefined&&(!list(deck,64,station)||!unique(deck))||
      hall!==undefined&&(!list(hall,8,b=>(tuple(b,2)||tuple(b,3)&&count(b[2]!,0,7))&&
        range(b[0],-15,15)&&range(b[1],2,23))||!unique(hall.map(([u,v])=>u+':'+v))))
      throw Error('Invalid leisure seating');
  }
  if(telescopes!==undefined&&(!list(telescopes,32,t=>fields(t,2)&&station(t.station)&&
    list(t.sights,3,i=>count(i,0,2))&&t.sights.length>0&&unique(t.sights))||!unique(telescopes.map(t=>t.station))))
    throw Error('Invalid leisure telescopes');
  return p;
}

interface Venues {
  landing?:{benches:number[][]};
  coast?:{lawn:{radius:number}};
  estuary?:{guides?:{promontory:string};activity:{audience:number[][];journey?:unknown}};
  marina?:{terrace:{stages:{u:number}[];section:{seats:number[];telescopes:{u:number}[]}}};
}

// Check joins at both compilation and admission. Never construct a seat,
// move a stage, select media or change the camera envelope here.
export function checkLeisure({dogs,performers,seating,telescopes}:Leisure,layout?:Venues){
  if(seating?.hall?.some(([u,v])=>!layout?.landing?.benches.some(([x,z])=>x===u&&z===v)))
    throw Error('Missing leisure hall bench');
  const shore=layout?.estuary,terrace=layout?.marina?.terrace;
  if(dogs&&(!shore||!layout?.coast||!range(layout.coast.lawn.radius,15,40)))throw Error('Missing leisure lawn');
  if(!seating?.guide&&!seating?.deck?.length&&!performers?.length&&!telescopes?.length)return;
  if(!shore||!terrace)throw Error('Missing leisure quay');
  const {section,stages}=terrace,{audience,journey}=shore.activity;
  if(seating?.guide&&seating.guide!==shore.guides?.promontory||seating?.deck?.some(u=>!section.seats.includes(u)))
    throw Error('Missing leisure bench');
  if(performers?.some(p=>stages.length>3||stages.filter(s=>s.u===p.stage).length!==1||!audience[0]||p.audience.some(i=>!audience[i])))
    throw Error('Missing leisure stage or audience');
  const sights=(journey as {sights?:unknown}|undefined)?.sights;
  if(telescopes?.some(t=>!section.telescopes.some(s=>s.u===t.station)||
    journey!==undefined&&(!Array.isArray(sights)||t.sights.some(i=>i>=sights.length))))
    throw Error('Missing leisure telescope or sight');
}
