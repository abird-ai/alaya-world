// Planted strip 1. Each station goes from the front to the back edge
// in local metres. A step ends at a fraction of every station.
type Pair=[number,number];
type Station=[number,number,number,number];
export interface PlantedStrip {
  schema:1;
  stations:Station[];
  placements:{x:number;z:number;side:1|-1;seed:number;runs:Pair[]}[];
  steps:{to:number;y:number;low:number;wall:'slate'|'foliage';canopy:Pair;understory?:[number,number,number]}[];
  contact:number;
  rim:Pair;
  ends:number;
  scatter:{inset:number;density:number;forms:number[]};
  fringe:{drop:number;rise:Pair;pull:Pair;lift:number;stem:[number,number,number]};
}

function check(value:unknown,path:string):asserts value {
  if(!value)throw Error('Invalid planted strip: '+path);
}
const fields=(v:object,n:number)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===n;
const list=(v:unknown[],min:number,max:number)=>Array.isArray(v)&&v.length>=min&&v.length<=max;
const finite=(v:number)=>Number.isFinite(v)&&Math.abs(v)<=512;
const tuple=(v:number[],n:number)=>list(v,n,n)&&v.every(finite);
const count=(v:number,max:number)=>Number.isInteger(v)&&v>0&&v<=max;
const size=(v:number,max:number)=>Number.isFinite(v)&&v>0&&v<=max;
const unit=(v:number)=>Number.isFinite(v)&&v>=0&&v<=1;
const form=(v:number)=>Number.isInteger(v)&&v>=0&&v<32;

// Strictly advancing edges and convex cells keep the contour simple
// and the interpolated faces on the same side of every station.
function cells(stations:Station[]){
  for(const [i,s] of stations.entries()){
    const path='stations.'+i;
    check(tuple(s,4)&&s[0]<s[2],path);
    if(!i)continue;
    const [x,z,u,v]=stations[i-1],[a,b,c,d]=s;
    check(z<b&&v<d,path+': reversed edge');
    const right=(dx:number,dz:number,h:number,k:number)=>dx*k-dz*h< -1e-6;
    check(right(a-x,b-z,u-x,v-z)&&right(a-x,b-z,c-a,d-b)&&
      right(c-u,d-v,u-x,v-z)&&right(c-u,d-v,c-a,d-b),path+': folded cell');
  }
}

export function readPlantedStrip(input:unknown,leaves:number):PlantedStrip{
  const s=input as PlantedStrip;
  check(fields(s,9)&&s.schema===1&&list(s.stations,2,49)&&list(s.placements,1,8)&&
    list(s.steps,1,8)&&count(leaves,6),'header');
  const n=s.stations.length-1,layers=s.steps.length*s.placements.length,total=n*layers;
  // Per cell: top, front, rim, one sheet and at most two stem quads per leaf.
  check(total<=768&&total*(3+3*leaves)+2*layers<=8192,'surface budget');
  check(size(s.contact,32)&&tuple(s.rim,2)&&unit(s.rim[0])&&size(s.rim[1],1)&&count(s.ends,32),'edges');
  const {scatter:a,fringe:f}=s;
  check(fields(a,3)&&unit(a.inset)&&unit(a.density)&&list(a.forms,1,16)&&a.forms.every(form),'scatter');
  check(fields(f,5)&&unit(f.drop)&&tuple(f.rise,2)&&size(f.rise[0],4)&&unit(f.rise[1])&&
    tuple(f.pull,2)&&f.pull.every(unit)&&unit(f.lift)&&tuple(f.stem,3)&&f.stem.every(unit)&&
    f.stem[1]+.001<=f.rise[0]+f.stem[2],'fringe');
  cells(s.stations);
  let last=0,y=0,trees=total;
  for(const [i,t] of s.steps.entries()){
    const path='steps.'+i;
    check(fields(t,t?.understory===undefined?5:6)&&unit(t.to)&&t.to>last&&size(t.y,64)&&t.y>y&&
      finite(t.low)&&t.low>=y-.1&&t.low<=y&&(t.wall==='slate'||t.wall==='foliage')&&
      tuple(t.canopy,2)&&t.canopy[0]>0&&t.canopy[1]>=0&&t.canopy[0]+t.canopy[1]<=5,path);
    if(t.understory!==undefined){
      const u=t.understory;
      check(tuple(u,3)&&form(u[0])&&u[1]>0&&u[2]>=0&&u[1]+u[2]<=5,path+'.understory');
      trees+=n*s.placements.length;
    }
    last=t.to;y=t.y;
  }
  check(last===1,'last step must meet back edge');
  check(trees<=1024,'tree budget');
  for(const [i,p] of s.placements.entries()){
    const path='placements.'+i;
    check(fields(p,5)&&finite(p.x)&&finite(p.z)&&(p.side===1||p.side===-1)&&
      Number.isInteger(p.seed)&&p.seed>=0&&p.seed<=0xffffffff&&list(p.runs,0,24),path);
    let end=0;
    for(const [j,run] of p.runs.entries()){
      check(tuple(run,2)&&run.every(Number.isInteger)&&run[0]>=end&&run[0]<run[1]&&run[1]<=n,path+'.runs.'+j);
      end=run[1];
    }
  }
  return s;
}

// A paired host reserves its central aisle and an orbit around a pool.
// Test full segments, not just vertices: a chord can cut the orbit.
export function checkBanks(s:PlantedStrip,site:{x:number;z:number;radius:number;clear:number;width:number;depth:number}){
  const {x,z,radius,clear,width,depth}=site;
  check(s.placements.length===2&&s.placements[0].side!==s.placements[1].side&&
    size(radius,512)&&size(clear,512)&&size(width,512)&&size(depth,512),'bank pair');
  for(const [i,p] of s.placements.entries()){
    const path='placements.'+i;
    check(p.x===x,path+': bank axis');
    // Reflect about the common axis; the two sides have identical limits.
    function outside(a:number,b:number,c:number,d:number){
      b+=p.z-z;d+=p.z-z;
      const u=c-a,v=d-b,t=Math.max(0,Math.min(1,-(a*u+b*v)/(u*u+v*v)));
      return Math.hypot(a+t*u,b+t*v)>radius;
    }
    for(const [j,[a,b,c,d]] of s.stations.entries()){
      const where=path+'.stations.'+j;
      check(a>=clear&&Math.hypot(a/width,(p.z+b)/depth)<1&&Math.hypot(c/width,(p.z+d)/depth)<1,where+': aisle or boundary');
      if(!j||j===s.stations.length-1)check(outside(a,b,c,d),where+': orbit');
      if(j){
        const [l,h,r,k]=s.stations[j-1];
        check(outside(l,h,a,b)&&outside(r,k,c,d),where+': orbit');
      }
    }
  }
}
