// Activities 1 · bounded data in a local XZ frame. The host owns ground,
// actor leases and clock; a cue cannot grant access or install a provider.
export interface Regular {id:string;name:string;look:number;skill:number;stamina:number;partner?:string}
export interface Doubles {kind:'doubles';seed:number;players:Regular[]}
export interface Net {id:string;name:string;x:number;z:number;angle:number;height:number;span:number;program?:Doubles}
export interface Friend {id:string;name:string;look:number;pace:number;partner?:string}
export interface Spot {id:string;u:number;v:number;capacity:number}
export type Action='meet'|'walk'|'wait'|'greet'|'wave'|'watch'|'clap'|'stretch'|'rest'|'leave';
export interface Cue {
  do:Action;seconds:number;at?:string;alternate?:string;who?:string;
  line?:string; // Caption for do only, never otherwise.
  when?:'together'|'partner'|'rain'|'clear'|'visitor';otherwise?:'wait'|'wave'|'rest'|'leave';repeat?:number;
}
export interface Routine {
  id:string;name:string;description?:string;x:number;z:number;angle:number;cast:string[];
  days:number[];hours:[number,number];months?:number[];spots:Spot[];steps:Cue[];
}
export interface Activities {
  schema:1;frame:string;walk:string;nets:Net[];people?:Friend[];routines?:Routine[];sand?:[number,number][][];
}

