import {expect,test} from 'bun:test';
import {checkRadial,courses,truss} from '../src/index.ts';

test('radial drawings bind joints, pitch, paint and inset at each measured scale',()=>{
  const nodes={foot:[0,['base',1,-.2],0],tip:[.5,['span',1],[1],.01]};
  const frame=truss.parse({nodes,ribs:[['foot','tip',.1,'gold',3]],web:[]});
  const shell=courses.parse([['band',['stem',1],0,['stem',.9],[.5],'gold','foliage',[.2]]]);
  const scale={height:9,base:2,span:6,stem:1};
  const bind=(n=12,base=2,paint={gold:1})=>checkRadial({...scale,base},n,paint,[shell],frame);
  expect(bind()).toBeUndefined();
  expect(()=>bind(10)).toThrow(/member/);
  expect(()=>bind(12,.2)).toThrow(/extent/);
  expect(()=>checkRadial(scale,12,{},[shell],frame)).toThrow(/paint/);
  expect(truss.safeParse({nodes,ribs:[['foot','missing',.1,'gold']],web:[]}).success).toBeFalse();
});
