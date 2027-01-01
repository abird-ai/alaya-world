import {expect,test} from 'bun:test';
import {joinActivities,type Activities,type Friend} from '../src/index.ts';

const base={schema:1,frame:'garden',walk:'garden/walk-v1'} as const;
const lin={id:'lin',name:'Lin',look:2,pace:1,partner:'bo'},bo={id:'bo',name:'Bo',look:4,pace:1.2};
const court=(n:number):Activities=>({...base,nets:[
  {id:'net-'+n,name:'Net',x:n*20,z:40,angle:0,height:2.4,span:9.5},
]});
const gathering=(n:number,people:Friend[]=[lin,bo]):Activities=>({...base,nets:[],people,routines:[{
  id:'walk-'+n,name:'Walk',x:n*20,z:0,angle:0,cast:people.map(p=>p.id),days:[2],hours:[8,10],
  spots:[{id:'gate',u:0,v:-4,capacity:6},{id:'path',u:1,v:3,capacity:6}],
  steps:[{do:'meet',at:'gate',seconds:2},{do:'leave',at:'path',seconds:3}],
}]});

test('join keeps first appearances and detaches the editable result from every part',()=>{
  const other={partner:'bo',pace:1,look:2,name:'Lin',id:'lin'},ami={...bo,id:'ami',name:'Ami'};
  const parts=[court(3),gathering(2),court(1),gathering(0,[ami,bo,other])];
  const before=structuredClone(parts),joined=joinActivities(parts);
  expect(joined.nets.map(n=>n.id)).toEqual(['net-3','net-1']);
  expect(joined.people).toEqual([lin,bo,ami]);
  expect(joined.routines).toEqual([parts[1].routines![0],parts[3].routines![0]]);
  joined.nets[0].height=2.1;
  joined.people![0].name='New';
  joined.routines![1].steps[0].seconds=9;
  expect(parts).toEqual(before);
});

test('join preserves sand order and checks crossings and limits across parts',()=>{
  const a=court(0),b=gathering(1),c=court(2);
  a.sand=[[[30,0],[30,2],[40,2],[40,0]],[[0,0],[1,0],[0,1]]];
  b.sand=[[[10,0],[12,0],[10,2]],[[20,0],[22,0],[20,2]]];
  const joined=joinActivities([a,c,b]);
  expect(joined.sand).toEqual([...a.sand,...b.sand]);
  expect(joined.sand![0][0]).not.toBe(a.sand[0][0]);
  c.sand=[[[34,-1],[36,-1],[36,3],[34,3]]];
  expect(()=>joinActivities([a,c])).toThrow(/Overlapping sand/);
  expect(()=>joinActivities([a,b,c])).toThrow(/sand ring count/);
});

test('each part must stand alone and agree on identity; sites never coalesce',()=>{
  const a=gathering(0),b=gathering(1);
  for(const change of [{frame:'other'},{walk:'other'}])expect(()=>joinActivities([a,{...b,...change}])).toThrow(/frame or walk/);
  expect(()=>joinActivities([a,gathering(1,[lin])])).toThrow(/partner/);
  for(const change of [{name:'Bee'},{look:1},{pace:1.21},{partner:'lin'}])
    expect(()=>joinActivities([a,gathering(1,[lin,{...bo,...change}])])).toThrow(/Conflicting.*bo/);
  expect(()=>joinActivities([a,a])).toThrow(/Duplicate/);
  b.routines![0].x=15;
  expect(()=>joinActivities([a,b])).toThrow(/Overlapping/);
});

test('bound parts before joining and apply site and cast limits to the union',()=>{
  const courts=Array.from({length:7},(_,i)=>court(i)),groups=Array.from({length:8},(_,i)=>gathering(i));
  expect(joinActivities([...courts,...groups]).people).toEqual([lin,bo]);
  expect(()=>joinActivities([])).toThrow(/parts/);
  expect(()=>joinActivities([...courts,...groups,court(7)])).toThrow(/parts/);
  expect(()=>joinActivities([...courts,court(7)])).toThrow(/sites/);
  const crowds=Array.from({length:6},(_,i)=>gathering(i,Array.from({length:6},(_,j)=>({...bo,id:`p-${i}-${j}`}))));
  expect(()=>joinActivities(crowds)).toThrow(/people/);
});

test('reject nonportable fields without invoking accessors',()=>{
  let called=false;
  const computed={...bo,get pace(){called=true;return bo.pace;}};
  for(const person of [computed,Object.create(bo),Object.defineProperty({...bo},'extra',{value:1}),{...bo,[Symbol()]:1}])
    expect(()=>joinActivities([gathering(0,[lin,person])])).toThrow(/portable/);
  const part=court(0);
  Object.assign(part.nets,{extra:1});
  expect(()=>joinActivities([part])).toThrow(/portable/);
  expect(called).toBe(false);
});
