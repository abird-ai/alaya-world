import {expect, test} from 'bun:test';
import {earthGrid as grid} from '../src/earth/grid.ts';
import {areaLimit} from '../packages/sdk/src/areas.ts';
import {objectStore, sectorBuilder} from '../src/sectors/builder.ts';
import {sectorAreas, sectorFootprints, sectorMembers} from '../src/sectors/query.ts';

const parent = grid.locate({lat:1.3,lon:103.8},11);

test('dense placements split without multiplying a common crossing or dropping row identities', () => {
  const store = objectStore(), builder = sectorBuilder(store);
  const cells = [parent].flatMap(grid.children).flatMap(grid.children).map(grid.center);
  // More than 512 KiB even without the sector envelope.
  const ids = Array.from({length:92000},(_,i) => i);
  expect(JSON.stringify(ids).length).toBeGreaterThan(areaLimit);
  for (const row of ids) builder.add({kind:'features',row},cells[row%cells.length],1);
  builder.add({kind:'area',name:'crossing'},grid.center(parent),150);
  builder.add({kind:'area',name:'crossing'},cells[0],5);
  builder.add({kind:'area',name:'entry'},cells[0],5);
  // The western neighbor stays coarse. A road touches it and both fine leaves.
  const west = grid.neighbors(parent)[0], seam = grid.bounds(grid.children(parent)[0])[3];
  builder.add({kind:'trees',row:0},grid.center(west),1);
  builder.add({kind:'roads',row:2},seam,1);
  const {index,stats} = builder.finish();
  expect(stats.splits).toBeGreaterThan(0);
  const bytes = (ref: typeof index) => store.objects.get(ref.sha256)!;
  const read = (ref: typeof index) => JSON.parse(new TextDecoder().decode(bytes(ref)));
  const rows: number[] = [], owners: string[] = [];
  for (const [cell,ref] of read(index).sectors) {
    expect(ref.bytes).toBeLessThanOrEqual(areaLimit);
    const sector = read(ref);
    expect(sector.cell).toBe(cell);
    if (sector.areas.includes('crossing')) owners.push(cell);
    rows.push(...sector.features);
  }
  expect(owners).toEqual([parent]);
  expect(rows.sort((a,b) => a-b)).toEqual(ids);

  const areas = {base:index,crossing:index,entry:index};
  const directory = {index,resident:['base'],areas};
  const coverage = sectorFootprints(directory,bytes);
  const edge = sectorMembers(directory,bytes,seam,0);
  expect([...edge.areas].sort()).toEqual(['base','crossing']);
  expect([...edge.roads]).toEqual([2]);
  expect([...edge.trees]).toEqual([0]);
  // Only grandchildren 02 and 20 meet the western midpoint.
  expect(edge.features.size).toBe(2*ids.length/cells.length);
  expect([...edge.features].every(i => i%cells.length === 2 || i%cells.length === 8)).toBe(true);
  expect(sectorAreas(coverage,cells[0],5)).toEqual(['base','crossing','entry']);
  expect(sectorAreas(coverage,cells[15],5)).toEqual(['base','crossing']);
});

test('project compressed branches once, never mistake a missing leaf for an empty area', () => {
  const store = objectStore(), builder = sectorBuilder(store);
  const p = grid.center(parent);
  builder.add({kind:'area',name:'terminal'},p,500);
  for (let i = 0; i < 130; i++)
    builder.add({kind:'roads',row:i},grid.center(grid.key({face:4,level:11,i,j:0})),1);
  const {index} = builder.finish();
  const directory = {index,resident:[],areas:{terminal:index}};
  function read(ref: typeof index) {
    const data = store.objects.get(ref.sha256);
    if (!data) throw Error('Missing object');
    return data;
  }
  const project = () => sectorFootprints(directory,read);
  const coverage = project();
  expect(coverage).toEqual({terminal:[parent]});
  expect(sectorAreas(coverage,p,950)).toEqual(['terminal']);
  expect(sectorAreas(coverage,{lat:0,lon:0},950)).toEqual([]);
  const leaf = [...store.objects].find(([,bytes]) => JSON.parse(new TextDecoder().decode(bytes)).cell === parent)!;
  store.objects.delete(leaf[0]);
  const remote = grid.center(grid.key({face:4,level:11,i:0,j:0}));
  expect([...sectorMembers(directory,read,remote,0).roads]).toEqual([0]);
  expect(() => sectorMembers(directory,read,p,950)).toThrow('Missing object');
  expect(project).toThrow('Missing object');
});

test('refuse a coincident over-budget cluster and excessive spatial expansion', () => {
  const builder = sectorBuilder(objectStore()), p = grid.center(parent);
  for (let row = 0; row < 92000; row++) builder.add({kind:'roads',row},p,1);
  expect(() => builder.finish()).toThrow(/Unsplittable/);
  const other = sectorBuilder(objectStore());
  expect(() => other.add({kind:'area',name:'global'},p,2e7)).toThrow(/Too many/);
});
