import {readBays,type Bays,type Wing} from '../../../packages/sdk/src/bays.ts';

type P={x:number;z:number};
type Pair=[number,number];
export type Bank=[number[],number];
export type Gate='south'|'expo'|'theatre'|'northWing'|'southWing'|'central';
export type Shop='boutique'|'gallery'|'salon'|'cafe'|'books'|'shop'|'design'|'reception';
export interface Concourse {
  schema:1;
  doors:Record<Gate,Bank>;
  fan:{ties:number[];blades:number;panels:number};
  shops:{street:Shop[];wings:Shop[];rows:Pair[];last:number};
  arches:{ties:[number,number,number,number,number][];coffers:number[];
    lights:[number,number,number,number][];period:number;first:number};
  boat:{hull:[number,number,number][];thwarts:Pair[]};
  roof:{lift:[number,number,number,number];lantern:[number,number,number];
    beds:[number,boolean][];bays:Bays<'bud'|'hedge'>;wings:Wing[]};
  court:{windows:number[];chords:number[];palms:Pair[];pockets:('lamp'|'plain')[]};
}
interface Host {
  lift:{left:number;right:number;front:number;back:number;landing:number};
  turn:number;frames:number;vault:number[][];
}
const list=(a:unknown[],min:number,max=min)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
const count=(x:number,a:number,b:number)=>Number.isInteger(x)&&range(x,a,b);
const fields=(o:object,n:number)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===n;
function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error('Invalid concourse: '+why);
}

// Relative bay widths, absolute stack depths. Both end stacks face
// inwards. The same cuts drive sliding leaves, contact and camera.
export function doorCuts(bank:Bank,width:number,gate:Gate,legacy=false){
  check(list(bank,2)&&list(bank[0],1,6)&&bank[0].every(n=>count(n,1,64))&&
    (legacy?bank[1]>.32:range(bank[1],.66,3)),'bank '+gate);
  const [weights,stack]=bank,total=weights.reduce((a,b)=>a+b,0);
  let sum=0;
  const cuts=[{l:0,r:stack}];
  for(const n of weights){
    sum+=n;
    const x=width*(sum/total);
    const opening=x-stack-cuts.at(-1)!.r;
    check(legacy?opening>1:opening>=2,'clear opening '+gate);
    cuts.push({l:x-stack,r:sum===total?width:x+stack});
  }
  return cuts;
}

// The first guided leg crosses the central bank from the plaza. Keep
// the entire visitor, not only the route centre, between the stacks.
export function checkEntry(cuts:{l:number;r:number}[],lobby:number[][],depth:number){
  const [[x,z],[u,t]]=lobby,d=depth-11-z,h=depth+t-z;
  const s=-5-(x+(u-x)*d/h);
  check(d>0&&d<h&&cuts.some((p,i)=>i&&cuts[i-1].r+.6<s&&s+.6<p.l),'central approach');
}

