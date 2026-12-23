// Detail 1–4 · local metres (x, y up, z). Dependency-free contract for
// authoring, release admission and the client. No references or recursion.
type XYZ = [number,number,number];
type Member = {a:XYZ;b:XYZ;color:string} & (
  | {kind:'block'|'box'}
  | {kind:'rod';radius:number}
  | {kind:'rim';depth:number}
  | {kind:'face';finish:'house'|'crystal'|'glass'|'steel'|'frit'|'shop'|'foliage'|'display';bays:number}
  | {kind:'drum';radius:number;top:number;depth?:[number,number];sides:number;cap:boolean;
      phase?:number;finish?:'house'|'classic'|'crystal'|'edge'|'glow';rows?:number}
  | {kind:'triangle';c:XYZ}
  | {kind:'quad';c:XYZ;d:XYZ;glow:boolean}
) | {kind:'disc';a:XYZ;radius:number;sides:number;glow:boolean;color:string}
  | {kind:'loft';lower:XYZ[];upper:XYZ[];cap:boolean;color:string}
  | {kind:'radial';color:string;count:number;profile:XYZ[]};
export interface Detail {
  schema:1|2|3|4;
  bounds:[...XYZ,...XYZ];
  budget:number;
  slots:string[];
  parts:Member[];
}

function check(ok:unknown,why:string): asserts ok {
  if (!ok) throw Error('Invalid detail: '+why);
}
function fields(v:unknown,keys:string[]) {
  check(v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length===keys.length &&
    keys.every(k=>Object.hasOwn(v,k)), 'fields');
}
const tuple = (v:number[],n:number) => Array.isArray(v) && v.length===n && v.every(Number.isFinite);
const count = (n:number,max:number) => Number.isInteger(n) && n>0 && n<=max;

const bounds=(b:number[])=>tuple(b,6)&&b.every(x=>Math.abs(x)<=256)&&b[0]<b[3]&&b[1]<b[4]&&b[2]<b[5];

export interface DetailMounts {
  bounds:Detail['bounds'];
  at:[...XYZ,-1|1][];
}

// Absolute displays have no host palette. Bind only declared slots, in order.
export function displayPaint({schema,slots}:Detail,{paint,order}:{paint?:number[];order?:number}) {
  check(schema>=3 || paint===undefined && order===undefined,'display version');
  check(order===undefined || Number.isInteger(order) && order>=0 && order<=4095,'display order');
  check(paint===undefined ? !slots.length : slots.length>0 && tuple(paint,slots.length) &&
    paint.every(c=>Number.isInteger(c)&&c>=0&&c<=0xffffff),'display paint');
  return Object.fromEntries(slots.map((key,i)=>[key,paint![i]]));
}

// Check in the outward frame before reflecting x. The host binds the
// declared box to the selected model, independently of its paint.
export function readDetailMounts(input:unknown,limit:Detail['bounds']):DetailMounts {
  fields(input,['bounds','at']);
  const {bounds:b,at}=input as DetailMounts;
  check(bounds(limit)&&limit[0]>=0&&bounds(b)&&Array.isArray(at)&&count(at.length,4),'mount bounds');
  for(const [i,p] of at.entries()){
    check(tuple(p,4)&&(p[3]===1||p[3]===-1)&&b.every((x,j)=>j<3?
      x+p[j]>=limit[j]:x+p[j-3]<=limit[j]),'mount clearance');
    for(let j=0;j<i;j++){
      const q=at[j];
      check(q[3]!==p[3]||[0,1,2].some(k=>Math.abs(p[k]-q[k])>=b[k+3]-b[k]),'overlapping mounts');
    }
  }
  return {bounds:b,at};
}

