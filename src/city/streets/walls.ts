import {count,fields,range} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

interface Point {x:number;z:number}
interface Survey {foot:Point&{count:number};steps:number[];sourceHeight:number;way?:number}
export interface LocalHeights {schema:1;walls:(Survey&{localHeight:number})[]}
interface Wall extends Survey {
  center:Point;angle:number;paint:Record<string,number>;
}
interface Layer {id:string;y:number}
export interface WallFinishes {schema:1;groups:{sites:Wall[];layers:Layer[]}[]}

const coordinate=(n:number)=>range(n,-40000,40000);
function survey({foot,steps,sourceHeight,way}:Survey){
  return fields(foot,3)&&count(foot.count,3,512)&&coordinate(foot.x)&&coordinate(foot.z)&&
    range(sourceHeight,0,500)&&(way===undefined||count(way,1,0xffffffff))&&
    Array.isArray(steps)&&steps.length===2*(foot.count-1)&&steps.every(Number.isSafeInteger);
}
function envelope(site:Wall,radius?:number){
  const {foot,steps,center,angle,paint,way}=site;
  if(!fields(site,6+Number(way!==undefined)+(radius===undefined?0:4))||!survey(site)||
    !fields(center,2)||!coordinate(center.x)||!coordinate(center.z)||!range(angle,-Math.PI,Math.PI)||
    !paint||typeof paint!=='object'||Array.isArray(paint))throw Error('Invalid wall finish');
  let x=Math.round(100*foot.x),z=Math.round(100*foot.z);
  // Require one complete turn, not just a few points on the same arc.
  let u=foot.x-center.x,v=foot.z-center.z,turn=0;
  function spoke(a:number,b:number,r:number){
    const step=Math.atan2(u*b-v*a,u*a+v*b);
    if(Math.abs(Math.hypot(a,b)-r)>.4||!step||Math.abs(step)>Math.PI/4||step*turn<0)
      throw Error('Rotunda outside surveyed ring');
    turn+=step;u=a;v=b;
  }
  let left=x,right=x,top=z,bottom=z;
  for(let i=0;i<steps.length;i+=2){
    x+=steps[i];z+=steps[i+1];
    if(radius!==undefined)spoke(x/100-center.x,z/100-center.z,radius);
    if(!coordinate(x/100)||!coordinate(z/100))throw Error('Invalid wall step');
    left=Math.min(x,left);right=Math.max(x,right);top=Math.min(z,top);bottom=Math.max(z,bottom);
  }
  if(radius!==undefined){
    spoke(foot.x-center.x,foot.z-center.z,radius);
    if(Math.abs(Math.abs(turn)-2*Math.PI)>1e-6)throw Error('Invalid rotunda winding');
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

export interface Rotunda extends Wall {
  height:number;eaves:string;
  front:{radius:number;panes:number;glass:number;rim:number;mullion:number;bead:number;entry:number;jamb:number;awning:number};
  sign:{angle:number;width:number;half:number;text:string};
}
export interface StreetRotundas {schema:1;sites:Rotunda[]}

export function wallSites(art?:{walls?:WallFinishes;rotundas?:StreetRotundas;localHeights?:LocalHeights}){
  const sites:(Wall|LocalHeights['walls'][number])[]=art?.walls?.groups.flatMap(group=>group.sites)??[];
  if(art?.rotundas)sites.push(...art.rotundas.sites);
  const plan=art?.localHeights;
  if(plan!==undefined){
    if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.walls)||!count(plan.walls.length,1,32))
      throw Error('Invalid local heights');
    for(const site of plan.walls){
      if(!fields(site,4+Number(site.way!==undefined))||!survey(site)||!range(site.localHeight,0,500)||!site.localHeight)
        throw Error('Invalid local height');
      sites.push(site);
    }
  }
  const ways=sites.flatMap(s=>s.way===undefined?[]:[s.way]);
  if(new Set(sites.map(({foot:f})=>[f.x,f.z,f.count].join(':'))).size!==sites.length||new Set(ways).size!==ways.length)
    throw Error('Duplicate wall finish');
  return sites;
}

// The surveyed ring carries the glazing. Only the roof is a replaceable
// Detail; neither it nor the sign can move the wall or open the door.
export function rotundaMounts(plan:StreetRotundas,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.sites)||!count(plan.sites.length,1,8))
    throw Error('Invalid street rotundas');
  let cost=0;
  for(const site of plan.sites){
    const {front:f,sign,sourceHeight,height,eaves,paint}=site;
    if(!fields(f,9)||!range(f.radius,4,18)||!count(f.panes,12,96)||!range(f.glass,3.3,3.6)||
      !range(f.rim,f.glass+.04,4)||!range(f.mullion,.04,.16)||!range(f.bead,.01,f.mullion-.01)||
      !range(f.entry,-Math.PI,Math.PI)||!range(f.jamb,.53,.7)||!range(f.awning,2.6,5)||
      !range(height,5,30)||sourceHeight!==0&&height!==sourceHeight||typeof eaves!=='string')
      throw Error('Invalid rotunda profile');
    if(!fields(sign,4)||!range(sign.angle,-Math.PI,Math.PI)||!range(sign.width,2,Math.min(f.radius,10))||
      !range(sign.half,.8,sign.width/2-.04)||typeof sign.text!=='string'||!sign.text.trim()||
      !/^[^\x00-\x1f\x7f]{1,48}$/.test(sign.text))throw Error('Invalid rotunda sign');
    const fit=envelope(site,f.radius),model=resolve(eaves);
    fit(model.bounds,0);
    const [,lo,,,hi]=model.bounds;
    if(site.foot.count<12||lo<f.glass||lo>f.rim||hi!==height)throw Error('Invalid rotunda eaves');
    const slots=new Set(['base','band','trim','glass','door','handle',...model.slots]);
    if(Object.keys(paint).length!==slots.size)throw Error('Unexpected rotunda paint');
    for(const k of slots)if(!Object.hasOwn(paint,k)||!count(paint[k],0,0xffffff))throw Error('Missing rotunda paint');
    cost+=model.budget+2*f.panes+5*site.foot.count+64;
    if(cost>4096)throw Error('Rotunda budget exceeded');
  }
  return plan;
}
