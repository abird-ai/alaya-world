import {expect,test} from 'bun:test';
import {checkBanks,readPlantedStrip} from '../src/index.ts';

function garden(){
  const placements=[-1,1].map(side=>({x:0,z:0,side,seed:1,runs:[[0,1]]}));
  return {schema:1,stations:[[10,-12,14,-12],[10,12,14,12]],placements,
    steps:[{to:1,y:1,low:0,wall:'slate',canopy:[1,.5]}],
    contact:1,rim:[.1,.2],ends:1,scatter:{inset:.5,density:1,forms:[4]},
    fringe:{drop:.1,rise:[.4,.3],pull:[.1,.1],lift:.2,stem:[.5,.45,.1]}};
}

test('paired beds clear the whole pool orbit, not just its four corners',()=>{
  const s=readPlantedStrip(garden(),2);
  const site={x:0,z:0,radius:9,clear:8,width:40,depth:30};
  checkBanks(s,site);
  expect(()=>checkBanks(s,{...site,radius:11})).toThrow(/orbit/);
  s.placements[1]!.z=18;
  expect(()=>checkBanks(s,site)).toThrow(/boundary/);
});

test('reject folded banks, overlapping runs, disconnected steps and excess foliage',()=>{
  const s=garden(),read=()=>readPlantedStrip(s,6);
  s.stations.push([11,13,15,20]);
  expect(read).toThrow(/folded/);
  s.stations.pop();
  s.placements[0]!.runs.push([0,1]);
  expect(read).toThrow(/runs/);
  s.placements[0]!.runs.pop();
  s.steps[0]!.low=1;
  expect(read).toThrow(/steps/);
  s.steps[0]!.low=0;
  s.stations=Array.from({length:49},(_,i)=>[10,i,14,i]);
  s.placements=Array(8).fill(s.placements[0]);
  s.steps=[{...s.steps[0]!,to:.5},{...s.steps[0]!,y:2,low:1}];
  expect(read).toThrow(/surface budget/);
  readPlantedStrip(s,1);
});
