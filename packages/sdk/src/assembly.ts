// Assembly 1 · placed Structure members in one local metre frame.
// Grade is a finish, never a grant of support. A solid's edge is
// also its contact. A numeric layer indexes an overhead camera volume.
type P = {x:number;z:number};
type Point = P & {y:number};
type Base = P[] | {center:P;radius:number;sides:number};
type Member = {color:number|string} & (
  | {kind:'slab';base:Base;y:number}
  | {kind:'edge';base:Base;y:number;depth:number}
  | {kind:'sheet';a:Point;b:Point;c:Point;d:Point;finish:'rooflight'|'glass'|'steel';bays:number}
  | {kind:'rod';a:Point;b:Point;radius:number}
);
export interface Assembly {
  schema:1;
  overheads:[number,number,number,number,number,number][];
  groups:{id:string;layer:'grade'|'solid'|number;at:[number,number][];parts:Member[]}[];
}

function check(ok:unknown,path:string): asserts ok {
  if(!ok) throw Error('Invalid assembly: '+path);
}
const list=(a:unknown[],min:number,max:number)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
const tuple=(a:number[],n:number)=>list(a,n,n)&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=512);
const keys=(p:object,n:number)=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===n;
const point=(p:P)=>keys(p,2)&&tuple([p.x,p.z],2);
const vertex=(p:Point)=>keys(p,3)&&tuple([p.x,p.y,p.z],3);
const size=(n:number)=>n>0&&n<=512&&Number.isFinite(n);
const inside=(x:number,z:number,b:number[])=>x>=b[0]&&x<=b[3]&&z>=b[2]&&z<=b[5];

