import {count,fields,range,tuple} from '../design-checks.ts';
import type {Detail} from '../../../packages/sdk/src/detail.ts';

export interface Marquee {
  center:{x:number;z:number};angle:number;range:number;width:number;bottom:number;text:string;post:number;
  paint:{board:number;pole:number;cap:number};
  bunting?:{count:number;pitch:number;half:number;pennants:number;height:number;tip:number;
    rope:number;width:number;colors:number[]};
  crest?:{model:string;box:number[];paint:Record<string,number>};
}
export interface StreetMarquees {schema:1;sites:Marquee[]}

const color=(v:number)=>count(v,0,0xffffff);

// Both contacts must still be present at the edge of a walking window.
// The crest's solid core can be smaller than the openwork around it.
export function marqueeMounts(plan:StreetMarquees,resolve:(id:string)=>Detail){
  if(!fields(plan,2)||plan.schema!==1||!Array.isArray(plan.sites)||!count(plan.sites.length,1,16))
    throw Error('Invalid street marquees');
  let cost=0;
  for(const site of plan.sites){
    const {center,angle,range:radius,width:w,bottom:y,post,text,paint,bunting:b,crest}=site;
    if(!fields(site,8+Number(!!b)+Number(!!crest))||!fields(center,2)||!range(center.x,-40000,40000)||
      !range(center.z,-40000,40000)||!range(angle,-Math.PI,Math.PI)||!range(w,2,40)||!range(y,2.5,20)||
      !range(radius,390+w/2+.3,2500)||!range(post,.04,.17)||typeof text!=='string'||!text.trim()||
      !/^[^\x00-\x1f\x7f]{1,48}$/.test(text)||!fields(paint,3)||![paint.board,paint.pole,paint.cap].every(color))
      throw Error('Invalid marquee mount');
    cost+=64;
    if(b){
      if(!fields(b,9)||!count(b.count,1,32)||!count(b.pennants,1,48)||!range(b.half,1,20)||
        !range(b.pitch,1,30)||Math.hypot((b.count-1)*b.pitch,b.half)>radius||
        !range(b.height,3,20)||!range(b.tip,2.5,b.height-.1)||!range(b.rope,.005,.1)||!range(b.width,.1,1)||
        !Array.isArray(b.colors)||!count(b.colors.length,1,8)||!b.colors.every(color))
        throw Error('Invalid marquee bunting');
      cost+=b.count*(b.pennants+2);
    }
    if(crest){
      const {box,model,paint}=crest;
      if(!fields(crest,3)||typeof model!=='string'||!tuple(box,6))throw Error('Invalid marquee crest');
      const {bounds,slots,budget}=resolve(model);
      if(bounds[0]<-w/2||bounds[3]>w/2||bounds[1]<y||bounds[4]>y+w/4+8||bounds[2]<-1||bounds[5]>1||
        box.some((v,i)=>i<3?v<bounds[i]||v>=box[i+3]:v>bounds[i]))
        throw Error('Marquee crest outside mount');
      if(!fields(paint,slots.length)||!slots.every(k=>Object.hasOwn(paint,k)&&color(paint[k])))
        throw Error('Invalid marquee crest paint');
      cost+=budget;
    }
    if(cost>4096)throw Error('Marquee budget exceeded');
  }
  return plan;
}