export function readConcourse(input:unknown,{lift:w,turn,frames,vault}:Host){
  const model=input as Concourse;
  check(fields(model,8)&&model.schema===1&&fields(model.doors,6),'version');
  const {fan,shops,arches:a,boat:b,roof:r,court:c}=model;
  check(fields(fan,3)&&list(fan.ties,1,12)&&fan.ties.every((x,i)=>range(x,.1,1)&&(!i||x>fan.ties[i-1]))&&
    count(fan.blades,1,40)&&count(fan.panels,1,40)&&fan.panels+fan.blades<=64,'fanlight');
  const cycle=(row:Shop[])=>list(row,1,32)&&row.every(s=>
    ['boutique','gallery','salon','cafe','books','shop','design','reception'].includes(s));
  check(fields(shops,4)&&cycle(shops.street)&&cycle(shops.wings)&&count(shops.last,0,64)&&
    list(shops.rows,3)&&shops.rows.every(row=>list(row,2)&&row.every(x=>count(x,-32,32))),'tenants');
  const under=(x:number,y:number)=>{
    const i=vault.findIndex(([s])=>s>=Math.abs(x));
    if(i<0)return false;
    if(!i)return y<=vault[0][1];
    const [l,b]=vault[i-1],[h,t]=vault[i];
    return y<=b+(t-b)*(Math.abs(x)-l)/(h-l);
  };
  check(fields(a,5)&&list(a.ties,1,12)&&a.ties.every(t=>list(t,5)&&range(t[0],0,11)&&range(t[2],0,11)&&
    range(t[1],6.8,t[3])&&under(t[0],t[1])&&under(t[2],t[3])&&t[3]>t[1]&&range(t[4],.01,.15))&&
    list(a.coffers,1,16)&&a.coffers.at(-1)===10.56&&a.coffers.every((t,i)=>t>(i?a.coffers[i-1]:4.65)&&Number.isFinite(t)),'arch');
  check(count(a.period,1,16)&&count(a.first,0,a.period-1)&&list(a.lights,0,8)&&
    a.lights.every(p=>list(p,4)&&range(p[0],-4,4)&&range(p[2],-2,2)&&range(p[1],7+Math.abs(p[2]),p[3]-1-Math.abs(p[2]))&&
      range(p[3],8,15)&&under(p[0],p[3]))&&Math.ceil(frames/a.period)*a.lights.length<=256,'pendants');
  check(fields(b,2)&&list(b.hull,4,20)&&b.hull.every((p,i)=>list(p,3)&&range(p[0],-3.35,3.35)&&
    (!i||p[0]>b.hull[i-1][0])&&range(p[1],.02,1)&&range(p[2],.38,1.2))&&
    b.hull[0][0]<=-2&&b.hull.at(-1)![0]>=2.4,'hull');
  check(list(b.thwarts,1,6)&&b.thwarts.every((p,i)=>list(p,2)&&range(p[0],-1.6,1.6)&&
    (!i||p[0]-b.thwarts[i-1][0]>=.5)&&range(p[1],.62,.95)&&
    b.hull.some(([x,width],j)=>j&&b.hull[j-1][0]<=p[0]&&x>=p[0]&&
      p[1]<=Math.min(width,b.hull[j-1][1])+.1)),'thwarts');
  check(fields(r,5)&&list(r.lift,4)&&range(r.lift[0],20.7,24)&&range(r.lift[1],.07,.2)&&
    count(r.lift[2],1,6)&&count(r.lift[3],4,16)&&w.left>=-8.6&&w.right+r.lift[1]+.45<=turn&&
    turn<=-2.65&&w.landing<=15.2&&w.front>=16.4&&w.back<=22,'lift clearance');
  check(list(r.lantern,3)&&count(r.lantern[0],4,32)&&range(r.lantern[1],5,7)&&
    range(r.lantern[2],r.lantern[1]+.1,8),'lantern');
  check(list(r.beds,0,20)&&r.beds.every((p,i)=>list(p,2)&&range(p[0],.02,.92)&&
    (!i||p[0]-r.beds[i-1][0]>=.04)&&typeof p[1]==='boolean'),'roof beds');
  const pots=readBays(r.bays,['bud','hedge'] as const).place(r.wings);
  check(pots.length<=48&&pots.every(({x,z},i)=>Math.abs(x)===9&&range(z,22,53)&&
    !pots.some((p,j)=>j<i&&p.x===x&&Math.abs(p.z-z)<1)),'roof edge');
  check(fields(c,4)&&list(c.windows,3)&&c.windows.every(n=>count(n,1,10))&&c.windows.reduce((a,b)=>a+b,0)===12&&
    list(c.chords,2,9)&&c.chords.every((n,i)=>count(n,0,8)&&(!i||n>c.chords[i-1]))&&
    list(c.palms,0,4)&&c.palms.every(p=>list(p,2)&&range(p[0],.15,.85)&&range(p[1],2,10))&&
    list(c.pockets,1,8)&&c.pockets.every(s=>s==='lamp'||s==='plain'),'atrium');
  return {model,pots};
}

// The west window follows three surveyed facets. Use the same raked
// section to cut both openings and to draw the glass above the bridge.
export function atriumFrame([a,b,c,d,e,f]:P[],[first,middle,last]:number[]){
  const mix=(a:P,b:P,t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const split=first+middle;
  const court=(t:number,k:number)=>{
    const west=k<=first?mix(a,f,k/first):k<=split?mix(f,e,(k-first)/middle):mix(e,d,(k-split)/last);
    return mix(west,mix(b,c,k/12),t);
  };
  const window=(t:number,k:number,y:number)=>court(t+(.13-.23*t)*Math.min(1,Math.max(0,(y-6.4)/22)),k);
  return {court,window,cuts:[0,first,split,12]};
}

interface Bridge {
  atrium:{openings:number[];clear:number};
  path:(P&{y:number})[];half:number;
}
export function checkAtrium({window}:ReturnType<typeof atriumFrame>,{path,half,atrium}:Bridge){
  for(const side of [0,1]){
    const first=atrium.openings[side],last=first+atrium.clear;
    check(count(first,0,9)&&count(last,first+3,12),'atrium cut');
    // In the bridge frame, the entire opening must straddle the path.
    // Check both ends of the headroom interval; the screens rake linearly.
    const a=path[side+1],b=path[side+2],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    check(d>0&&a.y===b.y&&a.y>=13.6&&a.y+3<=28&&half===3,'bridge profile');
    for(const y of [a.y,a.y+3]){
      const offset=(i:number)=>{
        const q=window(side,i,y);
        return ((q.z-a.z)*dx-(q.x-a.x)*dz)/d;
      };
      check(offset(first)>half+.38&&offset(last)<-half-.38,'bridge opening '+side);
    }
  }
}