// Admission compares the entire mount (including slots, bounds and budget)
// with an independently selected baseline. Only the parts may be replaced.
export function readDetail(value:unknown): Detail {
  fields(value,['schema','bounds','slots','budget','parts']);
  const model=value as Detail,{bounds:b,slots,budget,parts}=model;
  check(count(model.schema,4) && count(budget,512) && Array.isArray(parts) && count(parts.length,Math.min(budget,256)),'version or budget');
  check(bounds(b),'bounds');
  check(Array.isArray(slots) && slots.length<=16 && new Set(slots).size===slots.length &&
    slots.every(s=>typeof s==='string' && /^[a-z][a-zA-Z0-9]{0,31}$/.test(s)),'paint slots');
  function inside(p:XYZ,r=0) {
    check(tuple(p,3) && p.every((x,i)=>x-r>=b[i]-1e-9 && x+r<=b[i+3]+1e-9),'outside mount');
  }
  function circle(p:XYZ,r:number,sides:number,d=r) {
    inside(p);
    check(count(sides,96) && sides>=3 && Number.isFinite(r) && r>=.001 && Number.isFinite(d) && d>=.001,'circle');
    inside([p[0]-r,p[1],p[2]-d]); inside([p[0]+r,p[1],p[2]+d]);
  }
  let cost=0;
  for (const part of parts) {
    check(part && typeof part==='object','member');
    const {color}=part;
    check(typeof color==='string' && (/^#[a-fA-F0-9]{6}$/.test(color) || slots.includes(color)),'paint');
    if (part.kind==='loft') {
      fields(part,['kind','lower','upper','cap','color']);
      const {lower,upper,cap}=part;
      check(model.schema>=3 && typeof cap==='boolean' && Array.isArray(lower) && Array.isArray(upper) &&
        count(lower.length,32) && lower.length>=3 && lower.length===upper.length,'loft');
      for(const ring of [lower,upper]){
        for(const p of ring)inside(p);
        // Strictly convex, positive XZ winding. No folded or crossed caps.
        for(const [i,[x,y,z]] of ring.entries()){
          const j=(i+1)%ring.length,[u,,v]=ring[j];
          check(y===ring[0][1] && ring.every(([a,,b],k)=>k===i||k===j||
            (u-x)*(b-z)-(v-z)*(a-x)>1e-6),'loft profile');
        }
      }
      check(upper[0][1]-lower[0][1]>=.001,'loft height');
      cost+=lower.length*(cap?2:1);
      continue;
    }
    if (part.kind==='radial') {
      fields(part,['kind','color','count','profile']);
      check(count(part.count,64) && Array.isArray(part.profile) && part.profile.length===4,'radial profile');
      for (const point of part.profile) {
        check(tuple(point,3) && point[0]>=0 && Math.abs(point[1])<=Math.PI,'radial point');
        const [r,,y]=point;
        inside([-r,y,-r]); inside([r,y,r]);
      }
      cost+=part.count;
      continue;
    }
    if (part.kind==='disc') {
      fields(part,['kind','color','a','radius','sides','glow']);
      check(model.schema>=2 && typeof part.glow==='boolean','disc');
      circle(part.a,part.radius,part.sides);
      cost+=part.sides;
      continue;
    }
    const {a,b:end}=part,keys=['kind','a','b','color'];
    inside(a); inside(end);
    const dx=Math.abs(end[0]-a[0]),dy=end[1]-a[1],dz=Math.abs(end[2]-a[2]);
    switch (part.kind) {
      case 'block': case 'box':
        check(dx>=.001 && dz>=.001 && dy>=.001,'solid');
        cost+=5; break;
      case 'rod':
        keys.push('radius');
        check(Number.isFinite(part.radius) && part.radius>=.001 && Math.hypot(dx,dy,dz)>=.001,'rod');
        inside(a,part.radius); inside(end,part.radius); cost+=2; break;
      case 'drum': {
        keys.push('radius','top','sides','cap');
        const {radius,top,sides,cap,finish,rows}=part;
        check(typeof cap==='boolean' && Math.abs(dy)>=.001,'drum');
        if (part.depth!==undefined) {
          keys.push('depth');
          check(model.schema>=3 && !finish && tuple(part.depth,2),'elliptical drum');
        }
        circle(a,radius,sides,part.depth?.[0]); circle(end,top,sides,part.depth?.[1]);
        if (part.phase!==undefined) {
          keys.push('phase');
          check(model.schema>=4 && !part.depth && Number.isFinite(part.phase) &&
            Math.abs(part.phase)<=Math.PI,'drum phase');
        }
        if (finish!==undefined) {
          keys.push('finish');
          check(model.schema>=2 && (['classic','crystal','edge','glow'].includes(finish) ||
            model.schema>=4 && finish==='house'),'drum finish');
          if (finish==='edge') check(!dx && !dz && radius===top && dy>0,'straight edge');
          if (rows!==undefined) {
            keys.push('rows');
            check((finish==='classic'||finish==='crystal'||finish==='house') && count(rows,128),'drum rows');
          }
        }
        cost+=cap?2*sides:sides; break;
      }
      case 'rim':
        keys.push('depth');
        check(Number.isFinite(part.depth) && part.depth>=.001 && Math.hypot(dx,dz)>=.001,'rim');
        inside([a[0],a[1]-part.depth,a[2]]); inside([end[0],end[1]-part.depth,end[2]]); cost++; break;
      case 'face':
        keys.push('finish','bays');
        check((['crystal','glass','steel','frit','shop','foliage','display'].includes(part.finish) ||
          model.schema>=4 && part.finish==='house') &&
          count(part.bays,128) && Math.hypot(dx,dz)>=.001 && dy>=.001,'face');
        cost++; break;
      case 'triangle': case 'quad': {
        keys.push('c');
        inside(part.c);
        const faces=[[end,part.c]];
        if(part.kind==='quad'){
          keys.push('d','glow');
          inside(part.d);
          check(typeof part.glow==='boolean' && a[1]===end[1] && part.c[1]===part.d[1],'quad courses');
          // A pitched course may end in a single peak.
          if(model.schema<4||part.c.some((n,i)=>n!==part.d[i]))faces.push([part.c,part.d]);
        }else check(model.schema>=3,'triangle');
        for (const [v,w] of faces) {
          const x=v[0]-a[0],y=v[1]-a[1],z=v[2]-a[2],u=w[0]-a[0],h=w[1]-a[1],k=w[2]-a[2];
          check(Math.hypot(y*k-z*h,z*u-x*k,x*h-y*u)>=1e-6,'degenerate '+part.kind);
        }
        cost++; break;
      }
      default: throw Error('Invalid detail: unknown member');
    }
    fields(part,keys);
  }
  check(cost<=budget,'surface budget');
  return model;
}
