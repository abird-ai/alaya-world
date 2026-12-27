import {count,fields,range} from '../design-checks.ts';

export interface CyclePace {cycle:number;shared:number;raised:number}
interface Route {center:{x:number;z:number};range:number;ways:number[]}
export interface Circuit {
  schema:1;place:string;route:'promenade'|Route;pace:CyclePace;
}

export interface Riders {
  schema:1;lanes:{step:number;speed:number}[];
  loop?:{route:'lap'|Circuit['route'];offset:number};
  track?:{route:'coast'|number[];offset:number};
}

function validWays(ways:number[],min:number,max:number){
  if(!Array.isArray(ways)||!count(ways.length,min,max))return false;
  for(const id of ways)if(!count(id,1,0xffffffff))return false;
  return new Set(ways).size===ways.length;
}

function validRoute(route:Circuit['route']){
  if(route==='promenade')return true;
  if(!fields(route,3))return false;
  const {center,ways}=route;
  return fields(center,2)&&range(center.x,-40000,40000)&&range(center.z,-40000,40000)&&
    range(route.range,1,1000)&&validWays(ways,3,32);
}

export function validCircuit(input:unknown):input is Circuit{
  const c=input as Circuit;
  if(!fields(c,4)||c.schema!==1||typeof c.place!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(c.place))return false;
  const {pace,route}=c;
  return fields(pace,3)&&range(pace.cycle,3,12)&&pace.cycle>3&&range(pace.raised,1,3)&&range(pace.shared,1,3)&&
    validRoute(route);
}

// Older selections kept the label on the guide and speeds on the waterfront.
export function selectedCircuit(visit:{cycle?:unknown;promenade?:{circuit?:string}}|undefined,
  pace:CyclePace|undefined,closed:boolean|undefined):Circuit|undefined{
  const current=visit?.cycle,place=visit?.promenade?.circuit;
  if(current!==undefined&&(place!==undefined||pace!==undefined))throw Error('Mixed cycle selections');
  if(place===undefined&&pace!==undefined&&visit?.promenade)throw Error('Missing cycle place');
  const circuit=current!==undefined?current:place===undefined?undefined:{schema:1,place,pace,route:'promenade'};
  if(circuit===undefined)return;
  if(!validCircuit(circuit)||circuit.route==='promenade'&&!closed)throw Error('Invalid cycle circuit');
  return circuit;
}

function validLaneOffset(path:{offset:number}){
  return fields(path,2)&&range(path.offset,0,2)&&path.offset>0;
}

export function validRiders(input:unknown):input is Riders{
  const r=input as Riders;
  if(!r||r.schema!==1)return false;
  const {lanes,loop,track}=r;
  const routes=Number(loop!==undefined)+Number(track!==undefined);
  if(!routes||!fields(r,2+routes)||!Array.isArray(lanes)||lanes.length!==2)return false;
  for(const lane of lanes)if(!fields(lane,2)||!range(lane.step,32,500)||!range(lane.speed,1,12))return false;
  if(loop!==undefined&&(!validLaneOffset(loop)||loop.route!=='lap'&&!validRoute(loop.route)))return false;
  if(track!==undefined&&(!validLaneOffset(track)||track.route!=='coast'&&!validWays(track.route,1,64)))return false;
  return true;
}

export function selectedRiders(visit:{riders?:unknown;promenade?:unknown;coast?:unknown}|undefined,
  legacy:{loop:number;track:number;lanes:Riders['lanes']}|undefined,lap:Circuit|undefined,
  closed:boolean|undefined,coast:boolean):Riders|undefined{
  let riders=visit?.riders;
  if(legacy!==undefined){
    if(riders!==undefined)throw Error('Mixed rider selections');
    if(!visit||!visit.promenade&&!visit.coast)return;
    // Older selections tied each route to its guide, not to the cycle circuit.
    const selected:Riders={schema:1,lanes:legacy.lanes};
    if(visit.promenade)selected.loop={route:'promenade',offset:legacy.loop};
    if(visit.coast)selected.track={route:'coast',offset:legacy.track};
    riders=selected;
  }
  if(riders===undefined)return;
  if(!validRiders(riders)||riders.loop?.route==='lap'&&!lap||riders.loop?.route==='promenade'&&!closed||
    riders.track?.route==='coast'&&!coast)throw Error('Invalid rider selection');
  return riders;
}
