import {expect,test} from 'bun:test';
import {baselineFrame,metricGrid,planarLength,ReferenceFrame,RigidPose} from '../src/index.ts';

test('serialized planar lengths preserve the last bit across browser and Bun calculations', () => {
  const x = 253.88 - 47.36, z = 1822.02 - 1957.03;
  expect(planarLength(x,z)).toBe(246.73510188053905);
  expect(planarLength(z,-x)).toBe(planarLength(x,z));
  expect(planarLength(0,0)).toBe(0);
});

test('moving siblings resolve at one instant without sampling their distant parent',()=>{
  const system=ReferenceFrame.root();
  const ship=system.child(()=>{throw Error('No ephemeris for this visit');});
  const times:number[]=[];
  const deck=ship.child(t=>{
    times.push(t);
    return new RigidPose({x:3*t,y:2,z:0},{x:Math.cos(t),y:0,z:Math.sin(t)});
  });
  const seat=deck.child(new RigidPose({x:2,y:0,z:1}));
  const camera=ship.child(t=>{times.push(t);return new RigidPose({x:3*t,y:0,z:0});});
  const t=Math.PI/2,view=seat.relativeTo(camera,t),p={x:.125,y:0,z:0};
  expect(times).toEqual([t,t]);
  const q=view.toParent(p);
  expect(q.x).toBeCloseTo(-1,12);
  expect(q.y).toBe(2);
  expect(q.z).toBeCloseTo(2.125,12);
  const back=camera.relativeTo(seat,t).toParent(q);
  expect(back.x).toBeCloseTo(p.x,12);
  expect(back.z).toBeCloseTo(p.z,12);
  expect(seat.relativeTo(camera,0).toParent(p)).toEqual({x:2.125,y:2,z:1});
  expect(()=>seat.relativeTo(ReferenceFrame.root(),t)).toThrow(/Disconnected/);
  expect(()=>deck.relativeTo(ship,NaN)).toThrow(/time/);
});

test('subtract parent offsets before placing a small cabin in a tilted frame',()=>{
  const system=ReferenceFrame.root(),large={x:1e24,y:2,z:0};
  const a=system.child(new RigidPose(large,{x:1,y:0,z:0},{x:0,y:0,z:1}));
  const b=system.child(new RigidPose(large));
  const cabin=a.child(new RigidPose({x:.001,y:7,z:2}));
  large.x=0;
  expect(cabin.relativeTo(b,0).origin).toEqual({x:.001,y:-2,z:7});
  expect(a.relativeTo(system,0).origin.x).toBe(1e24);
  expect(()=>new RigidPose(large,{x:0,y:1,z:0})).toThrow(/orthonormal/);
  expect(()=>new RigidPose({...large,x:Infinity})).toThrow(/finite/);
});

test('a directed baseline binds the same floor in XZ and in 3D',()=>{
  const a={x:10,z:14},b={x:10,z:20},frame=baselineFrame(a,b);
  expect(frame.point(-3,0)).toEqual(a);
  expect(frame.point(3,0)).toEqual(b);
  expect(frame.local({x:9,z:17})).toEqual({x:0,z:1});
  expect(frame.pose.toParent({x:0,y:4,z:1})).toEqual({x:9,y:4,z:17});
  expect(()=>baselineFrame(a,a)).toThrow(/baseline/);
});

test('signed planes and volumes agree on edges, neighbors and refinement',()=>{
  const coarse=metricGrid(1024),fine=metricGrid(1024,1);
  expect(fine.locate([-512,-.1,512])).toEqual([-1,-1,1]);
  expect(fine.bounds([-1,0])).toEqual({min:[-512,0],max:[0,512]});
  expect(fine.intersect([-513,-512],[0,-.01])).toEqual({first:[-2,-1],last:[0,-1]});
  for(const c of [[3,-2],[3,-2,-1]] as const){
    const children=coarse.children(c);
    expect(children).toHaveLength(2**c.length);
    expect(new Set(children.map(p=>p.join(','))).size).toBe(children.length);
    for(const child of children)expect(fine.parent(child)).toEqual(c);
    expect(coarse.parent(c)).toBeUndefined();
    expect(coarse.neighbors(c)).toHaveLength(2*c.length);
    for(const n of coarse.neighbors(c))expect(coarse.neighbors(n)).toContainEqual(c);
  }
  expect(()=>fine.intersect([1,1],[0,0])).toThrow(/bounds/);
  expect(()=>fine.locate([Infinity,0])).toThrow(/outside/);
  expect(()=>fine.children([.5,0])).toThrow(/outside/);
  expect(()=>metricGrid(1024,31)).toThrow(/grid/);
});
