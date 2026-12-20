import {expect,test} from 'bun:test';
import {compileStructure} from '../src/index.ts';

test('a standalone lantern needs equal contours and bounded surface work', () => {
  const center = {x:0,z:0}, base = {center,radius:3,sides:8};
  const shade = {kind:'loft',base,top:{...base,radius:1},lo:3,hi:6,color:0xfac352};
  const build = (...parts:unknown[]) => compileStructure({id:'lantern',center,parts});
  expect(build(shade).schema).toBe(1);
  expect(() => build({...shade,top:{...base,sides:7}})).toThrow(/contours/);
  expect(() => build({...shade,base:{scale:1}})).toThrow(/outline/);
  expect(() => build({...shade,ribs:{every:0,radius:.1,range:80,color:0}})).toThrow();
  const a = {...center,y:1};
  expect(() => build({kind:'rod',a,b:a,radius:.1,color:0})).toThrow(/Degenerate/);
  expect(() => build(...Array(65).fill({...shade,base:{...base,sides:64},top:undefined,lid:0}))).toThrow(/budget/);
});
