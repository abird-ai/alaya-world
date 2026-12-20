import {expect,test} from 'bun:test';
import {compileQuay} from '../src/index.ts';

test('both ramps taper the whole stair; the observer stands off the steps', () => {
  const source = {
    origin:{x:0,z:0},towards:{x:0,z:60},bounds:{west:-8,east:8,north:0,south:60},
    start:2,end:57,ramp:5,width:2,tread:.5,steps:3,rise:.15,apronEnd:56,
    bench:4,bed:4,lamp:-4,approach:1,stand:1,
    seats:[12],beds:[20],lamps:[12],telescopes:[{u:34,v:5}],
  };
  const q = compileQuay(source);
  expect(q.spans).toEqual([2,7,52,57]);
  expect(q.risers.at(-1)).toEqual({offset:q.extent,height:.15});
  expect(() => compileQuay({...source,telescopes:[{u:34,v:4}]})).toThrow(/apron/);
  expect(() => compileQuay({...source,telescopes:[{u:12,v:5}]})).toThrow(/apron/);
  expect(() => compileQuay({...source,beds:[13]})).toThrow(/fixture/);
  expect(() => compileQuay({...source,ramp:1})).toThrow(/ramp/);
});
