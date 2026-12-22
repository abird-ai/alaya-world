// Trestle 1. Parallel spans in local metres, no walking surface.
// Piers carry the ground contact; the deck and load each cast one box.
type Pair=[number,number];
export interface Trestle {
  schema:1;span:Pair;level:number;margin:Pair;
  deck:{at:number[];half:number;depth:number;top:string;soffit:string;edge:string;
    rails:[number,number,number,string][]};
  piers:{at:number[];z:number;radius:number;sides:number;top:number;embed:number;paint:string};
  braces:[number,number,number,number,string][];
  load:{deck:number;at:number[];bounds:[number,number,number,number,number,number];trim:number};
}

function check(value:unknown,path:string):asserts value {
  if(!value)throw Error('Invalid trestle: '+path);
}
const fields=(v:object,n:number)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===n;
const list=(v:unknown[],min:number,max=min)=>Array.isArray(v)&&v.length>=min&&v.length<=max;
const range=(v:number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max;
const tuple=(v:number[],n:number)=>list(v,n)&&v.every(x=>range(x,-512,512));
const stations=(a:number[],max:number,pitch:number)=>list(a,1,max)&&a.every((x,i)=>
  range(x,-512,512)&&(!i||x-a[i-1]>=pitch));

export function readTrestle(input:unknown,paints:string[]):Trestle {
  const t=input as Trestle,paint=(key:string)=>typeof key==='string'&&paints.includes(key);
  check(fields(t,8)&&t.schema===1&&tuple(t.span,2)&&t.span[0]<t.span[1]&&range(t.level,3,64)&&
    tuple(t.margin,2)&&t.margin.every(x=>range(x,0,.5)),'header');
  const {deck:d,level,piers:p,braces,load:l,span:[start,end]}=t;
  check(fields(d,7)&&range(d.half,.25,12)&&stations(d.at,4,2*d.half)&&range(d.depth,.1,level-2.4)&&
    paint(d.top)&&paint(d.soffit)&&paint(d.edge)&&list(d.rails,0,8),'deck');
  for(const [i,r] of d.rails.entries())
    check(list(r,4)&&range(r[0],-d.half,d.half)&&range(r[1],.01,1)&&
      range(r[2],r[1],r[1]+d.depth)&&paint(r[3]),'rails.'+i);
  const under=level-d.depth;
  check(fields(p,7)&&range(p.radius,.1,4)&&Number.isInteger(p.sides)&&range(p.sides,4,32)&&
    range(p.z,d.at[0]-d.half,d.at.at(-1)!+d.half)&&range(p.top,under,level)&&range(p.embed,0,1)&&
    paint(p.paint)&&stations(p.at,16,2*p.radius)&&p.at.every(x=>range(x,start+p.radius,end-p.radius)),'piers');
  check(list(braces,0,8),'braces');
  const supported=(z:number,r:number)=>d.at.some(c=>Math.abs(z-c)+r<=d.half);
  for(const [i,b] of braces.entries())
    check(list(b,5)&&range(b[0],2.4,under-.01)&&range(b[2],under,level)&&range(b[3],.01,Math.min(.5,p.radius))&&
      supported(b[1],b[3])&&paint(b[4]),'braces.'+i);
  for(const z of d.at)check(Math.abs(z-p.z)<=d.half||braces.some(b=>Math.abs(z-b[1])<=d.half),
    'unsupported deck');
  check(fields(l,4)&&Number.isInteger(l.deck)&&range(l.deck,0,d.at.length-1)&&tuple(l.bounds,6)&&
    range(l.trim,0,.1),'load');
  const [x,y,z,u,h,v]=l.bounds;
  check(u>x&&h>y&&y>=0&&y<=1&&h<=12&&v-z>2*l.trim&&v-z<=2*d.half&&
    stations(l.at,8,u-x)&&l.at.every(a=>a+x>=start&&a+u<=end),'load fit');
  // Two four-sided slabs, four rims and one quad per rail. A brace
  // costs two crossed quads. Mounted details have a separate limit.
  check(d.at.length*(12+d.rails.length)+p.at.length*(p.sides+2*braces.length)<=640,'surface budget');
  return t;
}

// Reserve a host's central aisle, inner ellipse and the orbit and
// opening of a well on the positive-z side of the crossing.
export function checkCrossing(t:Trestle,site:{width:number;depth:number;x:number;z:number;opening:number;orbit:number;aisle:number}){
  const {width,depth,x,z,opening,orbit,aisle}=site;
  const {span:[a,b],piers:p,deck:d,margin}=t;
  check(a<x-aisle&&b>x+aisle&&d.at[0]-d.half-margin[0]>=-depth&&
    d.at.at(-1)!+d.half+margin[1]<z-opening,'crossing');
  for(const u of p.at)check(Math.abs(u-x)>aisle+p.radius&&Math.hypot(u-x,p.z-z)>orbit+p.radius&&
    Math.hypot((Math.abs(u-x)+p.radius)/width,(Math.abs(p.z)+p.radius)/depth)<1,'pier clearance');
}
