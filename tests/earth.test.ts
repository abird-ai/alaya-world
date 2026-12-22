import {expect, test} from 'bun:test';
import {metricGrid} from '../packages/sdk/src/metric.ts';
import {earthCoverage, earthFrame, earthGrid as grid, earthPosition} from '../src/index.ts';

test('one owner for a pole, date line or face tie; closed queries include every contact', () => {
  for (const lat of [-90,90]) {
    const p = {lat,lon:0};
    expect(grid.locate({lat,lon:130},30)).toBe(grid.locate(p,30));
    expect(grid.intersect(p,0,20)).toHaveLength(4);
  }
  const line = {lat:0,lon:-180};
  expect(grid.locate(line,30)).toBe(grid.locate({lat:0,lon:180},30));
  const [east,west] = [179.9999,-179.9999].map(lon => grid.locate({lat:.01,lon},15));
  expect(grid.neighbors(east)).toContain(west);
  expect(grid.intersect(line,30,15)).toHaveLength(4);
  const corner = grid.bounds('0')[2];
  expect(grid.locate(corner,0)).toBe('0');
  expect(grid.intersect(corner,0,0)).toEqual(['0','1','2']);
  expect(grid.intersect(corner,0,30)).toHaveLength(3);
  expect(grid.intersect({lat:0,lon:44.9999},20,0)).toEqual(['0','1']);
  expect(grid.intersect({lat:0,lon:0},Math.PI*6371008.8,0)).toEqual(['0','1','2','3','4','5']);
});

test('all oriented seams preserve the same edge in reverse, including at maximum depth', () => {
  for (let face = 0; face < 6; face++) for (const level of [0,30]) {
    const n = 2**level;
    for (const [i,j] of [[0,0],[n-1,n-1]]) {
      const cell = grid.key({face,level,i,j});
      expect(grid.locate(grid.center(cell),level)).toBe(cell);
      const corners = grid.bounds(cell);
      const neighbors = grid.neighbors(cell);
      expect(new Set(neighbors).size).toBe(4);
      for (const other of neighbors) {
        expect(grid.neighbors(other)).toContain(cell);
        const shared = grid.bounds(other).filter(p => corners.some(q => q.lat === p.lat && q.lon === p.lon));
        expect(shared).toHaveLength(2);
      }
    }
  }
});

test('refinement agrees with local quadrants; a sparse seam only returns touching leaves', () => {
  const coarse = grid.locate({lat:1.3,lon:103.8},15), {face,i,j} = grid.address(coarse);
  const children = metricGrid(1024,15).children([i,j]);
  expect(grid.children(coarse)).toEqual(children.map(([x,z]) => grid.key({face,level:16,i:x,j:z})));
  const leaves = ['0','10','11','13',...grid.children('12'),'4'];
  const selection = earthCoverage(leaves);
  expect(selection.neighbors('0')).toEqual(['4','10','120','122']);
  expect(selection.neighbors('122')).toContain('0');
  expect(selection.at(grid.center('12231'))).toBe('122');
  expect(selection.at(grid.center('3'))).toBeUndefined();
  expect(() => selection.neighbors('12')).toThrow(/leaf/);
  expect(() => earthCoverage(['2','201'])).toThrow(/Overlapping/);
  expect(() => earthCoverage(['0','0'])).toThrow(/Overlapping/);
});

test('WGS84 local metres preserve east, ellipsoidal height and south across the date line', () => {
  const frame = earthFrame({lat:0,lon:180});
  const east = frame.toLocal(earthPosition({lat:0,lon:-179.999}));
  expect(east.x).toBeCloseTo(111.31949,5);
  expect(east.z).toBeCloseTo(0,9);
  const south = frame.toLocal(earthPosition({lat:-.001,lon:180}));
  expect(south.z).toBeCloseTo(110.57428,5);
  const pole = earthFrame({lat:90,lon:0},12);
  expect(pole.origin.z).toBeCloseTo(6356752.314245+12,5);
  expect(pole.toLocal(earthPosition({lat:90,lon:80})).y).toBeCloseTo(-12,7);
});

test('invalid addresses and unbounded queries fail rather than wrap or truncate', () => {
  const p = {lat:0,lon:0};
  expect(grid.parent('5')).toBeUndefined();
  expect(grid.children(grid.locate(p,30))).toEqual([]);
  for (const cell of ['', '6', '14', '0'.repeat(32)]) expect(() => grid.address(cell)).toThrow(/cell/);
  expect(() => grid.key({face:1,level:2,i:4,j:0})).toThrow(/address/);
  expect(() => grid.locate(p,31)).toThrow(/level/);
  expect(() => grid.locate({lat:NaN,lon:0},1)).toThrow(/WGS84/);
  expect(() => grid.locate({lat:90,lon:181},1)).toThrow(/WGS84/);
  expect(() => grid.intersect(p,-1,3)).toThrow(/radius/);
  expect(() => grid.intersect(p,100000,30)).toThrow(/coarser/);
});
