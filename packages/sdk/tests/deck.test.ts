import {test,expect} from 'bun:test';
import {compileDeck,tiers,type Deck} from '../src/index.ts';

test('a local ramp and its finish need no atlas, host or city selection',()=>{
  const ramp: Omit<Deck,'schema'> = {id:'garden',axis:{x:1,z:0},profile:{kind:'ramp',from:2,to:14,low:0,high:1},
    halfWidth:1.4,margin:.1,lip:.25,contact:'shore',count:3,landing:0,ends:[{x:0,z:4},{x:16,z:4}]};
  expect(compileDeck(ramp)).toEqual({schema:1,...ramp});
  expect(tiers.parse([{form:'box',base:0,rise:.35,width:1,depth:1,material:'stone',color:'#baa581'}])[0]!.color).toBe(0xbaa581);
  for(const edit of [{count:1},{axis:{x:0,z:1}},{contact:'span'},{module:'custom'},
    {profile:{...ramp.profile,high:10}},{ends:[{x:4,z:4},{x:16,z:4}]}])
    expect(()=>compileDeck({...ramp,...edit})).toThrow();
});
