import {normal, radians, type Geographic} from './earth-frame.ts';

// Signed one-based ECEF axes: outward, increasing i, increasing j. Every
// face is right-handed. Use the same basis for projection and edge folds.
const axes = [[1,2,3], [2,-1,3], [3,-1,-2], [-1,-3,-2], [-2,-3,1], [-3,2,1]];
const maxLevel = 30, maxResults = 4096;
const faceOf = (axis: number) => axis > 0 ? axis-1 : 2-axis;
function component(p: ReturnType<typeof normal>, axis: number) {
  const n = Math.abs(axis);
  return Math.sign(axis) * (n === 1 ? p.x : n === 2 ? p.y : p.z);
}

// Face followed by Morton digits (i bit + 2*j bit), most significant first.
// Never coerce the whole path to a JS number: leading zeroes are significant.
interface Address {face: number; level: number; i: number; j: number}
function width(level: number) {
  if (!Number.isInteger(level) || level < 0 || level > maxLevel) throw new RangeError('Invalid Earth level');
  return 2**level;
}
function key({face,level,i,j}: Address) {
  const n = width(level);
  if (!Number.isInteger(face) || face < 0 || face >= 6 || !Number.isInteger(i) || !Number.isInteger(j) ||
      i < 0 || i >= n || j < 0 || j >= n) throw new RangeError('Invalid Earth address');
  let cell = String(face);
  for (let b = level-1; b >= 0; b--) cell += ((i >> b) & 1) + 2*((j >> b) & 1);
  return cell;
}
function check(cell: string) {
  if (typeof cell !== 'string' || !/^[0-5][0-3]{0,30}$/.test(cell)) throw new RangeError('Invalid Earth cell');
}
function address(cell: string): Address {
  check(cell);
  let i = 0, j = 0;
  for (let k = 1; k < cell.length; k++) {
    const digit = cell.charCodeAt(k)-48;
    i = i*2 + (digit & 1);
    j = j*2 + (digit >> 1);
  }
  return {face: Number(cell[0]), level: cell.length-1, i, j};
}
function parent(cell: string) {
  check(cell);
  return cell.length === 1 ? undefined : cell.slice(0,-1);
}
function children(cell: string) {
  check(cell);
  return cell.length > maxLevel ? [] : [cell+'0', cell+'1', cell+'2', cell+'3'];
}

// Quadratic cube projection. Less area distortion than linear face spacing.
// Round only within a few ulps of a shared edge, then take the high side.
const epsilon = 8*Number.EPSILON;
function uv(s: number) {
  return s < .5 ? (1-4*(1-s)**2)/3 : (4*s*s-1)/3;
}
function index(u: number, n: number) {
  const s = (u < 0 ? 1-.5*Math.sqrt(1-3*u) : .5*Math.sqrt(1+3*u))*n;
  const nearest = Math.round(s);
  return Math.max(0,Math.min(n-1,Math.abs(s-nearest) <= n*epsilon ? nearest : Math.floor(s)));
}
function locate(point: Geographic, level: number) {
  const n = width(level), p = normal(point);
  const m = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z));
  // Ties at cube edges and vertices: X before Y before Z.
  const axis = Math.abs(p.x) >= m-epsilon ? 1 : Math.abs(p.y) >= m-epsilon ? 2 : 3;
  const face = faceOf(axis*Math.sign(component(p,axis)));
  const [w,u,v] = axes[face], scale = component(p,w);
  return key({face,level,i:index(component(p,u)/scale,n),j:index(component(p,v)/scale,n)});
}
function geographic(face: number, s: number, t: number): Geographic {
  const [w,u,v] = axes[face], p = [0,0,0];
  p[Math.abs(w)-1] = Math.sign(w);
  p[Math.abs(u)-1] = Math.sign(u)*uv(s);
  p[Math.abs(v)-1] = Math.sign(v)*uv(t);
  const [x,y,z] = p, h = Math.hypot(x,y);
  const lon = y === 0 ? (x < 0 ? -180 : 0) : Math.atan2(y,x)/radians;
  return {lat: z === 0 ? 0 : Math.atan2(z,h)/radians, lon};
}
function center(cell: string) {
  const {face,level,i,j} = address(cell), n = 2**level;
  return geographic(face,(i+.5)/n,(j+.5)/n);
}
// Closed great-circle quadrilateral, not a longitude/latitude rectangle.
function bounds(cell: string) {
  const {face,level,i,j} = address(cell), n = 2**level;
  return [geographic(face,i/n,j/n), geographic(face,(i+1)/n,j/n),
    geographic(face,(i+1)/n,(j+1)/n), geographic(face,i/n,(j+1)/n)];
}

