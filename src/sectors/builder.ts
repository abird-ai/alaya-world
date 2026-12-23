import {createHash} from 'node:crypto';
import {areaLimit} from '../../packages/sdk/src/areas.ts';
import {earthGrid} from '../earth/grid.ts';
import type {Geographic} from '../earth/frame.ts';
import {CourtError} from '../compiler.ts';

// Local compiler output. One release binds row numbers to exact packs and
// assembly names to exact objects. Paint and object digests never enter a cell.
export type ObjectRef = {sha256: string; bytes: number};
export type Member = {kind: 'roads' | 'features' | 'trees'; row: number} | {kind: 'area'; name: string};
type Placement = {member: Member; center: Geographic; radius: number};
export type Sector = {cell: string; areas: string[]; roads: number[]; features: number[]; trees: number[]};
type Entry = [string, ObjectRef];
export type SectorPage = {prefix: string; sectors: Entry[]; branches: Entry[]};
const firstLevel = 11, lastLevel = 17, splitAt = 64*1024, pageSize = 128;
const encode = (value: unknown) => Buffer.from(JSON.stringify(value));
export const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

// Keep external geography outside the sector size budget. Its own pack
// readers and the verified regional assembly enforce per-role limits.
export function objectStore() {
  const objects = new Map<string,Uint8Array>();
  let total = 0;
  function put(bytes: Uint8Array, external = false): ObjectRef {
    if (!external && bytes.length > areaLimit) throw new CourtError('Object exceeds 512 KiB');
    const sha256 = digest(bytes);
    if (!objects.has(sha256)) {
      total += bytes.length;
      if (objects.size >= 16384 || total > 192*1024*1024) throw new CourtError('Excessive sector dependency closure');
      objects.set(sha256,bytes);
    }
    return {sha256,bytes:bytes.length};
  }
  return {objects,put};
}

function payload(cell: string, items: Placement[]) {
  const sector: Sector = {cell,areas:[],roads:[],features:[],trees:[]};
  const areas = new Set<string>();
  for (const {member} of items) {
    if (member.kind === 'area') areas.add(member.name);
    else sector[member.kind].push(member.row);
  }
  sector.areas = [...areas].sort();
  // Pack traversal is ascending. Filtering into children preserves that order.
  return encode(sector);
}

// Build from bounded physical envelopes, not a list of pre-assigned cells.
// Only occupied branches exist. The only possible graph is directory →
// prefix pages → sector → stable slots; user-defined dependency edges do not exist.
export function sectorBuilder(store: ReturnType<typeof objectStore>) {
  const roots = new Map<string,Placement[]>(), entries: Entry[] = [];
  let visits = 0, inputs = 0, pages = 0, splits = 0, largest = 0, sectorBytes = 0, indexBytes = 0;
  function distribute(groups: Map<string,Placement[]>, item: Placement, cells: string[]) {
    visits += cells.length;
    if (visits > 8_000_000) throw new CourtError('Excessive sector expansion');
    for (const cell of cells) {
      const list = groups.get(cell);
      if (list) list.push(item); else groups.set(cell,[item]);
    }
  }
  function add(member: Member, center: Geographic, radius: number) {
    if (++inputs > 1_000_000) throw new CourtError('Excessive sector inputs');
    try {
      const cells = earthGrid.intersect(center,radius,firstLevel);
      if (!cells.length) throw new CourtError('Missing sector coverage');
      distribute(roots,{member,center,radius},cells);
    } catch (e) {
      if (e instanceof RangeError) throw new CourtError('Sector coverage: '+e.message);
      throw e;
    }
  }
  function emit(cell: string, bytes: Uint8Array) {
    if (bytes.length > areaLimit) throw new CourtError('Unsplittable sector '+cell+' exceeds 512 KiB');
    largest = Math.max(largest,bytes.length);
    sectorBytes += bytes.length;
    entries.push([cell,store.put(bytes)]);
  }
  function partition(cell: string, items: Placement[]) {
    const bytes = payload(cell,items);
    if (bytes.length <= splitAt || cell.length-1 === lastLevel) return emit(cell,bytes);
    const here: Placement[] = [], children = new Map<string,Placement[]>();
    for (const item of items) {
      const hits = earthGrid.intersect(item.center,item.radius,cell.length,cell);
      if (!hits.length) throw new CourtError('Lost sector coverage');
      if (hits.length === 4) here.push(item);
      else distribute(children,item,hits);
    }
    // Inherit references common to all four children rather than multiplying
    // a large bridge, island or park at every level of a dense neighborhood.
    if (!children.size) return emit(cell,bytes);
    splits++;
    if (here.length) emit(cell,payload(cell,here));
    // Multiple surveyed footprints may refer to the same indivisible area.
    const inherited = new Set<string>();
    for (const {member} of here) if (member.kind === 'area') inherited.add(member.name);
    for (const [child,rows] of children) {
      const local = inherited.size ? rows.filter(({member}) => member.kind !== 'area' || !inherited.has(member.name)) : rows;
      if (local.length) partition(child,local);
    }
  }
  function page(prefix: string, rows: Entry[]): ObjectRef {
    const sectors: Entry[] = [], branches: Entry[] = [];
    if (rows.length <= pageSize) sectors.push(...rows);
    else {
      const groups = new Map<string,Entry[]>();
      for (const row of rows) {
        if (row[0] === prefix) { sectors.push(row); continue; }
        const child = row[0].slice(0,prefix.length+1);
        const group = groups.get(child);
        if (group) group.push(row); else groups.set(child,[row]);
      }
      // Skip unary levels. Sorted endpoints delimit the common prefix.
      for (const [child,group] of groups) {
        const first = group[0][0], last = group[group.length-1][0];
        let end = child.length;
        while (end < first.length && first[end] === last[end]) end++;
        const path = first.slice(0,end);
        branches.push([path,page(path,group)]);
      }
    }
    const bytes = encode({prefix,sectors,branches} satisfies SectorPage);
    pages++; indexBytes += bytes.length;
    return store.put(bytes);
  }
  function finish() {
    for (const [cell,items] of roots) {
      partition(cell,items);
      roots.delete(cell);
    }
    entries.sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0);
    const index = page('',entries);
    return {index,stats:{sectors:entries.length,splits,pages,largest,sectorBytes,indexBytes}};
  }
  return {add,finish};
}
