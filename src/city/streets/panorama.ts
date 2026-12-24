import {count,fields,range} from '../design-checks.ts';

interface Zone {
  bounds:{west:number;north:number;east:number;south:number};
  reach:number;
}
export interface Panorama {
  schema:1;
  walks?:string[];
  trails?:true;
  zones?:Zone[];
}

function zone(z:Zone){
  if(!fields(z,2)||!fields(z.bounds,4)||!range(z.reach,0,5000)||z.reach===0)return false;
  const {west,north,east,south}=z.bounds;
  return [west,north,east,south].every(n=>range(n,-40000,40000))&&west<=east&&north<=south;
}

// One or more independent reasons to keep the distant view.
export function validPanorama(value:unknown):value is Panorama{
  const p=value as Panorama;
  if(!p||p.schema!==1)return false;
  const {walks,trails,zones}=p;
  const triggers=Number(walks!==undefined)+Number(trails!==undefined)+Number(zones!==undefined);
  return triggers>0&&fields(p,1+triggers)&&(trails===undefined||trails===true)&&
    (walks===undefined||Array.isArray(walks)&&count(walks.length,1,8)&&
      walks.every(id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(id))&&new Set(walks).size===walks.length)&&
    (zones===undefined||Array.isArray(zones)&&count(zones.length,1,8)&&zones.every(zone));
}
