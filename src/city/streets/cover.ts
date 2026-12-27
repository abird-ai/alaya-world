import {count,fields,range} from '../design-checks.ts';
import {readParkland,type Parkland} from './parkland.ts';

export interface GroundCover {
  schema:1;forest:Parkland;hardscape:number[][];
  survey:{frame:string;credit:string;units:'cm';woodlandStarts:number[][];parking:number[][];clearings:number[][]};
}

// Match mapped woodlands by the first directed edge of the outline.
// Lot rings and hardscape masks affect the finish, not public access.
export function readCover(value:unknown,frame:string){
  const c=value as GroundCover;
  if(!fields(c,4)||c.schema!==1||!Array.isArray(c.hardscape)||c.hardscape.length>32||
    !c.hardscape.every(b=>Array.isArray(b)&&b.length===4&&b.every(n=>range(n,-40000,40000))&&
      b[0]<b[2]&&b[1]<b[3]))throw Error('Invalid ground cover');
  readParkland(c.forest);
  const s=c.survey;
  let remaining=16384;
  function rings(list:number[][],edge=false){
    return Array.isArray(list)&&list.length<=512&&list.every(r=>Array.isArray(r)&&
      (edge?r.length===4:r.length%2===0&&count(r.length,6,512))&&
      (remaining-=r.length)>=0&&r.every(n=>count(n,-4000000,4000000)));
  }
  if(!fields(s,6)||s.frame!==frame||s.units!=='cm'||typeof s.credit!=='string'||!count(s.credit.length,1,256)||
    !rings(s.parking)||!rings(s.clearings)||!rings(s.woodlandStarts,true))throw Error('Invalid cover survey');
  return c;
}
