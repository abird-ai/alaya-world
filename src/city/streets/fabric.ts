import {count,fields,range,tuple} from '../design-checks.ts';

const finishes=['lime','render','precast','ribbed','paint','stone','trim','tile','clay','granite','rose','flags','kerb','zebra'] as const;
const forms=['historic','modern','ribbed','ordinary'] as const;
const signs=['books','wine','deli','coffee','bread','goods','ceramics','seafood','sky'] as const;
type Shop=[title:string,sign:typeof signs[number],paint:number,stock:'paper'|'bottles'|'boxes'];
type Point=[number,number];
type Course=[pitch:number,width:number,paint:number];
type Pattern={pitch:number;repeat:('lamp'|'posts'|'hydrant'|'gap')[]};
export interface Fabric {
  schema:1;frame:string;walk:string;credit:string;
  quarters:{style:'historic'|'modern'|'ordinary';below:number;ring:Point[]}[];
  shopping:string[];rose:string[];shops:Shop[];
  palette:Record<typeof finishes[number],number[]>;
  houses:Record<typeof forms[number],[bay:number,storey:number]>&{
    height:number;shopWidths:Point;roofPitch:Point;
  };
  paving:{sett:Course;slab:Course;footway:number;service:number;road:number};
  furniture:{lanes:Pattern;roads:Pattern;exceptions:string[]};
}

const name=(s:string)=>typeof s==='string'&&s.length>0&&s.length<=64&&s===s.trim()&&!/[\x00-\x1f\x7f]/.test(s);
const names=(a:string[])=>Array.isArray(a)&&a.length<=128&&a.every(name)&&new Set(a).size===a.length;
const rgb=(n:number)=>count(n,0,0xffffff);
const course=(c:Course)=>tuple(c,3)&&range(c[0],.15,1)&&range(c[1],.18,1.25)&&rgb(c[2]);
const pattern=(p:Pattern)=>fields(p,2)&&range(p.pitch,18,120)&&Array.isArray(p.repeat)&&
  count(p.repeat.length,1,16)&&p.repeat.every(s=>s==='lamp'||s==='posts'||s==='hydrant'||s==='gap');

// Strict convexity: every other vertex must lie on the inside of each
// directed edge. This also rejects crossed stars and duplicate corners.
function district(r:Point[]){
  if(!Array.isArray(r)||!count(r.length,3,16)||!r.every(p=>tuple(p,2)&&p.every(n=>Math.abs(n)<=50000)))return false;
  return r.every(([x,z],i)=>{
    const j=(i+1)%r.length,[u,v]=r[j];
    return r.every(([a,b],k)=>k===i||k===j||(u-x)*(b-z)-(v-z)*(a-x)>.01);
  });
}

export function readFabric(value:unknown,frame:string,walk:string){
  const f=value as Fabric;
  if(!fields(f,12)||f.schema!==1||f.frame!==frame||f.walk!==walk||!name(f.credit)||!f.credit.includes('ODbL')||
    !Array.isArray(f.quarters)||f.quarters.length>24||f.quarters.some(q=>!fields(q,3)||!range(q.below,3,300)||
      q.style!=='historic'&&q.style!=='modern'&&q.style!=='ordinary'||!district(q.ring)))throw Error('Invalid fabric district');
  if(!names(f.shopping)||!names(f.rose)||!Array.isArray(f.shops)||!count(f.shops.length,1,32)||
    f.shops.some(s=>!Array.isArray(s)||s.length!==4||!name(s[0])||s[0].length>24||!signs.includes(s[1])||
      !rgb(s[2])||s[3]!=='paper'&&s[3]!=='bottles'&&s[3]!=='boxes'))throw Error('Invalid fabric shop');
  const {houses:h,palette,paving:p,furniture:r}=f;
  if(!fields(palette,finishes.length)||finishes.some(k=>!Array.isArray(palette[k])||
    !count(palette[k].length,1,32)||!palette[k].every(rgb)))throw Error('Invalid fabric palette');
  if(!fields(h,7)||!range(h.height,12,80)||forms.some(k=>!tuple(h[k],2)||!range(h[k][0],2,4.2)||!range(h[k][1],2.8,4))||
    !tuple(h.shopWidths,2)||!h.shopWidths.every(x=>range(x,6,12))||
    !tuple(h.roofPitch,2)||!h.roofPitch.every(x=>range(x,.32,1)))throw Error('Invalid fabric elevation');
  if(!fields(p,5)||!course(p.sett)||!course(p.slab)||!rgb(p.footway)||!rgb(p.service)||!rgb(p.road)||
    !fields(r,3)||!pattern(r.lanes)||!pattern(r.roads)||!names(r.exceptions))throw Error('Invalid fabric street');
  return f;
}
