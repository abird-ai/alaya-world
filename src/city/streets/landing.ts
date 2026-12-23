import {count,fields,range,tuple} from '../design-checks.ts';

// Landing 1: a clear approach to a lift serving a single elevated deck.
// Local metres: frontage midpoint, +x towards end, +z into the building.
interface Point {x:number;z:number}
export interface Landing {
  schema:1;start:Point;end:Point;depth:number;roof:number;lift:number;
  floors:[string,string];finish:number[];
  walls:number[][];benches:number[][];banks:number[][];
  camera:{floor:number;roof:number;lift:number;distance:number;fov:number};
}

export function readLanding(source:unknown){
  const check=(ok:boolean,part:string)=>{if(!ok)throw Error('Invalid landing '+part);};
  const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);
  const color=(n:number)=>count(n,0,0xffffff);
  const plan=source as Landing;
  check(fields(plan,12)&&plan.schema===1&&point(plan.start)&&point(plan.end),'frame');
  const {start,end,depth,roof,lift,floors,finish,walls,benches,banks,camera:g}=plan;
  const half=Math.hypot(start.x-end.x,start.z-end.z)/2;
  check(range(half,6,15)&&range(depth,9,24)&&range(roof,4,12)&&range(lift,3-half,half-3),'deck');
  check(Array.isArray(floors)&&floors.length===2&&floors[0]!==floors[1]&&
    floors.every(t=>typeof t==='string'&&t.trim()===t&&/^[^\x00-\x1f\x7f]{1,40}$/u.test(t)),'names');
  check(tuple(finish,4)&&finish.every(color),'finish');
  check(fields(g,5)&&range(g.roof,-.25,.5)&&range(g.floor,-.25,.5)&&range(g.distance,2,5)&&
    range(g.lift,0,.5)&&range(g.fov,.9,1.45),'camera');
  // Reserve the entire entrance and approach, not just the boarding point.
  check(Array.isArray(walls)&&count(walls.length,1,64)&&walls.every(w=>{
    if(!tuple(w,5))return false;
    const [l,t,r,b,paint]=w;
    return range(l,-half,r-.08)&&range(r,l+.08,half)&&range(t,0,b-.08)&&range(b,t+.08,depth)&&
      (r<=lift-1.5||l>=lift+1.5)&&color(paint);
  }),'wall or approach');
  check(Array.isArray(benches)&&count(benches.length,0,8)&&benches.every((v,i)=>{
    if(!tuple(v,2))return false;
    const [x,z]=v;
    return Math.abs(x-lift)>=3&&Math.abs(x)<=half-1.5&&range(z,2,depth-1)&&
      walls.every(([l,t,r,b])=>l>Math.max(x+1.5,lift)||r<Math.min(x-1.5,lift)||b<z-1.8||t>z+.6)&&
      benches.slice(0,i).every(([a,b])=>Math.abs(z-b)>2.5||(x-lift)*(a-lift)<0);
  }),'seat');
  // Each square bank carries one tree on its horizontal crown.
  check(Array.isArray(banks)&&count(banks.length,0,16)&&banks.every((v,i)=>{
    if(!tuple(v,6))return false;
    const [x,z,r,h,tree,form]=v;
    return range(r,2,6)&&range(h,.1,r*.25)&&range(tree,4,14)&&count(form,0,2)&&
      range(Math.abs(x),half+r+1,26-r)&&range(z,r,depth-r)&&
      banks.slice(0,i).every(([a,b,d])=>Math.max(Math.abs(a-x),Math.abs(b-z))>d+r);
  }),'bank');
  return plan;
}

export function checkEntrance({start,end,lift}:Landing,p:Point){
  const dx=end.x-start.x,dz=end.z-start.z,width=Math.hypot(dx,dz);
  const x=p.x-start.x,z=p.z-start.z;
  if(!range((x*dx+z*dz)/width-width/2-lift,-1,1)||!range((z*dx-x*dz)/width,-16,-1))
    throw Error('Invalid landing entrance');
}
