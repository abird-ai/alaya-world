import {expect,test} from 'bun:test';
import {compilePier} from '../src/index.ts';

test('an open pier ends at the crossbar and keeps the walk inside its rails', () => {
  const end={x:0,z:50},cross=[{x:9,z:50},end,{x:-10,z:50}];
  const build=(x=0,bar=cross) => compilePier({line:[{x:0,z:0},{x,z:16},end],cross:bar,
    half:3,head:4,reach:10,first:8,interval:16,rods:[-8,7]});
  const {deck,lamps}=build();
  expect(deck).toEqual([[0,-3],[46,-3],[46,-10],[54,-10],[54,10],[46,10],[46,3],[0,3]]);
  expect(lamps).toEqual([{at:8,side:1},{at:24,side:-1},{at:40,side:1}]);
  expect(() => build(3)).toThrow(/alignment/);
  expect(() => build(0,[cross[0],{x:0,z:49},cross[2]])).toThrow(/alignment/);
  expect(() => build(0,[...cross].reverse())).toThrow(/alignment/);
});
