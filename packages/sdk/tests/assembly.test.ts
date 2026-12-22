import {expect,test} from 'bun:test';
import hall from '../examples/lantern-hall.json';
import {checkPassage,readAssembly} from '../src/index.ts';

test('an open hall shares a threshold, not a roof design',()=>{
  const a=readAssembly(structuredClone(hall));
  const site={half:8,length:54,clear:5,height:5.58};
  checkPassage(a,site);
  expect(()=>checkPassage(a,{...site,height:5})).toThrow(/overheads.0: outside site/);
  expect(()=>checkPassage(a,{...site,length:53})).toThrow(/thresholds/);
  a.groups[2]!.at[0]=[-5,3];
  expect(()=>checkPassage(a,site)).toThrow(/terracotta: aisle/);
  a.groups[2]!.at[0]=[-6,1];
  expect(()=>checkPassage(a,site)).toThrow(/terracotta: aisle or join/);
});

test('reject unbound work before placing or drawing a hall',()=>{
  const a=readAssembly(structuredClone(hall));
  const roof=a.groups[3]!,pier=a.groups[2]!;
  roof.layer=1;
  expect(()=>readAssembly(a)).toThrow(/clerestory.layer/);
  roof.layer=0;
  a.overheads[0]![4]=5;
  expect(()=>readAssembly(a)).toThrow(/clerestory.parts.0: overhead/);
  a.overheads[0]![4]=5.45;
  Object.assign(pier.parts[0]!,{depth:2});
  expect(()=>readAssembly(a)).toThrow(/terracotta.parts/);
  Object.assign(pier.parts[0]!,{depth:7});
  roof.parts=Array(32).fill(roof.parts[0]);
  roof.at=Array(64).fill([0,0]);
  expect(()=>readAssembly(a)).toThrow(/surface budget/);
});