const range=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max;
const count=(n:number,min:number,max:number)=>Number.isInteger(n)&&range(n,min,max);
const list=(a:unknown[],min:number,max:number)=>Array.isArray(a)&&range(a.length,min,max);
const fields=(o:object,n:number,...optional:unknown[])=>o&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).length===n+optional.filter(v=>v!==undefined).length;
const slug=(s:string)=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s);
const name=(s:string)=>typeof s==='string'&&/^[\p{L}\p{M}\p{N}\p{Pd} .,'’·&()#]{1,42}$/u.test(s)&&
  s===s.trim()&&/[\p{L}\p{N}]/u.test(s);

const plainText=(s:string)=>typeof s==='string'&&/^[^\p{C}\p{Zl}\p{Zp}<>{}\[\]`*_\\]{1,160}$/u.test(s)&&
  s===s.trim()&&!/\/\/|\b(?:https?|ftp|file|javascript|vbscript|data|blob|mailto|tel|sms)\s*:|[\p{L}\p{N}]\.\p{L}{2,}/iu.test(s);

function calendar(values:number[],min:number,max:number){
  if(!list(values,1,max-min+1)||new Set(values).size!==values.length)return false;
  for(const n of values)if(!count(n,min,max))return false;
  return true;
}

const actions:Action[]=['meet','walk','wait','greet','wave','watch','clap','stretch','rest','leave'];
// A named friend can take the full exit instead of a short gesture once.
// A whole-group departure jumps to the final cue, already counted below.
export function routineBudget(steps:Cue[]){
  let expanded=0,seconds=0;
  const exit=steps.at(-1)?.seconds??0;
  for(const cue of steps){
    const count=cue.repeat??1;
    expanded+=count;seconds+=cue.seconds*count;
    if(cue.who&&cue.otherwise==='leave')seconds+=Math.max(0,exit-cue.seconds);
  }
  return {expanded,seconds};
}

function checkRoutine({id,description,cast,days,hours,months,spots,steps}:Routine){
  if(description!==undefined&&!plainText(description))throw Error('Invalid routine description: '+id);
  if(!calendar(days,0,6)||months!==undefined&&!calendar(months,1,12)||
    !list(hours,2,2)||!count(hours[0],0,23)||!count(hours[1],hours[0]+1,24))throw Error('Invalid routine schedule: '+id);
  if(!list(spots,2,12))throw Error('Invalid routine spots: '+id);
  const anchors=new Map<string,Spot>();
  for(const spot of spots){
    // Six slots at 1.05 m centres fit inside ±8 m even at the outermost anchor.
    if(!fields(spot,4)||!slug(spot.id)||anchors.has(spot.id)||!range(spot.u,-4.8,4.8)||
      !range(spot.v,-6.5,6.5)||!count(spot.capacity,1,6))throw Error('Invalid routine spot: '+id);
    anchors.set(spot.id,spot);
  }
  if(!list(steps,2,24))throw Error('Invalid routine steps: '+id);
  for(const [i,cue] of steps.entries()){
    const path=id+'.steps.'+i;
    if(!cue||!fields(cue,2,cue.at,cue.alternate,cue.who,cue.when,cue.otherwise,cue.repeat,cue.line)||
      !actions.includes(cue.do)||!range(cue.seconds,.5,30))throw Error('Invalid routine cue: '+path);
    if(cue.line!==undefined&&!plainText(cue.line))throw Error('Invalid routine line: '+path);
    const {do:action,at,alternate,who,when,otherwise,repeat}=cue;
    const end=action==='meet'||action==='leave',move=end||action==='walk';
    if((action==='meet')!==(i===0)||(action==='leave')!==(i===steps.length-1)||
      end&&(when!==undefined||repeat!==undefined))throw Error('Invalid routine endpoints: '+path);
    if(move){
      const capacity=end?cast.length:1;
      const fits=(key:string)=>(anchors.get(key)?.capacity??0)>=capacity;
      if(at===undefined||!fits(at)||alternate!==undefined&&(alternate===at||!fits(alternate)))
        throw Error('Invalid routine destination or capacity: '+path);
    }else if(alternate!==undefined||at!==undefined&&(action!=='watch'||!anchors.has(at)))
      throw Error('Invalid routine target: '+path);
    if(who!==undefined&&(move||!cast.includes(who)))throw Error('Invalid routine actor: '+path);
    if(when!==undefined&&!['together','partner','rain','clear','visitor'].includes(when)||
      otherwise!==undefined&&(when===undefined||!['wait','wave','rest','leave'].includes(otherwise)))
      throw Error('Invalid routine condition: '+path);
    if(repeat!==undefined&&!count(repeat,1,6))throw Error('Invalid routine repeat: '+path);
  }
  const {expanded,seconds}=routineBudget(steps);
  if(expanded>48||seconds>300)throw Error('Exceeded routine budget: '+id+'.steps');
}

function partners(group:(Friend|Regular)[]){
  for(const {id,partner} of group)if(partner!==undefined&&(partner===id||!group.some(p=>p.id===partner)))
    throw Error('Invalid activity partner: '+id);
}

type Site=Net|Routine;
// Reserve the whole oriented site, including waiting (5.9,±3.8), approach
// (-7,2) and exit (-7,-3). Neither the programme nor a drawing moves these.
const half=(site:Site)=>'span' in site?[8,11]:[8,8];
function separated(a:Site,b:Site){
  const [u,v]=half(a),[w,h]=half(b),dx=b.x-a.x,dz=b.z-a.z;
  const c=Math.cos(a.angle),s=Math.sin(a.angle),delta=b.angle-a.angle;
  const along=Math.abs(Math.cos(delta)),across=Math.abs(Math.sin(delta));
  // Project onto a's two axes. Allow a common edge despite rotation roundoff.
  return Math.abs(dx*c+dz*s)>=u+w*along+h*across-1e-9||Math.abs(dz*c-dx*s)>=v+w*across+h*along-1e-9;
}

type Vertex=[number,number];
function side(a:Vertex,b:Vertex,p:Vertex){
  const dx=b[0]-a[0],dz=b[1]-a[1],cross=dx*(p[1]-a[1])-dz*(p[0]-a[0]);
  return Math.abs(cross)<=1e-10*(Math.abs(dx)+Math.abs(dz))?0:Math.sign(cross);
}
function touch(a:Vertex,b:Vertex,c:Vertex,d:Vertex){
  for(let k=0;k<2;k++)if(Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k]))return false;
  return side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0;
}
function surrounds(ring:Vertex[],[x,z]:Vertex){
  let inside=false;
  for(let i=0;i<ring.length;i++){
    const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length];
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))inside=!inside;
  }
  return inside;
}
function checkSand(sand:Vertex[][]){
  if(!list(sand,1,4))throw Error('Invalid sand ring count');
  for(const [index,ring] of sand.entries()){
    if(!list(ring,3,48))throw Error('Invalid sand ring: '+index);
    for(const p of ring)if(!list(p,2,2)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))throw Error('Invalid sand vertex: '+index);
    for(let k=0;k<2;k++){
      const axis=ring.map(p=>p[k]);
      if(Math.max(...axis)-Math.min(...axis)>180)throw Error('Oversized sand ring: '+index);
    }
    const n=ring.length;
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n],c=ring[(i+2)%n];
      // Adjacent edges may continue straight, but not reverse or collapse.
      if(!side(a,b,c)&&(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<=0)
        throw Error('Degenerate sand ring: '+index);
      for(let j=i+2;j<n;j++){
        if(i===0&&j===n-1)continue;
        if(touch(a,b,ring[j],ring[(j+1)%n]))throw Error('Self-intersecting sand ring: '+index);
      }
    }
    for(let j=0;j<index;j++){
      const other=sand[j];
      if(surrounds(other,ring[0])||surrounds(ring,other[0])||
        ring.some((a,i)=>other.some((b,k)=>touch(a,ring[(i+1)%n],b,other[(k+1)%other.length]))))
        throw Error('Overlapping sand rings: '+j+' and '+index);
    }
  }
}

export function checkActivityBounds({nets,routines=[],sand=[]}:Activities,inside:(point:{x:number;z:number})=>boolean){
  for(const ring of sand)for(const [x,z] of ring)if(!inside({x,z}))throw Error('Activity sand outside bounds');
  for(const site of [...nets,...routines]){
    const [u,v]=half(site),c=Math.cos(site.angle),s=Math.sin(site.angle);
    for(const a of [-u,u])for(const b of [-v,v]){
      if(!inside({x:site.x+a*c-b*s,z:site.z+a*s+b*c}))throw Error('Activity outside bounds: '+site.id);
    }
  }
}

export function readActivities(input:unknown,frame:string,walk:string):Activities{
  const plan=input as Activities;
  if(!plan||plan.schema!==1||plan.frame!==frame||plan.walk!==walk||typeof frame!=='string'||typeof walk!=='string'||
    !count(frame.length,1,128)||!count(walk.length,1,128))throw Error('Invalid activities frame or walk');
  const {nets,routines=[],people=[]}=plan;
  if(!fields(plan,4,plan.people,plan.routines,plan.sand)||!list(nets,0,7)||!list(routines,0,8)||!nets.length&&!routines.length)
    throw Error('Invalid activity sites');
  if(plan.sand!==undefined)checkSand(plan.sand);
  if(routines.length?!list(people,1,32):plan.people!==undefined)throw Error('Invalid activity people');

  const ids=new Set<string>(),sites:Site[]=[];
  function claim({id,name:label}:Site|Regular|Friend){
    if(!slug(id)||!name(label))throw Error('Invalid activity id or name');
    if(ids.has(id))throw Error('Duplicate activity id: '+id);
    ids.add(id);
  }
  function place(site:Site){
    claim(site);
    if(!range(site.x,-40000,40000)||!range(site.z,-40000,40000)||!range(site.angle,-Math.PI,Math.PI))
      throw Error('Invalid activity placement: '+site.id);
    for(const other of sites)if(!separated(site,other)&&!separated(other,site))
      throw Error('Overlapping activities: '+other.id+' and '+site.id);
    sites.push(site);
  }
  for(const net of nets){
    if(!net||!fields(net,7,net.program)||!range(net.height,2.1,2.5)||!range(net.span,9,10))
      throw Error('Invalid activity net');
    place(net);
    const p=net.program;
    if(p===undefined)continue;
    if(!fields(p,3)||p.kind!=='doubles'||!count(p.seed,1,2147483647))throw Error('Invalid activity program: '+net.id);
    if(!list(p.players,6,6))throw Error('Invalid activity cast size');
    for(const player of p.players){
      if(!player||!fields(player,5,player.partner)||!count(player.look,0,5)||!range(player.skill,.25,1)||!range(player.stamina,.25,1))
        throw Error('Invalid activity regular');
      claim(player);
    }
    partners(p.players);
  }
  const pool=new Set<string>(),used=new Set<string>();
  for(const person of people){
    if(!person||!fields(person,4,person.partner)||!count(person.look,0,5)||!range(person.pace,.65,1.65))
      throw Error('Invalid activity friend');
    claim(person);
    pool.add(person.id);
  }
  partners(people);
  for(const site of routines){
    if(!site||!fields(site,10,site.months,site.description))throw Error('Invalid activity routine');
    place(site);
    if(!list(site.cast,1,6)||new Set(site.cast).size!==site.cast.length)throw Error('Invalid routine cast: '+site.id);
    for(const id of site.cast){
      if(!pool.has(id))throw Error('Unknown routine cast member: '+site.id);
      used.add(id);
    }
    checkRoutine(site);
  }
  for(const id of pool)if(!used.has(id))throw Error('Unused activity friend: '+id);
  checkActivityBounds(plan,({x,z})=>range(x,-40000,40000)&&range(z,-40000,40000));
  return plan;
}
