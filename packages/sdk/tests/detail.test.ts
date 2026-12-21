import {expect,test} from 'bun:test';
import {compileDetail,readDetail,type Detail} from '../src/index.ts';

test('a row expands in draw order and the retained envelope bounds every member',()=>{
  const bar:Detail['parts'][number]={kind:'rod',a:[0,0,0],b:[0,1,0],radius:.1,color:'brass'};
  const row={count:3,step:[.5,0,0],members:[bar]};
  const mount={bounds:[-.1,-.1,-.1,1.1,1.1,.1],budget:6,slots:['brass'],parts:[row]};
  const model=compileDetail(mount);
  expect(model.parts[2]).toEqual({...bar,a:[1,0,0],b:[1,1,0]});
  expect(readDetail(JSON.parse(JSON.stringify(model)))).toEqual(model);
  expect(()=>compileDetail({...mount,budget:5})).toThrow(/budget/);
  expect(()=>compileDetail({...mount,parts:[{...row,step:[.51,0,0]}]})).toThrow(/mount/);
  expect(()=>readDetail({...model,parts:[row]})).toThrow();
  expect(()=>readDetail({...model,parts:[{...bar,source:'remote'}]})).toThrow(/fields/);
  expect(()=>readDetail({...model,parts:[{...bar,b:[0,Infinity,0]}]})).toThrow();
});

test('a small count cannot conceal a large sweep or an unbudgeted cap',()=>{
  const base={bounds:[-1,0,-1,1,2,1],budget:12};
  const drum:Detail['parts'][number]={kind:'drum',a:[0,0,0],b:[0,2,0],radius:1,top:.7,sides:6,cap:true,color:'#aa7700'};
  expect(compileDetail({...base,parts:[drum]}).parts).toEqual([drum]);
  expect(()=>compileDetail({...base,parts:[{...drum,sides:7}]})).toThrow(/budget/);
  const ray={kind:'radial',count:5,color:'#ff9911',profile:[[0,0,0],[.8,-.2,1],[1.2,0,1],[.8,.2,1]]};
  expect(()=>compileDetail({...base,parts:[ray]})).toThrow(/mount/);
});
