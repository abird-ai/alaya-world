import {expect,test} from 'bun:test';
import {compileSpan} from '../src/index.ts';

test('a local trestle resolves its deck, repeated members and expanded work', () => {
  const center = {x:0,z:0};
  const pier = {kind:'box',center,width:3,depth:1,angle:0,lo:-4,hi:0,color:0x403121};
  const model = {id:'pier',center,parts:[pier]};
  const run = {stations:[4,12,20],layers:[{model:model.id,graded:true}]};
  const trestle = {id:'footbridge',start:center,end:{x:0,z:24},range:300,deck:'ramp',models:[model],runs:[run]};
  expect(compileSpan(trestle).runs[0].stations).toEqual(run.stations);
  expect(() => compileSpan({...trestle,deck:undefined})).toThrow(/deck/);
  expect(() => compileSpan({...trestle,models:[{...model,id:'other'}]})).toThrow(/model/);
  expect(() => compileSpan({...trestle,models:[{...model,parts:Array(33).fill(pier)}],
    runs:[{...run,stations:Array.from({length:256},(_,i) => i)}]})).toThrow(/budget/);
});
