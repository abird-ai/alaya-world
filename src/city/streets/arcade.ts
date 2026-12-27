import {count,fields,range,tuple} from '../design-checks.ts';

type P={x:number;z:number};
export interface Company {
  center:[number,number];radius:number;
  people:[x:number,z:number,yaw:number,variant:number,role?:'vendor'][];
}
export interface Arcade {
  ring:P[];parcels?:P[][];opposite?:[number,number,number,number];company?:Company;
}

// The floor belongs to a row of adjacent lots, not a replacement bounding
// box supplied independently of them. Bind each lot to the atlas as well.
export function joinedFront({ring,parcels,opposite,company}:Arcade){
  const same=(p:P,q:P)=>p.x===q.x&&p.z===q.z;
  const corners=(row:P[])=>Array.isArray(row)&&row.length===4&&row.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z));
  if(!corners(ring)||!Array.isArray(parcels)||!count(parcels.length,2,4)||!parcels.every(corners))return false;
  const [a,b,c,d]=ring,depth=Math.hypot(a.x-d.x,a.z-d.z);
  const x=(a.x-d.x)/depth,z=(a.z-d.z)/depth;
  const along=(p:P)=>(p.x-a.x)*z-(p.z-a.z)*x,back=(p:P)=>(a.x-p.x)*x+(a.z-p.z)*z;
  if(!range(depth,3,48)||!range(along(b),2,48)||!range(along(c),2,48))return false;
  let left=a,rear=d;
  for(const [l,r,v,u] of parcels){
    if(!same(l,left)||!same(u,rear)||along(r)-along(l)<1||along(v)-along(u)<1||
      Math.abs(back(r))>1||Math.abs(back(v)-depth)>1||Math.abs(along(r)-along(v))>1)return false;
    left=r;rear=v;
  }
  if(!same(left,b)||!same(rear,c))return false;
  if(opposite!==undefined&&(!tuple(opposite,4)||!range(opposite[0],-96,96)||
    !range(opposite[1],opposite[0]+1,96)||!range(opposite[2],1,96)||!range(opposite[3],1,96)))return false;
  if(company===undefined)return true;
  const inside=(u:number,v:number)=>range(u,0,along(b))&&range(v,-depth,0);
  return fields(company,3)&&tuple(company.center,2)&&inside(...company.center)&&range(company.radius,5,48)&&
    Array.isArray(company.people)&&count(company.people.length,1,6)&&company.people.every(p=>
      Array.isArray(p)&&(p.length===4||p.length===5&&p[4]==='vendor')&&inside(p[0],p[1])&&
      range(p[2],-6.284,6.284)&&count(p[3],0,63));
}
