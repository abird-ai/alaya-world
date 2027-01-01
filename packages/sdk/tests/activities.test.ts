import {expect,test} from 'bun:test';
import {checkActivityBounds,readActivities,type Activities,type Cue,type Friend,type Routine} from '../src/index.ts';

const people:Friend[]=[{id:'lin',name:'Lin',look:2,pace:.65,partner:'bo'},{id:'bo',name:'Bo',look:5,pace:1.65}];
const meet:Cue={do:'meet',seconds:10,at:'gate'},leave:Cue={do:'leave',seconds:10,at:'home'};
const site:Routine={id:'morning',name:'Morning',x:0,z:0,angle:0,cast:['lin','bo'],days:[0,6],hours:[7,9],months:[12,1],
  spots:[{id:'gate',u:-4.8,v:-6.5,capacity:2},{id:'home',u:-4.8,v:-6.5,capacity:6},{id:'view',u:4.8,v:6.5,capacity:1}],
  steps:[meet,{do:'wave',seconds:2,who:'bo',when:'visitor',otherwise:'wait'},
    {do:'walk',seconds:12,at:'view',alternate:'gate'},{do:'stretch',seconds:3,repeat:2},
    {do:'watch',at:'view',seconds:5},{do:'wave',seconds:1,when:'rain',otherwise:'leave'},leave]};
const plan:Activities={schema:1,frame:'local',walk:'garden',nets:[],people,routines:[site]};
const read=(change:object)=>readActivities({...plan,...change},plan.frame,plan.walk);
const routine=(change:object)=>read({routines:[{...site,...change}]});

test('routines share people by reference but own their spots and footprint',()=>{
  const other={...site,id:'evening',x:16,angle:Math.PI/2,hours:[20,24]};
  const shared=read({routines:[site,other]});
  expect(shared.routines?.[1].cast).toEqual(site.cast);
  expect(()=>checkActivityBounds(shared,p=>p.x<24)).toThrow(/bounds: evening/);
  expect(()=>read({routines:[site,{...other,angle:Math.PI/4}]})).toThrow(/Overlapping/);
  expect(()=>read({reunions:[]})).toThrow(/sites/);
  expect(()=>read({people:people.with(0,{...people[0],partner:'lin'})})).toThrow(/partner/);
  expect(()=>routine({cast:['bo']})).toThrow(/Unused/);
  expect(()=>routine({cast:['lin','lin']})).toThrow(/cast/);
  expect(()=>routine({cast:['lin','absent']})).toThrow(/cast/);
  expect(()=>routine({spots:[site.spots[0],site.spots[0]]})).toThrow(/spot/);
  for(const change of [{hours:[18,18]},{days:[0,0]},{months:[1,13]}])expect(()=>routine(change)).toThrow(/schedule/);
});

test('sand follows city bounds and admits disjoint ground inside a concave cutout',()=>{
  const shore=[...Array.from({length:43},(_,x)=>[x,0]),[180,0],[180,5],[10,5],[10,180],[0,180]];
  const ground=read({sand:[shore,[[20,20],[20,30],[30,20]]]});
  expect(()=>checkActivityBounds(ground,p=>p.z<180)).toThrow(/sand outside bounds/);
  expect(()=>read({sand:[shore,[[1,1],[2,1],[1,2]]]})).toThrow(/Overlapping sand/);
  expect(()=>read({sand:[shore],routines:[]})).toThrow(/sites/);
  expect(()=>read({sand:[]})).toThrow(/sand/);
  expect(()=>read({sand:[[[40000,0],[40001,1],[40000,2]]]})).toThrow(/bounds/);
  for(const ring of [shore.slice(0,2),[...shore,[0,1]],[[0,0],[1,0],[0,180.01]],[[0,0],[1,0],[0,NaN]],
    [...shore,shore[0]],[[0,0],[4,0],[1,0]],[[0,0],[6,6],[4,0],[0,4]],[[0,0],[4,0],[4,4],[2,0],[0,4]]])
    expect(()=>read({sand:[ring]})).toThrow(/sand/);
});

test('movement, gaze, guards and actor references have separate permissions',()=>{
  const middle=(cue:object)=>routine({steps:[meet,{seconds:1,...cue},leave]});
  expect(()=>routine({steps:[{...meet,alternate:'view'},leave]})).toThrow(/capacity/);
  expect(()=>routine({steps:[meet,{...leave,when:'clear'}]})).toThrow(/endpoints/);
  expect(()=>middle(meet)).toThrow(/endpoints/);
  expect(()=>middle({do:'walk',at:'gate',alternate:'gate'})).toThrow(/destination/);
  expect(()=>middle({do:'walk',at:'view',who:'lin'})).toThrow(/actor/);
  expect(()=>middle({do:'watch',at:'absent'})).toThrow(/target/);
  expect(()=>middle({do:'rest',at:'view'})).toThrow(/target/);
  expect(()=>middle({do:'wait',otherwise:'rest'})).toThrow(/condition/);
  expect(()=>middle({do:'clap',who:'absent'})).toThrow(/actor/);
  expect(()=>middle({do:'jump'})).toThrow(/cue/);
  expect(()=>middle({do:'wave',script:'other'})).toThrow(/cue/);
});

test('routine descriptions and literal cue captions are bounded plain text',()=>{
  const caption=(line:string)=>routine({description:'朝の散歩 — صباح الخير！',
    steps:[{...meet,line:'At the gate…'},{...site.steps[1],line},leave]});
  const full='🌊'.repeat(160);
  expect(caption(full).routines?.[0].steps[1].line).toBe(full);
  for(const line of ['',full+'!',' hi','<b>Hi</b>','Hi\nthere','Hi\u202e','javascript:go()','https://example.org'])
    expect(()=>caption(line)).toThrow(/line/);
  expect(()=>routine({description:'<p>Walk</p>'})).toThrow(/description/);
});

test('bound both expanded cue count and time, including conditional steps',()=>{
  const clap={do:'clap',when:'partner',repeat:6,seconds:1};
  const count=(repeat:number)=>routine({steps:[meet,...Array(7).fill(clap),{...clap,repeat},leave]});
  const time=(seconds:number)=>routine({steps:[meet,{...clap,seconds:30},{...clap,repeat:5,seconds},leave]});
  count(4);time(20);
  expect(()=>count(5)).toThrow(/budget/);
  expect(()=>time(20.01)).toThrow(/budget/);
  // A one-second cue can send one person down the ten-second exit.
  expect(()=>routine({steps:[meet,{...clap,seconds:30},{...clap,repeat:5,seconds:19},
    {do:'wave',when:'visitor',who:'bo',otherwise:'leave',seconds:1},leave]})).toThrow(/budget/);
  expect(()=>count(1.5)).toThrow(/repeat/);
});