// Sides: -i, +i, -j, +j. Keep the return side for finer neighbors. An
// integer fold is exact, including at cube vertices and at level 30.
function across({face,level,i,j}: Address, side: number) {
  const n = 2**level, step = side % 2 ? 1 : -1;
  const x = side < 2 ? i+step : i, y = side < 2 ? j : j+step;
  if (x >= 0 && x < n && y >= 0 && y < n)
    return {cell: key({face,level,i:x,j:y}), side: side^1};
  const [w,u,v] = axes[face], next = faceOf(step*(side < 2 ? u : v));
  const [,a,b] = axes[next];
  const tangent = side < 2 ? v : u, offset = side < 2 ? j : i;
  const fold = (axis: number) => axis === w ? n-1 : axis === -w ? 0 : axis === tangent ? offset : n-1-offset;
  return {cell: key({face:next,level,i:fold(a),j:fold(b)}),
    side: a === -w ? 0 : a === w ? 1 : b === -w ? 2 : 3};
}
function neighbors(cell: string) {
  const a = address(cell);
  return [0,1,2,3].map(side => across(a,side).cell);
}

// A spherical cap can contain the projected point, a corner, or the nearest
// point on an edge. Compare chord lengths, not cosines near 1 at fine levels.
function touches(w: number, u: number, v: number, u0: number, u1: number, v0: number, v1: number, chord2: number) {
  if (w > 0 && u >= u0*w && u <= u1*w && v >= v0*w && v <= v1*w) return true;
  function edge(x: number, y: number, fixed: number, lo: number, hi: number) {
    function near(t: number) {
      const r = 1/Math.sqrt(1+fixed*fixed+t*t);
      return (w-r)**2 + (x-r*fixed)**2 + (y-r*t)**2 <= chord2;
    }
    const base = w+x*fixed;
    if (base <= 0) return near(lo) || near(hi);
    const t = y*(1+fixed*fixed)/base;
    return near(Math.max(lo,Math.min(hi,t)));
  }
  return edge(u,v,u0,v0,v1) || edge(u,v,u1,v0,v1) || edge(v,u,v0,u0,u1) || edge(v,u,v1,u0,u1);
}
function intersect(point: Geographic, radiusMetres: number, level: number, within?: string) {
  width(level);
  const root = within === undefined ? undefined : address(within);
  if (root && root.level > level) throw new RangeError('Expected an Earth ancestor');
  if (!Number.isFinite(radiusMetres) || radiusMetres < 0) throw new RangeError('Invalid Earth radius');
  const p = normal(point), angle = Math.min(Math.PI,radiusMetres/6371008.8);
  const chord2 = (2*Math.sin(angle/2) + 4*epsilon)**2, result: string[] = [];
  for (const [face,[a,b,c]] of axes.entries()) {
    if (root && root.face !== face) continue;
    const w = component(p,a), u = component(p,b), v = component(p,c);
    function visit(cell: string, s: number, t: number, size: number) {
      if (!touches(w,u,v,uv(s),uv(s+size),uv(t),uv(t+size),chord2)) return;
      if (cell.length === level+1) {
        if (result.length >= maxResults) throw new RangeError('Too many Earth cells; choose a coarser level');
        result.push(cell);
        return;
      }
      const h = size/2;
      visit(cell+'0',s,t,h); visit(cell+'1',s+h,t,h);
      visit(cell+'2',s,t+h,h); visit(cell+'3',s+h,t+h,h);
    }
    if (root) {
      const size = 2**-root.level;
      visit(within!,root.i*size,root.j*size,size);
    } else visit(String(face),0,0,1);
  }
  return result;
}

export const earthGrid = Object.freeze({maxLevel,key,address,locate,center,bounds,parent,children,neighbors,intersect});

// One non-overlapping geometric selection, independent of object ownership.
// Sorted paths represent the sparse tree without allocating its empty nodes.
export function earthCoverage(leaves: readonly string[]) {
  for (const cell of leaves) check(cell);
  const keys = leaves.toSorted();
  for (let i = 1; i < keys.length; i++)
    if (keys[i].startsWith(keys[i-1])) throw new RangeError('Overlapping Earth cells');
  // Return a covering leaf, the first descendant, or nothing.
  function match(cell: string) {
    let lo = 0, hi = keys.length;
    while (lo < hi) {
      const mid = Math.floor((lo+hi)/2);
      if (keys[mid] < cell) lo = mid+1; else hi = mid;
    }
    if (keys[lo]?.startsWith(cell)) return keys[lo];
    if (lo && cell.startsWith(keys[lo-1])) return keys[lo-1];
  }
  function at(point: Geographic) { return match(locate(point,maxLevel)); }
  function neighbors(cell: string) {
    const a = address(cell), result: string[] = [];
    if (match(cell) !== cell) throw new RangeError('Expected a selected Earth leaf');
    let remaining = maxResults*maxLevel;
    function visit(path: string, side: number) {
      if (--remaining < 0) throw new RangeError('Excessive Earth edge subdivision');
      const hit = match(path);
      if (!hit) return;
      if (hit.length <= path.length) {
        if (result.length >= maxResults) throw new RangeError('Too many Earth neighbors');
        result.push(hit);
        return;
      }
      // Descend only through children that share a nonzero length of edge.
      const first = side < 2 ? side : 2*(side-2);
      visit(path+first,side);
      visit(path+(first+(side < 2 ? 2 : 1)),side);
    }
    for (let side = 0; side < 4; side++) {
      const other = across(a,side);
      visit(other.cell,other.side);
    }
    return result;
  }
  return {at,neighbors};
}
