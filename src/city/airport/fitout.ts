import {readBays,type Bays,type Wing,type Mount} from '../../../packages/sdk/src/bays.ts';

// Airport 9–10. Survey cuts still belong to the site. Each terminal has
// its own usable door, canopy, repeated interior and back elevation.
const fixtures=['seat','bowl','column','rail','desk','bed','shop','display','pot'] as const;
type Kind=typeof fixtures[number];
export type Fixture=Mount<Kind>;
export interface Terminal {
  id:number;
  entrance:{gap:[number,number];depth:number;lintel:number;sign:number};
  canopy:{reach:number;pitch:number;drop:number};
  inlay:number[];
  rear:{kind:'window';pitch:number;rails:[number,number][]}|
    {kind:'garden';pitch:number;row:number;sign:[number,number,number,number]};
}
export type Fitted=Terminal&{mounts:Fixture[]};
// Hall IDs select existing facade tiles, not positions in the survey.
export const terminalSlots=4;
type Interior=Omit<Terminal,'id'>&{wings:Wing[]};
export type Fitout=({schema:1;terminals:(Interior&{id:number})[]}|
  {schema:2;terminals:Record<string,Interior>})&{
  bays:Bays<Kind>;
  tower:{sides:number;flutes:number[];ledges:[number,number][];grove:[number,number,number];plinth:number};
  airside:{bridges:([number,number,number,number,number,number]|null)[];
    gear:[number,number][];doors:number[];stripes:[number,'tint'|'gold'|'enamel'][]};
}
export type FittedSite=Pick<Fitout,'airside'|'tower'>&{terminals:Fitted[]};
export const seatMount={bounds:[-.81,0,0,.81,1.14,6],budget:128};
export const railLength=13;
interface Site {
  halls:{id:number;place:string;window:boolean;facing:string;width:number;depth:number;height:number;
    ceiling:{drop:number;wave:number;reflectors:boolean}}[];
  aisle:{opening:number;front:number;rear:number;rows?:number;columns?:number};
  tower:{radius:number;sourceHeight:number};
  apron:{half:number;north:number;south:number;nose:number;stands:{u:number;angle:number}[]};
}

const range=(v:number,a:number,b:number)=>Number.isFinite(v)&&v>=a&&v<=b;
const list=(a:unknown[],n:number,m=n)=>Array.isArray(a)&&a.length>=n&&a.length<=m;
const fields=(v:object,n:number)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===n;
function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error('Invalid airport fitout: '+why);
}

// Contact and admission use the same dimensions. Keep the signed desk
// winding for mirrored finishes. The display is suspended, not a barrier.
export function footprint({kind,x,z,side}:Fixture,ceiling:number){
  switch(kind){
    case 'seat':return {left:x-.79,right:x+.79,start:z,end:z+6,height:1.09};
    case 'rail':return {left:x-.09,right:x+.09,start:z,end:z+railLength,height:.98};
    case 'desk':return {left:x,right:x+side*7,start:z,end:z+2.85,height:1.24};
    case 'column':return {radius:.62,sides:10,height:ceiling};
    case 'bowl':return {radius:1.81,sides:14,height:.65};
    case 'bed':return {radius:2.62,sides:14,height:.64};
    case 'pot':return {radius:2.65,sides:16,height:.75};
  }
}

function checkRoom(room:Fitted,h:Site['halls'][number],{opening,rear}:Site['aisle']){
  const {width:w,depth:d,height}=h,{entrance:e,canopy:c,rear:r,inlay,mounts}=room;
  const name='terminal '+h.id+': ';
  check(room.id===h.id&&fields(e,4)&&list(e.gap,2)&&range(e.gap[0],-12,-6)&&range(e.gap[1],6,12)&&
    (!h.window||e.gap[0]===-opening&&e.gap[1]===opening)&&range(e.depth,.1,.4)&&range(e.lintel,5.8,8)&&
    range(e.sign,Math.max(-e.gap[0],e.gap[1]),16),name+'entrance');
  const ceiling=height-4;
  check(fields(c,3)&&range(c.reach,8,24)&&range(c.pitch,5,16)&&
    range(c.drop,h.ceiling.reflectors?3:2,5)&&h.ceiling.drop+h.ceiling.wave<=c.drop,name+'canopy');
  check(list(inlay,0,16)&&inlay.every(x=>range(x,.2,w-1)),name+'inlay');
  if(h.window)check(r?.kind==='window'&&fields(r,3)&&range(r.pitch,4,32)&&list(r.rails,1,12)&&
    r.rails.every(p=>list(p,2)&&range(p[0],.1,ceiling)&&range(p[1],.02,p[0])),name+'window');
  // Stop short of the back wall, planter radius and visitor clearance.
  else check(r?.kind==='garden'&&fields(r,4)&&range(r.pitch,3,8)&&range(r.row,2,5)&&rear>=r.row+3&&
    list(r.sign,4)&&range(r.sign[0],3,16)&&range(r.sign[1],3,12)&&
    range(r.sign[2],3,18)&&range(r.sign[3],r.sign[2]+.5,ceiling),name+'garden');
  const used=new Set<string>();
  let seats=0;
  for(const m of mounts){
    const {kind,x,z}=m,id=x+','+z;
    check(!used.has(id),name+'duplicate mount '+id);
    used.add(id);
    const f=footprint(m,ceiling);
    // Reserve a ten-metre public strip, including the whole path to the gallery.
    if(f){
      if(f.radius!==undefined)check(Math.abs(x)-f.radius>=5&&Math.abs(x)+f.radius<=w&&
        z>=f.radius&&z+f.radius<=d,name+kind+' clearance');
      else check(Math.min(Math.abs(f.left),Math.abs(f.right))>=5&&f.left*f.right>0&&
        Math.max(Math.abs(f.left),Math.abs(f.right))<=w&&f.start>e.depth&&f.end<=d,name+kind+' clearance');
    }else if(kind==='shop')check(x*m.side>=w-1&&Math.abs(x)<=w&&z>=0&&z+12<=d,name+'shopfront');
    else check(Math.abs(x)+7<=w&&z>=1&&z<d-1,name+'display');
    if(kind==='seat')seats++;
  }
  check(seats<=20,name+'seat budget');
}

