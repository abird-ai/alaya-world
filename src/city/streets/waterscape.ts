import {count,fields,range,tuple} from '../design-checks.ts';

interface Zone {
  at:'visitor'|'eye';box:number[];
  reach?:number[];clarity?:number[];
}
interface Plane {center:number[];normal:number[]}
interface Panel {finish:'shade'|'rim'|'light';rect:number[];feather:number[]}
export const maxPanels=8;
export interface Waterscape {
  schema:1;
  visibility?:{far:number;zones:Zone[]};
  reflection?:{
    surface:'sea'|'bay'|'lake';
    screen?:Plane&{range:number;panels:Panel[]};
    strip?:Plane&{fade:number[];spacing:number;heights:number[]};
  };
}

const coordinate=(x:number)=>range(x,-40000,40000);
const ordered=(x:number,i:number,a:number[])=>!i||x>a[i-1];
const fade=(v:number[],size:number)=>tuple(v,size)&&v[0]>=0&&v[0]<v[1]&&v[1]<=5000;
function zone(z:Zone){
  if(!z||!fields(z,2+Number(z.reach!==undefined)+Number(z.clarity!==undefined))||
    z.at!=='visitor'&&z.at!=='eye'||!tuple(z.box,4)||!z.box.every(coordinate))return false;
  const [w,n,e,s]=z.box;
  return w<=e&&n<=s&&(z.reach!==undefined||z.clarity!==undefined)&&
    (z.reach===undefined||fade(z.reach,3)&&range(z.reach[2],1,5000))&&
    (z.clarity===undefined||fade(z.clarity,2));
}
function plane(p:Plane,size:number){
  return fields(p,size)&&tuple(p.center,2)&&p.center.every(coordinate)&&tuple(p.normal,2)&&
    Math.abs(Math.hypot(...p.normal)-1)<.001;
}
function panel(p:Panel){
  if(!fields(p,3)||!tuple(p.rect,4)||!tuple(p.feather,2)||!p.feather.every(n=>range(n,.1,500)))return false;
  const [x,y,w,h]=p.rect;
  return (p.finish==='shade'||p.finish==='light'||p.finish==='rim'&&w>=7)&&
    range(x,-5000,5000)&&range(y,0,1000)&&range(w,.1,5000)&&range(h,.1,1000);
}

export interface Coverage {
  bounds:{west:number;north:number;east:number;south:number};range:number;bayRange:number;
}
function coverage(c:Coverage){
  if(!fields(c,3)||!fields(c.bounds,4)||!range(c.range,0,5000)||!range(c.bayRange,0,5000))return false;
  const {west,north,east,south}=c.bounds;
  return c.range>0&&c.bayRange>0&&[west,north,east,south].every(coordinate)&&west<east&&north<south;
}

// Old estuaries read both the marina and reservoir views or neither.
export function readWaterscape(value:unknown,water?:object,lake?:unknown){
  if(water){
    const {coverage:c,reflection,view}=water as {coverage?:Coverage;reflection?:unknown;view?:unknown};
    if(c!==undefined){
      if(!coverage(c)||!fields(water,1)||lake!==undefined)throw Error('Invalid basin coverage');
    }else if(!view||!reflection||!lake||value!==undefined)throw Error('Incompatible basin views');
  }
  if(value===undefined)return;
  const w=value as Waterscape;
  if(!w||w.schema!==1||!fields(w,1+Number(w.visibility!==undefined)+Number(w.reflection!==undefined))||
    !w.visibility&&!w.reflection)throw Error('Invalid waterscape');
  const {visibility:v,reflection:r}=w;
  if(v!==undefined&&(!fields(v,2)||!range(v.far,100,6600)||!Array.isArray(v.zones)||
    !count(v.zones.length,1,8)||!v.zones.every(zone)))throw Error('Invalid visibility zones');
  if(r!==undefined){
    if(!r||!fields(r,1+Number(r.screen!==undefined)+Number(r.strip!==undefined))||
       !r.screen&&!r.strip||r.surface!=='bay'&&r.surface!=='sea'&&r.surface!=='lake')throw Error('Invalid reflection');
    const {screen:s,strip:b}=r;
    if(s!==undefined&&(!plane(s,4)||!range(s.range,1,5000)||!Array.isArray(s.panels)||
      !count(s.panels.length,1,maxPanels)||!s.panels.every(panel)))throw Error('Invalid reflection screen');
    if(b!==undefined&&(!plane(b,5)||!tuple(b.fade,4)||!b.fade.every(coordinate)||!b.fade.every(ordered)||
      !range(b.spacing,5,500)||!tuple(b.heights,2)||!b.heights.every(ordered)||
      !b.heights.every(n=>range(n,1,1000))))throw Error('Invalid reflection strip');
  }
  return w;
}
