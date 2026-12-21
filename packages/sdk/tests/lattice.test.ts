import {expect,test} from 'bun:test';
import {compileLattice,lattice} from '../src/index.ts';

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
