import {expect,test} from 'bun:test';
import {compileFrontage,compileStructure} from '../src/index.ts';

test('a terrace shares floor variants but accounts for each occupied level', () => {
  const center = {x:0,z:0};
  const floors = [[{kind:'fan' as const,center,y:.6,radius:.7,sides:64,color:'leaf'}]];
  const build = (sequence:number[],pitch=3) => compileStructure({id:'terrace',center,floors,
    parts:[{kind:'stack',base:5,pitch,sequence}]});
  expect(build([0,0,0]).floors).toEqual(floors);
  expect(() => build([0,1])).toThrow(/variant/);
  expect(() => build([0,0],500)).toThrow(/height/);
  expect(() => build(Array(65).fill(0))).toThrow(/budget/);
});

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

test('compact rows charge the whole planting, not just one fan', () => {
  const a = {x:0,z:0},b = {x:30,z:0};
  const hedge = {kind:'hedge' as const,a,b,y:1,count:64,radius:1,swing:.1,sides:64,color:'leaf',tint:0,every:3};
  const row = (change = {}) => compileStructure({id:'bed',center:a,parts:[{...hedge,...change}]});
  expect(row().parts).toEqual([hedge]);
  expect(() => row({count:65})).toThrow(/budget/);
  expect(() => row({swing:1})).toThrow(/Degenerate/);
});

test('a crown divides unequal surveyed edges and clears its base', () => {
  const outline = [{x:0,z:0},{x:20,z:0},{x:20,z:8},{x:0,z:8}];
  const skin = {kind:'crown',base:20,height:120,cap:12,pitch:4,bay:2,reverse:true,fin:.4,lip:.2,
    every:2,belt:5,depth:.6,tint:1,light:2,band:3};
  const tower = (change = {}) => compileFrontage({outline,skin:{...skin,...change}});
  expect(tower().skin).toMatchObject({storeys:25,roof:108,bays:[10,4,10,4]});
  expect(() => tower({cap:100})).toThrow(/crown/);
});
