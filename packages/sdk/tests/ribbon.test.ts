import {expect,test} from 'bun:test';
import {compileProfiledRibbon,compileRibbon} from '../src/index.ts';

test('a turning ribbon clips the toe and seats a joint bearing once on the underside', () => {
  const legs = [{end:{x:0,z:40},levels:[1,5,6],bearings:[.1,.5]},
    {end:{x:30,z:40},levels:[6,0],bearings:[]}];
  const run = {start:{x:0,z:0},half:3,depth:1,headroom:2,pitch:3,legs};
  const {spans:[a,b]} = compileProfiledRibbon(run);
  expect(a.toes).toEqual([{from:0,to:.25}]);
  expect(b.toes).toEqual([{from:.5,to:1}]);
  expect(a.supports).toEqual([{index:1,t:.5,y:4}]);
  legs[1].levels[0] = 5;
  expect(() => compileProfiledRibbon(run)).toThrow(/joint/);
});

test('a descending viaduct widens at a shared bearing without closing the underpass', () => {
  const legs = [{end:{x:40,z:2},half:2,taper:10},{end:{x:.1,z:2},half:3}];
  const run = {axis:{x:1,z:0},start:{x:80,z:1},legs,from:0,to:80,crest:40,rise:5,bend:.001,
    pitch:2,slope:.2,clearance:3,bearings:[40],shoulders:[25,55]};
  const {spans:[first,second]} = compileRibbon(run);
  const joint = first.rows[0];
  expect(joint).toMatchObject({p:legs[0].end,half:3,y:5,solid:false,bearing:true});
  expect(second.rows.at(-1)).toMatchObject({...joint,bearing:false,posts:0});
  expect(second.rows[0].p).toEqual(legs[1].end);
  expect(second.rows[0].solid).toBe(true);
  expect(first.rows.at(-2)!.solid).toBe(true);
  expect(() => compileRibbon({...run,legs:[{...legs[0],taper:undefined},legs[1]]})).toThrow(/taper/);
  expect(() => compileRibbon({...run,bearings:[12]})).toThrow(/clearance/);
});
