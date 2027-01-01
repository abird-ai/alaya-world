import {readActivities,type Activities,type Friend,type Net,type Routine} from './activities.ts';

// Each complete part owns at least one site.
export const activityPartLimit=7+8;

// Unlike parsed JSON, SDK inputs can have inherited, hidden or computed
// fields. Check descriptors before reading any of them, including array slots.
function portable(parts:readonly Activities[]){
  const records=new Set<object>([parts]);
  let budget=4096*parts.length; // More than all fields and slots in a full Activities 1 plan per part.
  for(const record of records){
    const array=Array.isArray(record),keys=Reflect.ownKeys(record);
    if(Object.getPrototypeOf(record)!==(array?Array.prototype:Object.prototype)||
      array&&keys.length!==record.length+1||(budget-=keys.length)<0)return false;
    for(const [i,key] of keys.entries()){
      if(array&&key==='length')continue;
      const field=Object.getOwnPropertyDescriptor(record,key);
      if(typeof key!=='string'||array&&key!==String(i)||!field?.enumerable||!('value' in field))return false;
      const value=field.value;
      if(value&&typeof value==='object')records.add(value);
      else if(typeof value!=='string'&&!Number.isFinite(value))return false;
    }
  }
  return true;
}

export function joinActivities(parts:readonly Activities[]):Activities{
  if(!Array.isArray(parts)||!parts.length||parts.length>activityPartLimit)
    throw Error('Expected 1–'+activityPartLimit+' activity parts');
  if(!portable(parts))throw Error('Expected portable activity records');
  const {frame,walk}=parts[0];
  const nets:Net[]=[],routines:Routine[]=[],people=new Map<string,Friend>(),sand:[number,number][][]=[];
  for(const part of parts){
    const plan=readActivities(part,frame,walk);
    nets.push(...plan.nets);
    for(const person of plan.people??[]){
      const prior=people.get(person.id);
      if(!prior)people.set(person.id,person);
      else if(prior.name!==person.name||prior.look!==person.look||prior.pace!==person.pace||prior.partner!==person.partner)
        throw Error('Conflicting activity friend: '+person.id);
    }
    if(plan.routines)routines.push(...plan.routines);
    if(plan.sand)sand.push(...plan.sand);
  }
  const joined:Activities={schema:1,frame,walk,nets};
  if(routines.length){
    joined.people=[...people.values()];
    joined.routines=routines;
  }
  if(sand.length)joined.sand=sand;
  return readActivities(structuredClone(joined),frame,walk);
}
