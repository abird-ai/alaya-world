import {expect,test} from 'bun:test';
import {readBasin,type Basin} from '../src/index.ts';

const site={radius:3,extent:5,paints:['jade','gold'],opening:{radius:1,height:8,sections:24}};
function well():Basin {
  return {schema:1,sections:24,contact:.8,apron:[],water:[2.8,.2,'jade'],
    rim:[['band',3,.8,2.6,.8,'gold'],['edge',3,.8,.8,'jade']],posts:[],
    fall:{paint:'jade',rows:[[.2,.45],[5,.7],[8,1]]},
    spray:[{seed:11,count:18,radius:[.8,.5],rise:[.2,.6],foot:[.1,.2],sweep:[.4,.2],paint:'gold'}]};
}

test('a fall seals against the pool and opening, not just the top of the profile',()=>{
  const b=well(),read=()=>readBasin(b,site);
  read();
  b.fall.rows[2]=[8,1.06];
  read();
  expect(()=>readBasin(b,{...site,opening:{...site.opening,sections:12}})).toThrow(/opening/);
  b.fall.rows=[[.2,.45],[7.99,.7],[8.1,1]];
  expect(read).toThrow(/opening/);
  b.fall.rows=[[.21,.45],[8,1]];
  expect(read).toThrow(/reach the water/);
  b.fall.rows=[[.2,.45],[8,1]];
  b.water[0]=2.5;
  expect(read).toThrow(/unsealed/);
});

test('charge all rings, posts and spray batches and keep the entire sheet over water',()=>{
  const b=well(),read=()=>readBasin(b,site);
  b.spray[0]!.foot[0]=1.49; // Within the radius but beyond the nearest flat.
  expect(read).toThrow(/spray/);
  b.spray[0]!.foot[0]=.1;
  b.spray[0]!.count=150;
  b.spray.push({...b.spray[0]!});
  expect(read).toThrow(/budget/);
  b.spray=[];
  b.sections=128;
  b.fall.rows=Array.from({length:32},(_,i)=>[i/4,1]);
  b.fall.rows[31]=[8,1];
  b.posts=Array(8).fill([1,0,.75,.88,.02,'gold']);
  expect(read).toThrow(/budget/);
  b.posts[0]![0]=3;
  expect(read).toThrow(/posts/);
});
