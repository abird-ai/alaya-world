import {count,fields,range} from '../design-checks.ts';

export interface CyclePace {cycle:number;shared:number;raised:number}
interface Route {center:{x:number;z:number};range:number;ways:number[]}
export interface Circuit {
  schema:1;place:string;route:'promenade'|Route;pace:CyclePace;
}

function validRoute(route:Route){
  if(!fields(route,3))return false;
  const {center,ways}=route;
  return fields(center,2)&&range(center.x,-40000,40000)&&range(center.z,-40000,40000)&&
    range(route.range,1,1000)&&Array.isArray(ways)&&count(ways.length,3,32)&&
    ways.every(id=>count(id,1,0xffffffff))&&new Set(ways).size===ways.length;
}

export function validCircuit(input:unknown):input is Circuit{
  const c=input as Circuit;
  if(!fields(c,4)||c.schema!==1||typeof c.place!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(c.place))return false;
  const {pace,route}=c;
  return fields(pace,3)&&range(pace.cycle,3,12)&&pace.cycle>3&&range(pace.raised,1,3)&&range(pace.shared,1,3)&&
    (route==='promenade'||validRoute(route));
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
