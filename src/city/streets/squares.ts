import {count,fields,range} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

interface Point {x:number;z:number}
export interface Square {
  focus:Point;range:number;centers:Point[];angle:number;radius:number;height:number;
  model:string;paint:Record<string,number>;
  pole?:{width:number;color:number};
  grove?:{centers:Point[];height:number;form:number;detail:number};
}
export interface StreetSquares {schema:1;sites:Square[]}

const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);
const color=(v:number)=>count(v,0,0xffffff);

// Solid monuments and trees cover a complete worker window. A long
// row of poles switches as one: keep even its outermost contact at
// least two held travel radii (150 m each) inside the selection.
export function squareMounts(plan:StreetSquares,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.sites)||!count(plan.sites.length,1,16))
    throw Error('Invalid street squares');
  let cost=0,contacts=0;
  for(const site of plan.sites){
    const {focus,range:visibility,centers,angle,radius,height,model,paint,pole,grove}=site;
    if(!fields(site,8+Number(!!pole)+Number(!!grove))||!point(focus)||!range(visibility,390,2500)||
      !range(angle,-Math.PI,Math.PI)||!range(radius,.04,10)||!range(height,.5,60)||typeof model!=='string')
      throw Error('Invalid square mount');
    const covered=(points:Point[],margin:number)=>Array.isArray(points)&&count(points.length,1,32)&&
      points.every(p=>point(p)&&Math.hypot(p.x-focus.x,p.z-focus.z)+margin<=visibility);
    if(!covered(centers,(pole?300:390)+radius))throw Error('Invalid square range');
    const {bounds:[x,y,z,u,h,v],budget,slots}=resolve(model);
    const reach=Math.max(-x,-z,u,v);
    if(pole){
      if(!fields(pole,2)||!range(radius,.04,.25)||!range(pole.width,.02,radius+.02)||
        !color(pole.color)||y<2.5||h>height||reach>6)throw Error('Invalid square banner');
    }else if(reach>radius+.25||y<-.25||h>height)throw Error('Drawing outside square mount');
    if(!fields(paint,slots.length)||!slots.every(k=>Object.hasOwn(paint,k)&&color(paint[k])))
      throw Error('Invalid square paint');
    contacts+=centers.length;
    cost+=centers.length*(budget+(pole?2:0));
    if(grove){
      if(!fields(grove,4)||!range(grove.height,3,22)||!range(grove.detail,10,390)||!count(grove.form,0,2)||
        !covered(grove.centers,391))throw Error('Invalid square grove');
      contacts+=grove.centers.length;
    }
    if(cost>4096||contacts>128)throw Error('Square budget exceeded');
  }
  return plan;
}
