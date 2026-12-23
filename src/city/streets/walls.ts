import {count,fields,range} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

interface Point {x:number;z:number}
interface Wall {
  foot:Point&{count:number};steps:number[];sourceHeight:number;way?:number;
  center:Point;angle:number;paint:Record<string,number>;
}
interface Layer {id:string;y:number}
export interface WallFinishes {schema:1;groups:{sites:Wall[];layers:Layer[]}[]}

const coordinate=(n:number)=>range(n,-40000,40000);
function envelope(site:Wall){
  const {foot,steps,center,angle,paint,sourceHeight,way}=site;
  if(!fields(site,way===undefined?6:7)||!fields(foot,3)||!count(foot.count,3,512)||
    !coordinate(foot.x)||!coordinate(foot.z)||!range(sourceHeight,0,500)||way!==undefined&&!count(way,1,0xffffffff)||
    !Array.isArray(steps)||steps.length!==2*(foot.count-1)||!steps.every(Number.isSafeInteger)||
    !fields(center,2)||!coordinate(center.x)||!coordinate(center.z)||!range(angle,-Math.PI,Math.PI)||
    !paint||typeof paint!=='object'||Array.isArray(paint))throw Error('Invalid wall finish');
  let x=Math.round(100*foot.x),z=Math.round(100*foot.z);
  let left=x,right=x,top=z,bottom=z;
  for(let i=0;i<steps.length;i+=2){
    x+=steps[i];z+=steps[i+1];
    if(!coordinate(x/100)||!coordinate(z/100))throw Error('Invalid wall step');
    left=Math.min(x,left);right=Math.max(x,right);top=Math.min(z,top);bottom=Math.max(z,bottom);
  }
  // Allow stairs and eaves beyond the footprint, never a second distant building.
  const c=Math.cos(angle),s=Math.sin(angle);
  return ([a,lo,b,u,hi,v]:Detail['bounds'],y:number)=>{
    if(y+lo< -50||y+hi>500)throw Error('Wall finish height');
    for(const i of [a,u])for(const j of [b,v]){
      const x=center.x+c*i-s*j,z=center.z+s*i+c*j;
      if(!range(x,left/100-5,right/100+5)||!range(z,top/100-5,bottom/100+5))
        throw Error('Wall finish outside survey');
    }
  };
}

// Check ordered, non-recursive mounts before a worker can replace any wall.
export function wallMounts(plan:WallFinishes,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.groups)||!count(plan.groups.length,1,32))
    throw Error('Invalid wall groups');
  const seen=new Set<string>(),result:{site:Wall;layers:Layer[]}[]=[];
  let cost=0;
  for(const group of plan.groups){
    if(!fields(group,2)||!Array.isArray(group.sites)||!count(group.sites.length,1,32-result.length)||
      !Array.isArray(group.layers)||!count(group.layers.length,1,16))throw Error('Invalid wall group');
    const slots=new Set<string>();
    const models=group.layers.map(layer=>{
      if(!fields(layer,2)||typeof layer.id!=='string'||!range(layer.y,-50,500))throw Error('Invalid wall layer');
      const model=resolve(layer.id);
      cost+=model.budget*group.sites.length;
      if(cost>4096)throw Error('Wall finish budget exceeded');
      for(const slot of model.slots)slots.add(slot);
      return model;
    });
    for(const site of group.sites){
      const fit=envelope(site),{foot,paint}=site,key=[foot.x,foot.z,foot.count].join(':');
      if(seen.has(key))throw Error('Duplicate wall finish');
      seen.add(key);
      if(Object.keys(paint).length!==slots.size)throw Error('Unexpected wall paint');
      for(const k of slots)if(!Object.hasOwn(paint,k)||!count(paint[k],0,0xffffff))throw Error('Missing wall paint');
      models.forEach((model,i)=>fit(model.bounds,group.layers[i].y));
      result.push({site,layers:group.layers});
    }
  }
  return result;
}