// Convex ordered perimeters only. In particular a bow tie is not a floor.
function contour(base:Base,path:string) {
  if(!Array.isArray(base)){
    check(keys(base,3)&&point(base.center)&&size(base.radius)&&Number.isInteger(base.sides)&&
      base.sides>=3&&base.sides<=32,path);
    return base.sides;
  }
  check(list(base,3,16)&&base.every(point),path);
  let sign=0;
  for(const [i,a] of base.entries()){
    const b=base[(i+1)%base.length];
    for(const p of base)if(p!==a&&p!==b){
      const cross=(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
      if(!sign)sign=Math.sign(cross);
      check(sign*cross>1e-6,path);
    }
  }
  return base.length;
}

export function readAssembly(input:unknown):Assembly {
  const a=input as Assembly;
  check(a?.schema===1&&keys(a,3)&&list(a.groups,1,64)&&list(a.overheads,0,32),'header');
  for(const [i,b] of a.overheads.entries())
    check(tuple(b,6)&&b[0]<b[3]&&b[1]>=2.4&&b[1]<b[4]&&b[2]<b[5],'overheads.'+i);
  let instances=0,surfaces=0;
  const names=new Set<string>(),used=new Set<number>();
  for(const [i,g] of a.groups.entries()){
    check(keys(g,4),'groups.'+i);
    const {id,layer,at,parts}=g;
    check(typeof id==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(id)&&!names.has(id),'groups.'+i);
    names.add(id);
    check(list(at,1,64)&&at.every(v=>tuple(v,2))&&(instances+=at.length)<=128,id+'.at');
    check(list(parts,1,32)&&parts.every(p=>p&&typeof p==='object'),id+'.parts');
    const box=typeof layer==='number'?a.overheads[layer]:undefined;
    if(typeof layer==='number'){
      check(Number.isInteger(layer)&&box,id+'.layer');
      used.add(layer);
    }else check(layer==='grade'||layer==='solid'&&parts.length===1&&parts[0].kind==='edge',id+'.layer');
    for(const [j,p] of parts.entries()){
      const path=id+'.parts.'+j;
      check(typeof p.color==='string'?/^[a-z][a-zA-Z0-9]{0,31}$/.test(p.color):
        Number.isInteger(p.color)&&p.color>=0&&p.color<=0xffffff,path+'.color');
      let cost=1;
      if(p.kind==='edge'||p.kind==='slab'){
        check(Number.isFinite(p.y)&&Math.abs(p.y)<=512,path);
        if(p.kind==='edge')check(keys(p,5)&&size(p.depth)&&
          (box?p.y<=box[4]&&p.y-p.depth>=box[1]-.001:p.y>0&&p.depth>=p.y),path);
        else check(keys(p,4)&&(box?p.y>=box[1]&&p.y<=box[4]:Math.abs(p.y)<=.05),path);
        check(layer!=='grade'||p.kind==='slab',path);
        cost=contour(p.base,path+'.base');
      }else if(p.kind==='sheet'){
        check(box&&keys(p,8)&&[p.a,p.b,p.c,p.d].every(vertex)&&['rooflight','steel','glass'].includes(p.finish)&&
          Number.isInteger(p.bays)&&p.bays>0&&p.bays<=128,path);
        const {a,b,c,d}=p;
        for(const v of [b,d]){
          const x=v.x-a.x,y=v.y-a.y,z=v.z-a.z,u=c.x-a.x,h=c.y-a.y,w=c.z-a.z;
          check(Math.hypot(y*w-z*h,z*u-x*w,x*h-y*u)>.000001,path+': empty sheet');
        }
      }else{
        check(box&&p.kind==='rod'&&keys(p,5)&&vertex(p.a)&&vertex(p.b)&&size(p.radius)&&p.radius<=.5&&
          Math.hypot(p.a.x-p.b.x,p.a.y-p.b.y,p.a.z-p.b.z)>.001,path);
        cost=2;
      }
      check((surfaces+=cost*at.length)<=2048,id+': surface budget');
      if(box)for(const [x,z] of at){
        const fits=(q:P)=>inside(x+q.x,z+q.z,box);
        if('base' in p){
          const r=p.base;
          check(Array.isArray(r)?r.every(fits):inside(x+r.center.x-r.radius,z+r.center.z-r.radius,box)&&
            inside(x+r.center.x+r.radius,z+r.center.z+r.radius,box),path+': overhead');
        }else{
          const points=p.kind==='rod'?[p.a,p.b]:[p.a,p.b,p.c,p.d];
          // A thin soffit trim may project slightly below the camera envelope.
          const radius=p.kind==='rod'?p.radius:0;
          check(points.every(q=>fits(q)&&q.y-radius>=box[1]-.15&&q.y+radius<=box[4]),path+': overhead');
        }
      }
    }
  }
  check(used.size===a.overheads.length,'unused overhead');
  return a;
}

// Optional planted caps on placed circular solids. A row gives radius,
// count, scale and host tree slot. The cap never supplies a new surface.
export interface Planting {group:string;soil:number;rows:[number,number,number,number][]}
export function readPlanting(input:unknown,a:Assembly):Planting[]{
  const beds=input as Planting[];
  check(list(beds,0,32),'planting');
  let instances=0;
  const used=new Set<string>();
  for(const [i,b] of beds.entries()){
    check(keys(b,3)&&list(b.rows,1,8)&&Number.isInteger(b.soil)&&b.soil>=0&&b.soil<=0xffffff,'planting.'+i);
    const g=a.groups.find(g=>g.id===b.group),edge=g?.parts[0];
    check(g?.layer==='solid'&&edge?.kind==='edge'&&!Array.isArray(edge.base)&&!used.has(b.group),'planting.'+i+': solid');
    used.add(b.group);
    for(const [j,row] of b.rows.entries()){
      check(tuple(row,4),b.group+'.rows.'+j);
      const [r,n,s,k]=row;
      check(r>=0&&r<edge.base.radius&&Number.isInteger(n)&&n>=1&&n<=32&&(r>0||n===1)&&
        size(s)&&s<=4&&Number.isInteger(k)&&k>=0&&k<=31,b.group+'.rows.'+j);
      check((instances+=n*g.at.length)<=512,'planting budget');
    }
  }
  return beds;
}

// Ground finishes and planted islands inside a host's surveyed rectangle.
// Keep the approach strip and both end joins clear of every round barrier.
export function checkPlaza(a:Assembly,site:{half:number;north:number;south:number;clear:number;start:number}){
  const {half,north,south,clear,start}=site;
  check(size(half)&&size(clear)&&clear<half&&north<=start&&start<south&&!a.overheads.length,'plaza bounds');
  const islands:{x:number;z:number;r:number}[]=[];
  for(const {id,layer,parts,at} of a.groups)for(const p of parts){
    check('base' in p,id+': plaza member');
    for(const [x,z] of at){
      const r=p.base;
      if(layer==='solid'){
        check(!Array.isArray(r)&&p.y<=2,id+': island');
        const u=x+r.center.x,v=z+r.center.z;
        check(Math.abs(u)-r.radius>=clear&&Math.abs(u)+r.radius<=half&&v-r.radius>=start&&v+r.radius<=south&&
          islands.every(q=>Math.hypot(q.x-u,q.z-v)>q.r+r.radius),id+': aisle or overlap');
        islands.push({x:u,z:v,r:r.radius});
      }else check(Array.isArray(r)&&r.every(q=>Math.abs(x+q.x)<=half&&z+q.z>=north&&z+q.z<=south),id+': paving');
    }
  }
}

// Two open ends, x across the threshold, +z along the passage. Preserve
// the full approach at both joins, not just a walkable centre sample.
export function checkPassage(a:Assembly,site:{half:number;length:number;clear:number;height:number}) {
  const {half,length,clear,height}=site;
  check(size(length)&&size(half)&&size(clear)&&clear<half&&size(height),'site');
  const {layer,at,parts}=a.groups[0],floor=parts[0];
  check(layer==='grade'&&at.length===1&&floor.kind==='slab'&&Array.isArray(floor.base)&&
    floor.base.length===4&&floor.base.every(({x,z},i)=>x+at[0][0]===(i===1||i===2?half:-half)&&
      z+at[0][1]===(i<2?0:length)),'thresholds');
  for(const [i,b] of a.overheads.entries())
    check(b[0]>=-half&&b[3]<=half&&b[2]>=0&&b[5]<=length&&b[4]<=height,'overheads.'+i+': outside site');
  for(const {id,layer,at,parts} of a.groups)if(typeof layer!=='number')for(const part of parts){
    check('base' in part&&part.y<=height,id+': outside site');
    const r=part.base;
    for(const [x,z] of at){
      const inside=(u:number,v:number)=>layer==='grade'?Math.abs(u)<=half&&v>=0&&v<=length:
        u>=clear&&u<=half&&v>0&&v<length;
      if(Array.isArray(r)){
        const side=Math.sign(x+r[0].x);
        check(r.every(p=>inside(side*(x+p.x),z+p.z)),id+': aisle or join');
      }else{
        const u=Math.abs(x+r.center.x),v=z+r.center.z;
        check(inside(u-r.radius,v-r.radius)&&inside(u+r.radius,v+r.radius),id+': aisle or join');
      }
    }
  }
}
