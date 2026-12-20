import {expect,test} from 'bun:test';
import {compileFrontage,compileTerrace} from '../src/index.ts';

test('curved towers meet a common deck and leave its observation edge open', () => {
  const model = {
    count:8,height:80,roof:94,curve:3,crownDepth:15,roomWidth:3,storeys:20,group:5,belt:10,
    balcony:1,fin:5,bearing:3,lobbyInset:1,
    towers:[{count:6,start:2,end:4,depth:22,bend:4}],lookouts:[],
    pool:{first:1,last:3,outer:2,inner:5,water:1},planting:{inset:1,runs:[{first:4,last:6,pitch:5}]},
    layers:[{inset:4,lift:0,color:1},{inset:0,lift:14,color:2}],
  };
  const t = compileTerrace(model);
  expect(t.levels.at(-1)).toEqual({y:80,factor:0});
  expect(t.layers[0].y).toBe(80);
  expect(() => compileTerrace({...model,roof:93})).toThrow(/bearing/);
  expect(() => compileTerrace({...model,group:6})).toThrow(/bearing/);
});

test('arched sections divide each side by distance, not by vertex index', () => {
  const outline = [{x:0,z:0},{x:1,z:0},{x:10,z:0},{x:10,z:4},{x:0,z:4}];
  const skin = {kind:'glasshouse',cut:2,height:17,ribs:4,bow:.1,fan:.3,detail:200,near:16,far:8,
    sill:3,power:.7,glass:1,rib:2};
  const house = compileFrontage({outline,skin}).skin;
  if (house.kind!=='glasshouse') throw Error('Wrong profile');
  expect(house.sections[4]).toEqual({a:{x:5,z:4},b:{x:5,z:0},rise:14});
  expect(() => compileFrontage({outline,skin:{...skin,cut:4}})).toThrow(/axis/);
});
