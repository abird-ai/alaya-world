// Detail 1 · local metres (x, y up, z). Dependency-free contract for
// authoring, release admission and the client. No references or recursion.
type XYZ = [number,number,number];
type Member = {a:XYZ;b:XYZ;color:string} & (
  | {kind:'block'|'box'}
  | {kind:'rod';radius:number}
  | {kind:'rim';depth:number}
  | {kind:'face';finish:'crystal'|'glass'|'steel'|'frit'|'shop'|'foliage'|'display';bays:number}
  | {kind:'drum';radius:number;top:number;sides:number;cap:boolean}
  | {kind:'quad';c:XYZ;d:XYZ;glow:boolean}
) | {kind:'radial';color:string;count:number;profile:XYZ[]};
export interface Detail {
  schema:1;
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

// Admission compares the entire mount (including slots, bounds and budget)
// with an independently selected baseline. Only the parts may be replaced.
export function readDetail(value:unknown): Detail {
  fields(value,['schema','bounds','slots','budget','parts']);
  const model=value as Detail,{bounds:b,slots,budget,parts}=model;
  check(model.schema===1 && count(budget,512) && Array.isArray(parts) && count(parts.length,Math.min(budget,256)),'version or budget');
  check(tuple(b,6) && b.every(x=>Math.abs(x)<=256) && b[0]<b[3] && b[1]<b[4] && b[2]<b[5],'bounds');
  check(Array.isArray(slots) && slots.length<=16 && new Set(slots).size===slots.length &&
    slots.every(s=>typeof s==='string' && /^[a-z][a-zA-Z0-9]{0,31}$/.test(s)),'paint slots');
  function inside(p:XYZ,r=0) {
    check(tuple(p,3) && p.every((x,i)=>x-r>=b[i]-1e-9 && x+r<=b[i+3]+1e-9),'outside mount');
  }
  let cost=0;
  for (const part of parts) {
    check(part && typeof part==='object','member');
    const {color}=part;
    check(typeof color==='string' && (/^#[a-fA-F0-9]{6}$/.test(color) || slots.includes(color)),'paint');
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
        const {radius,top,sides,cap}=part;
        check(count(sides,96) && sides>=3 && Number.isFinite(radius) && Number.isFinite(top) &&
          Math.min(radius,top)>=.001 && typeof cap==='boolean' && Math.abs(dy)>=.001,'drum');
        for (const [p,r] of [[a,radius],[end,top]] as const) {
          inside([p[0]-r,p[1],p[2]-r]); inside([p[0]+r,p[1],p[2]+r]);
        }
        cost+=cap?2*sides:sides; break;
      }
      case 'rim':
        keys.push('depth');
        check(Number.isFinite(part.depth) && part.depth>=.001 && Math.hypot(dx,dz)>=.001,'rim');
        inside([a[0],a[1]-part.depth,a[2]]); inside([end[0],end[1]-part.depth,end[2]]); cost++; break;
      case 'face':
        keys.push('finish','bays');
        check(['crystal','glass','steel','frit','shop','foliage','display'].includes(part.finish) &&
          count(part.bays,128) && Math.hypot(dx,dz)>=.001 && dy>=.001,'face');
        cost++; break;
      case 'quad':
        keys.push('c','d','glow');
        inside(part.c); inside(part.d);
        check(typeof part.glow==='boolean' && a[1]===end[1] && part.c[1]===part.d[1],'quad courses');
        for (const [v,w] of [[end,part.c],[part.c,part.d]]) {
          const x=v[0]-a[0],y=v[1]-a[1],z=v[2]-a[2],u=w[0]-a[0],h=w[1]-a[1],k=w[2]-a[2];
          check(Math.hypot(y*k-z*h,z*u-x*k,x*h-y*u)>=1e-6,'degenerate quad');
        }
        cost++; break;
      default: throw Error('Invalid detail: unknown member');
    }
    fields(part,keys);
  }
  check(cost<=budget,'surface budget');
  return model;
}
