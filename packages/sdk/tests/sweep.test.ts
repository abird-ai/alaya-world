import {expect,test} from 'bun:test';
import {compileSweep} from '../src/index.ts';

test('a curved gallery cuts a right-hand balcony into the handrail at its joint', () => {
  const spine = [{x:0,z:0},{x:0,z:6},{x:8,z:12}];
  const arm = {index:1,depth:5},rail = {from:1,to:15};
  const platform = {halfWidth:2,inset:.4,radius:1,side:1,arms:[arm]};
  const source = {deck:'gallery',spine,rail,step:3,platform};
  const {chain,views:[v],cuts} = compileSweep(source);
  expect(chain).toEqual([0,6,16]);
  expect(cuts.filter(s => s>=4 && s<=8)).toEqual([4,6,8]);
  expect(v.a).toEqual(spine[1]);
  expect(v.b.x).toBeGreaterThan(v.a.x);
  expect(v.out.x*v.u.x+v.out.z*v.u.z).toBeCloseTo(0);
  for (const arms of [[arm,arm],[{...arm,index:2}]])
    expect(() => compileSweep({...source,platform:{...platform,arms}})).toThrow(/joint/);
});
