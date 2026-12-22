import {expect,test} from 'bun:test';
import {checkCrossing,readTrestle,type Trestle} from '../src/index.ts';

function lanterns():Trestle {
  return {schema:1,span:[-12,10],level:6,margin:[0,.1],
    deck:{at:[-1],half:1.3,depth:.6,top:'jade',soffit:'gold',edge:'gold',rails:[]},
    piers:{at:[-10,-5,6],z:-1,radius:.4,sides:6,top:5.5,embed:.1,paint:'jade'},
    braces:[[4,-1.8,5.5,.15,'gold']],
    load:{deck:0,at:[-7,0,4],bounds:[-1,0,-1,1,2,1],trim:0}};
}

test('a lantern trestle keeps the aisle and the well clear at the outer edges',()=>{
  const t=readTrestle(lanterns(),['jade','gold']);
  const site={width:13,depth:10,x:0,z:4,opening:2,orbit:5,aisle:3};
  checkCrossing(t,site);
  expect(()=>checkCrossing(t,{...site,aisle:4.7})).toThrow(/pier clearance/);
  expect(()=>checkCrossing(t,{...site,orbit:7})).toThrow(/pier clearance/);
  expect(()=>checkCrossing(t,{...site,opening:3.7})).toThrow(/crossing/);
});

test('supports, rails and loads must fit the actual decks before repetition',()=>{
  const t=lanterns(),read=()=>readTrestle(t,['jade','gold']);
  t.deck.at.push(3);
  expect(read).toThrow(/unsupported deck/);
  t.deck.at.pop();
  t.deck.rails.push([1.5,.2,.2,'gold']);
  expect(read).toThrow(/rails/);
  t.deck.rails.pop();
  t.load.at[2]=1.9;
  expect(read).toThrow(/load fit/);
  t.load.at[2]=4;
  t.piers.at=Array.from({length:16},(_,i)=>i-10);
  t.piers.sides=32;
  t.braces=Array(8).fill(t.braces[0]);
  expect(read).toThrow(/surface budget/);
});
