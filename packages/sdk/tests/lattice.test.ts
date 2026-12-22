import {expect,test} from 'bun:test';
import {compileLattice,lattice,readDetailMounts,readLatticeSection,type DetailMounts,type LatticeSection} from '../src/index.ts';

test('every course closes at both distances and coating stays on its own rings',()=>{
  const roof={
    sections:{near:48,far:24},stagger:.5,courses:[{from:1,stride:4},{from:3,stride:2}],
    ribs:{every:4,solidThrough:1,radial:.1,diagonal:.08},
    frit:{from:2,coverage:[1,3],period:5,advance:2,paint:'#eefaff'},
  };
  const shell=lattice.parse(roof);
  expect(compileLattice(shell,5).rows.map(row=>[row.stride,row.coat])).toEqual([[4,0],[4,1],[2,3],[2,0]]);
  expect(lattice.safeParse({...roof,sections:{near:48,far:22}}).success).toBe(false);
  expect(()=>compileLattice(shell,3)).toThrow(/outside shell/);
});

test('a five-course lantern hall seats its ribs and mirrored lights in the outward frame',()=>{
  const profile=[[1,1,1,14],[3,2.5,.5,16],[6,5,0,15],[9,7,0,11],[10,9,0,6]];
  const frame=compileLattice(lattice.parse({
    sections:{near:48,far:24},stagger:0,courses:[{from:1,stride:2}],
    ribs:{every:4,solidThrough:1,radial:.1,diagonal:.08},
    frit:{from:2,coverage:[1],period:3,advance:1,paint:'#654321'},
  }),profile.length);
  const trim:LatticeSection={spring:2,lip:[.1,.3,'gold'],panes:'gold',lift:.01,ribs:[.1,'oak','both']};
  const read=()=>readLatticeSection(trim,profile,frame,['gold','oak']);
  expect(read()).toEqual(trim);
  trim.spring=1;
  expect(read).toThrow(/join/);
  trim.spring=2;
  frame.rows[0].stride=12;
  expect(read).toThrow(/pitch/);
  const dense={...frame,sections:{near:192,far:48},rows:Array(8).fill({stride:1,coat:0,solid:true})};
  const tall=[...profile,...[11,12,13,14].map(w=>[w,w,0,5])];
  expect(()=>readLatticeSection(trim,tall,dense,['gold','oak'])).toThrow(/budget/);
  const lights:DetailMounts={bounds:[-1,0,-1,1,2,1],at:[[7,8,0,-1],[7,8,0,1]]};
  const mounts=()=>readDetailMounts(lights,[6,8,-2,9,11,2]);
  expect(mounts()).toEqual(lights);
  lights.at[0][3]=1;
  expect(mounts).toThrow(/overlapping/);
  lights.at[0][0]=6;
  expect(mounts).toThrow(/clearance/);
});