// Resolve once, in wall order. Retire the positional form with Airport 9.
function interiors(source:Fitout,halls:Site['halls'],atrium:string){
  check(fields(source,5)&&list(halls,1,terminalSlots),'inventory');
  if(source.schema===1){
    check(list(source.terminals,4)&&halls.length===4&&halls.every((h,i)=>h.id===i+1),'inventory');
    return source.terminals;
  }
  check(source.schema===2&&fields(source.terminals,halls.length),'inventory');
  const signs=new Set<number>(),places=new Set([atrium]);
  return halls.map(({id,place})=>{
    check(Number.isInteger(id)&&range(id,1,terminalSlots)&&!signs.has(id),'sign slot');
    check(typeof place==='string'&&!places.has(place)&&Object.hasOwn(source.terminals,place),'terminal '+place);
    signs.add(id);
    places.add(place);
    const room=source.terminals[place];
    check(fields(room,5),'room '+place);
    return {...room,id};
  });
}

export function airportFitout(input:unknown,site:Site,atrium:string){
  const source=input as Fitout;
  const rooms=interiors(source,site.halls,atrium);
  const {front,rear,rows,columns}=site.aisle;
  check(rows===undefined&&columns===undefined&&range(front,1,200)&&range(rear,1,200)&&
    site.halls.every((h,i)=>h.window===(i===0)&&
      (i===0?h.facing==='north':(h.facing==='east'||h.facing==='west')&&front+rear<h.depth)),'aisle');
  const {tower,airside}=source;
  check(fields(tower,5)&&Number.isInteger(tower.sides)&&range(tower.sides,12,64)&&
    list(tower.flutes,0,32)&&tower.flutes.every((n,i)=>Number.isInteger(n)&&range(n,0,tower.sides-1)&&(!i||n>tower.flutes[i-1]))&&
    list(tower.ledges,0,16)&&tower.ledges.every(p=>list(p,2)&&range(p[0],3,site.tower.sourceHeight)&&range(p[1],10,18))&&
    list(tower.grove,3)&&range(tower.grove[0],site.tower.radius,18)&&Number.isInteger(tower.grove[1])&&
    range(tower.grove[1],3,64)&&range(tower.grove[2],.2,2)&&range(tower.plinth,5,8),'tower');
  check(fields(airside,4)&&list(airside.gear,1,8)&&airside.gear.every(p=>list(p,2)&&range(p[0],0,6)&&range(p[1],5,48))&&
    list(airside.doors,0,8)&&airside.doors.every(t=>range(t,9,47))&&list(airside.stripes,0,6)&&
    airside.stripes.every(p=>list(p,2)&&range(p[0],3,6)&&['tint','gold','enamel'].includes(p[1])),'airframe');
  const {stands,half,north,south,nose}=site.apron;
  check(range(half,40,500)&&north+80<nose&&nose+10<south&&south-north<=500&&
    list(stands,1,8)&&list(airside.bridges,stands.length),'stands');
  for(const [i,p] of airside.bridges.entries()){
    const {u,angle}=stands[i];
    check(range(Math.abs(u)+40,40,half)&&range(angle,-.6,.6)&&(!i||u-stands[i-1].u>=70),'stand '+i);
    if(p===null)continue;
    check(list(p,6)&&range(p[0],-36,-10)&&range(p[1],p[0]+2,p[0]+8)&&range(p[2],-9,-4)&&
      range(p[3],7,15)&&range(p[4],-3.8,-2.9)&&range(p[5],p[3]+1,p[3]+4),'bridge '+i);
  }
  const {place}=readBays(source.bays,fixtures);
  const terminals=rooms.map((room,i)=>{
    check(fields(room,6),'room '+i);
    const {wings,...design}=room;
    const result={...design,mounts:place(wings)};
    checkRoom(result,site.halls[i],site.aisle);
    return result;
  });
  return {source,terminals,tower,airside};
}
