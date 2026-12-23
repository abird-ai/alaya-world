import type {compileCity} from '../city/compile.ts';
import {CourtError} from '../compiler.ts';
import type {Member, sectorBuilder} from './builder.ts';
import type {Point} from '../earth/frame.ts';
import {svy21} from '../earth/svy21.ts';

type Grid = ReturnType<typeof compileCity>['grid'];
export interface Box {west: number; north: number; east: number; south: number}
export function extent(): Box {
  return {west:Infinity,north:Infinity,east:-Infinity,south:-Infinity};
}
export function include(b: Box, x: number, z: number) {
  b.west = Math.min(b.west,x); b.east = Math.max(b.east,x);
  b.north = Math.min(b.north,z); b.south = Math.max(b.south,z);
}
export function enclose(points: readonly Point[]) {
  const b = extent();
  for (const {x,z} of points) include(b,x,z);
  return b;
}

// A conservative spherical cap about the local box centre. Do not use
// ellipsoidal height or a place label to infer horizontal coverage.
export function localCover(grid: Grid, add: ReturnType<typeof sectorBuilder>['add']) {
  return (member: Member, b: Box, pad: number) => {
    const x = (b.east+b.west)/2, z = (b.south+b.north)/2;
    const dx = (b.east-b.west)/2+pad, dz = (b.south-b.north)/2+pad;
    if (!(b.west <= b.east && b.north <= b.south && pad >= 0 && Math.abs(x)+dx <= 100000 && Math.abs(z)+dz <= 100000))
      throw new CourtError('Unsupported local coverage extent');
    if (grid.projection === 'tangent') {
      const lat = grid.z-z/grid.south, lon = grid.x+x/grid.east;
      if (Math.abs(lat)+dz/grid.south > 90 || Math.abs(lon)+dx/grid.east > 180)
        throw new CourtError('Tangent coverage outside regional frame');
      // Bound the meridian and parallel scale over the entire box.
      const cosine = Math.cos(Math.max(0,Math.abs(lat)-dz/grid.south)*Math.PI/180);
      add(member,{lat,lon},111196*Math.hypot(dx*cosine/grid.east,dz/grid.south));
    } else {
      let lat = 1+22/60, lon = 103+50/60;
      for (let i = 0; i < 3; i++) {
        const {east,north} = svy21([lon,lat]);
        lat += (grid.z-z-north)/110575;
        lon += (grid.x+x-east)/111290;
      }
      // Unit-scale TM in this local domain; the mean sphere / WGS84
      // meridional ratio is below 1.006. Include inversion/rounding slack.
      add(member,{lat,lon},Math.hypot(dx,dz)*1.01+.01);
    }
  };
}
export type Cover = ReturnType<typeof localCover>;

// Read only the position and extent columns of verified SGR1/SGC2 inputs.
// Keep original row identities, including multiple records for one OSM way.
function columns(bytes: Uint8Array, magic: string, grid: Grid) {
  const data = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (data.byteLength < 8) throw new CourtError('Invalid '+magic+' header');
  const decoder = new TextDecoder('utf-8',{fatal:true});
  const offset = 8+data.getUint32(4,true);
  if (decoder.decode(bytes.subarray(0,4)) !== magic || offset > 8+512*1024 || offset > bytes.length)
    throw new CourtError('Invalid '+magic+' header');
  const meta = JSON.parse(decoder.decode(bytes.subarray(8,offset)));
  if (meta.frame !== grid.frame || meta.origin?.[0] !== grid.x || meta.origin?.[1] !== grid.z ||
      meta.axes !== 'east,south' || meta.units !== 'cm') throw new CourtError('Incompatible '+magic+' frame');
  function count(key: string) {
    const n = meta[key];
    if (!Number.isInteger(n) || n < 0 || n > bytes.length) throw new CourtError('Invalid '+magic+' count');
    return n as number;
  }
  return {data,meta,offset,count};
}

export function streetCover(grid: Grid, roads: Uint8Array, context: Uint8Array, cover: Cover) {
  const r = columns(roads,'SGR1',grid), c = columns(context,'SGC2',grid);
  const ways = r.count('ways'), nodes = r.count('nodes'), refs = r.count('refs');
  const features = c.count('features'), points = c.count('points'), trees = c.count('trees');
  const refBase = r.offset+20*ways, nodeBase = refBase+4*refs;
  const pointBase = c.offset+12*features, treeBase = pointBase+8*points;
  if (ways+features+trees > 900000 || nodeBase+14*nodes !== roads.length || treeBase+19*trees !== context.length ||
      r.meta.sha256 !== c.meta.sha256 || !Array.isArray(c.meta.towers) || c.meta.towers.length > 1000)
    throw new CourtError('Incompatible street inventory');
  let remaining = refs;
  for (let row = 0; row < ways; row++) {
    const o = r.offset+20*row, start = r.data.getUint32(o+4,true), n = r.data.getUint16(o+8,true);
    if (n < 2 || start+n > refs || (remaining -= n) < 0) throw new CourtError('Invalid road coverage');
    const box = extent();
    for (let i = start; i < start+n; i++) {
      const id = r.data.getUint32(refBase+4*i,true);
      if (id >= nodes) throw new CourtError('Invalid mapped node');
      const p = nodeBase+14*id;
      include(box,r.data.getInt32(p,true)/100,r.data.getInt32(p+4,true)/100);
    }
    // Full decimetre width or a conservative lane envelope, plus the verge.
    const lanes = r.data.getUint8(o+17)&15, width = r.data.getUint8(o+19)/10;
    cover({kind:'roads',row},box,6+Math.max(width/2,2*Math.max(4,lanes)));
  }
  const towers = new Map<number,Box>();
  for (const {parent,points:corners} of c.meta.towers) {
    if (!Number.isInteger(parent) || parent < 0 || parent >= features || !Array.isArray(corners) || corners.length < 3)
      throw new CourtError('Invalid tower coverage');
    const box = towers.get(parent) ?? extent();
    for (const [x,z] of corners) include(box,x/100,z/100);
    towers.set(parent,box);
  }
  remaining = points;
  for (let row = 0; row < features; row++) {
    const o = c.offset+12*row, start = c.data.getUint32(o,true), n = c.data.getUint16(o+4,true);
    if (n < 3 || start+n > points || (remaining -= n) < 0) throw new CourtError('Invalid context coverage');
    const box = towers.get(row) ?? extent();
    for (let i = start; i < start+n; i++) {
      const p = pointBase+8*i;
      include(box,c.data.getInt32(p,true)/100,c.data.getInt32(p+4,true)/100);
    }
    cover({kind:'features',row},box,2);
  }
  for (let row = 0; row < trees; row++) {
    const o = treeBase+19*row, box = extent();
    include(box,c.data.getInt32(o,true)/100,c.data.getInt32(o+4,true)/100);
    cover({kind:'trees',row},box,12);
  }
  return {roads:ways,features,trees};
}
