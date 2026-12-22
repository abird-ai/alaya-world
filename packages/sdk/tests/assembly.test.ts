import {expect,test} from 'bun:test';
import hall from '../examples/lantern-hall.json';
import {checkPassage,checkPlaza,readAssembly,readBays,readCarving,readPerimeter,readPlanting} from '../src/index.ts';

test('a mirrored finial fits its own mount and charges both sides',()=>{
  const pearl={kind:'oval',center:[0,1,3],radii:[.6,.5,.75],color:'glaze'};
  const pin={kind:'pin',x:0,z:1,low:0,high:3,root:.4,tip:.1,color:0xa06446};
  const group={sides:[-1,1],parts:[pin,pearl]};
  const art={schema:1,groups:[group]};
  const read=()=>readCarving(art,{glaze:0xffefb4},1.6,3.75);
  expect(read().groups[0]!.parts).toHaveLength(2);
  pearl.center[1]=1.1;
  expect(read).toThrow(/outside mount/);
  pearl.center[1]=1;
  pearl.color='missing';
  expect(read).toThrow(/paint/);
  pearl.color='glaze';
  art.groups=Array(2).fill({sides:[-1,1],parts:Array(22).fill(pearl)});
  expect(read).toThrow(/budget/);
});

test('bays mirror both anchors and local offsets in drawing order, within one shared budget',()=>{
  const {place}=readBays({study:[['shelf',1,2],['desk',0,4]]},['shelf','desk']);
  const wing={sides:[-1,1],runs:[['study',[[8,1],[9,11]]]]};
  expect(place([wing]).map(p=>[p.kind,p.x,p.z])).toEqual([
    ['shelf',-9,3],['desk',-8,5],['shelf',-10,13],['desk',-9,15],
    ['shelf',9,3],['desk',8,5],['shelf',10,13],['desk',9,15],
  ]);
  expect(()=>place([{sides:[1],runs:[['unknown',[[1,1]]]]}])).toThrow(/run/);
  expect(()=>place([wing,{sides:[1,-1],runs:[['study',Array(64).fill([1,1])]]}])).toThrow(/budget/);
});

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

test('a circular cloister keeps its doorway across the seam and charges every course',()=>{
  const site={count:24,width:18,depth:18};
  const p={schema:1,rings:[[16,16],[13,13]],gaps:[[23,2],[11,2]],
    wall:[['face',0,0,4,'stone',['glass'],1]],
    upper:[['band',0,2,4,'stone'],['post',2,4,5,.06,'iron']]};
  expect([...readPerimeter(p,site).open]).toEqual([23,0,11,12]);
  expect(()=>readPerimeter(p,{...site,barrier:{width:16,depth:16,height:4,open:[0,1,11,12]}})).toThrow(/surveyed openings/);
  expect(()=>readPerimeter({...p,gaps:[[23,2],[1,1]]},site)).toThrow(/overlapping/);
  expect(()=>readPerimeter({...p,upper:[['band',0,1,1,'stone']]},site)).toThrow(/upper.0/);
  expect(()=>readPerimeter({...p,upper:Array(24).fill(p.upper[1])},{...site,count:192})).toThrow(/budget/);
});

test('planted caps cannot outgrow a bowl, occupy the aisle or multiply without limit',()=>{
  const a=readAssembly({schema:1,overheads:[],groups:[{id:'bed',at:[[5,2],[-6,2]],layer:'solid',
    parts:[{kind:'edge',y:.6,depth:.65,color:0,base:{center:{x:0,z:0},radius:1,sides:8}}]}]});
  const bounds={half:8,north:0,south:6,start:0,clear:4};
  checkPlaza(a,bounds);
  const b={group:'bed',soil:1,rows:[[.5,8,1,1]]};
  expect(readPlanting([b],a)).toHaveLength(1);
  expect(()=>readPlanting([{...b,rows:[[1,4,1,1]]}],a)).toThrow(/bed.rows/);
  a.groups[0]!.at[0]=[4,2];
  expect(()=>checkPlaza(a,bounds)).toThrow(/aisle/);
  a.groups[0]!.at=Array(20).fill([5,2]);
  expect(()=>readPlanting([{...b,rows:[[.5,32,1,1]]}],a)).toThrow(/budget/);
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
