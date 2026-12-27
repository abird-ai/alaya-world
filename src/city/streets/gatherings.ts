import {count,range} from '../design-checks.ts';

const poses=['stand','shopper','vendor','meditate','prayer','tree','warrior','bench'] as const;
const roles=['congregation','horn','scorecard','bleachers','batting','bowling','keeping','courier','sorter'] as const;
const actions=['stand','shopper','vendor','bag','phone','reader','service'] as const;
export type Action=typeof actions[number];
export type Guest=[x:number,z:number,heading:number,look:number,
  activity?:typeof poses[number]|typeof roles[number]|Action,outfit?:'saree'|'veshti'];
export interface Gatherings {
  schema:1;groups:[Guest,Guest,...Guest[]][];
  wardrobe?:'tailored'|'harbour'|'alpine';aisles?:'short'|'long';tracks?:true;full?:true;solo?:true;
}

// Local metres east/south, degrees clockwise from north. No arbitrary art ids.
export function validGatherings(value:unknown):value is Gatherings{
  const g=value as Gatherings;
  if(!g||g.schema!==1||Object.keys(g).some(k=>!['schema','groups','wardrobe','aisles','tracks','full','solo'].includes(k))||
    g.wardrobe!==undefined&&!['tailored','harbour','alpine'].includes(g.wardrobe)||
    g.aisles!==undefined&&g.aisles!=='short'&&g.aisles!=='long'||
    [g.tracks,g.full,g.solo].some(flag=>flag!==undefined&&flag!==true)||
    !Array.isArray(g.groups)||g.groups.length>512)return false;
  return g.groups.every(group=>Array.isArray(group)&&count(group.length,2,6)&&group.every(person=>{
    if(!Array.isArray(person)||!count(person.length,4,6))return false;
    const [x,z,heading,look,activity='stand',outfit]=person;
    if(!range(x,-40000,40000)||!range(z,-40000,40000)||!range(heading,0,360)||heading===360||!count(look,0,15))return false;
    if(g.wardrobe)return look<6&&outfit===undefined&&actions.some(a=>a===activity)&&
      (activity!=='service'||g.wardrobe!=='tailored');
    if(roles.some(a=>a===activity))return (activity!=='congregation'||look<6)&&outfit===undefined;
    return poses.some(a=>a===activity)&&(outfit===undefined||outfit==='saree'||outfit==='veshti');
  }));
}
