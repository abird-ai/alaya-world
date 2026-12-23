import {earthGrid} from '../earth/grid.ts';
import type {Geographic} from '../earth/frame.ts';
import type {ObjectRef, Sector, SectorPage} from './builder.ts';

type Directory = {index: ObjectRef; resident: readonly string[]; areas: Record<string,ObjectRef>};
type Footprints = Record<string,string[] | null>;
type ReadVerified = (ref: ObjectRef) => Uint8Array;

function overlaps(center: Geographic, radius: number) {
  return (cell: string) => earthGrid.intersect(center,radius,cell.length-1,cell).length > 0;
}

// A page can own a sector at its prefix as well as finer branches.
function visitSectors(directory: Directory, readVerified: ReadVerified, visit: (sector: Sector) => void,
  matches?: (cell: string) => boolean) {
  const decoder = new TextDecoder('utf-8',{fatal:true});
  function page(prefix: string, ref: ObjectRef) {
    const data: SectorPage = JSON.parse(decoder.decode(readVerified(ref)));
    if (data.prefix !== prefix) throw new Error('Mismatched sector page: '+prefix);
    for (const [cell,object] of data.sectors) {
      if (matches && !matches(cell)) continue;
      const sector: Sector = JSON.parse(decoder.decode(readVerified(object)));
      if (sector.cell !== cell) throw new Error('Mismatched sector: '+cell);
      visit(sector);
    }
    for (const [child,branch] of data.branches) if (!matches || matches(child)) page(child,branch);
  }
  page('',directory.index);
}

// Row identities are local to each pack. Use these sets for membership,
// not as a replacement for the atlas's traversal order.
export function sectorMembers(directory: Directory, readVerified: ReadVerified, center: Geographic, radius: number) {
  const members = {
    areas:new Set(directory.resident), roads:new Set<number>(), features:new Set<number>(), trees:new Set<number>(),
  };
  visitSectors(directory,readVerified,sector => {
    for (const name of sector.areas) members.areas.add(name);
    for (const role of ['roads','features','trees'] as const)
      for (const row of sector[role]) members[role].add(row);
  },overlaps(center,radius));
  return members;
}

// Build once from a verified candidate, not on arrival. Keep the exact cells
// emitted by the packer, including inherited sectors and compressed branches.
export function sectorFootprints(directory: Directory, readVerified: ReadVerified) {
  const footprints: Footprints = Object.fromEntries(Object.keys(directory.areas).map(name => [name,[]]));
  for (const name of directory.resident) {
    if (!Object.hasOwn(footprints,name)) throw new Error('Unknown resident area: '+name);
    footprints[name] = null;
  }
  visitSectors(directory,readVerified,({areas,cell}) => {
    for (const name of areas) {
      const cells = footprints[name];
      if (!Array.isArray(cells)) throw new Error('Unexpected sector area: '+name);
      cells.push(cell);
    }
  });
  for (const [name,cells] of Object.entries(footprints))
    if (cells?.length === 0) throw new Error('Missing sector coverage: '+name);
  return footprints;
}

// A broad query over selected slots only. A hit cannot make other
// dependencies optional; null denotes an always-resident assembly.
export function sectorAreas(footprints: Footprints, center: Geographic, radius: number) {
  const touches = overlaps(center,radius);
  return Object.keys(footprints).filter(name => footprints[name]?.some(touches) ?? true).sort();
}
