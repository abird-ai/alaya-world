import {expect,test} from 'bun:test';
import {compileGallery} from '../src/index.ts';

test('openings split the floor, not the shop row or the straight flight', () => {
  const source = {
    spine:[[0,1],[12,3],[26,1],[40,5]],branches:[],portals:[[17,25]],
    crossings:[[0,6],[16,20],[30,40]],escalators:[6,20],run:10,apron:2,framePitch:5,shopPitch:6,
  };
  const model = compileGallery(source);
  expect(model.rows.front[0]).toEqual({a:0,b:17,count:3});
  expect(model.panels.find(p => p.a===17)).toMatchObject({portal:true,bridge:true});
  expect(model.infill.filter(p => p.bed===0).map(p => p.a)).toEqual([6,12]);
  expect(model.belts[0].base+10*model.belts[0].slope).toBeCloseTo(2);
  expect(() => compileGallery({...source,crossings:[[0,6],[16,17],[30,40]]})).toThrow(/landing/);
  expect(() => compileGallery({...source,canvas:[25,35]})).toThrow(/display/);
});
