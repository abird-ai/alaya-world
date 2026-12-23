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

test('Detail 3 checks both loft profiles, sail area and full elliptical extent',()=>{
  const lower=[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]];
  const hull={kind:'loft',lower,upper:lower.map(([x,,z])=>[x,1,z]),cap:true,color:'shell'};
  const sail={kind:'triangle',a:[0,1,0],b:[0,1,1],c:[0,2,0],color:'shell'};
  const float={kind:'drum',a:[0,0,0],b:[0,1,0],radius:.5,top:.2,depth:[1,.4],sides:8,cap:true,color:'shell'};
  const base={schema:3,bounds:[-1,0,-1,1,2,1],budget:25,slots:['shell'],parts:[hull,sail,float]};
  const model=compileDetail(base);
  expect(model.parts.map(p=>p.kind)).toEqual(['loft','triangle','drum']);
  expect(()=>readDetail({...model,schema:2})).toThrow(/loft/);
  expect(()=>readDetail({...model,budget:24})).toThrow(/budget/);
  expect(()=>compileDetail({...base,parts:[{...hull,upper:hull.upper.toReversed()}]})).toThrow(/profile/);
  expect(()=>compileDetail({...base,parts:[{...sail,c:sail.b}]})).toThrow(/degenerate/);
  expect(()=>compileDetail({...base,parts:[{...float,depth:[1,2]}]})).toThrow(/mount/);
});

test('Detail 4 admits a pitched peak and a turned house drum, not a collapsed base',()=>{
  const roof={kind:'quad',a:[-1,1,0],b:[1,1,0],c:[0,2,0],d:[0,2,0],glow:false,color:'#334455'};
  const tower={kind:'drum',a:[0,0,0],b:[0,1,0],radius:1,top:1,sides:8,cap:false,
    finish:'house',phase:-1.2,rows:2,color:'#ffeecc'};
  const model=compileDetail({schema:4,bounds:[-1,0,-1,1,2,1],budget:10,parts:[roof,tower]});
  expect(readDetail(JSON.parse(JSON.stringify(model)))).toEqual(model);
  expect(()=>readDetail({...model,schema:3})).toThrow(/degenerate/);
  expect(()=>readDetail({...model,schema:3,parts:[tower]})).toThrow(/phase/);
  expect(()=>readDetail({...model,parts:[{...tower,phase:4}]})).toThrow(/phase/);
  expect(()=>readDetail({...model,parts:[{...roof,b:roof.a}]})).toThrow(/degenerate/);
});

test('textured courses and separate lids require Detail 2 and fit the same envelope',()=>{
  const base={schema:2,bounds:[-1,0,-1,1,2,1],budget:16};
  const shell={kind:'drum',a:[0,0,0],b:[0,2,0],radius:1,top:.7,sides:8,cap:false,
    finish:'classic',rows:2,color:'#aa7700'};
  const lid={kind:'disc',a:[0,2,0],radius:.7,sides:8,glow:true,color:'#ffeecc'};
  const model=compileDetail({...base,parts:[shell,lid]});
  expect(readDetail(JSON.parse(JSON.stringify(model)))).toEqual(model);
  expect(()=>readDetail({...model,schema:1})).toThrow(/finish/);
  expect(()=>compileDetail({...base,parts:[shell,{...lid,a:[.4,2,0]}]})).toThrow(/mount/);
  expect(()=>compileDetail({...base,parts:[shell,lid],budget:15})).toThrow(/budget/);
  expect(()=>compileDetail({...base,parts:[{...shell,finish:'edge'}]})).toThrow(/straight/);
});
