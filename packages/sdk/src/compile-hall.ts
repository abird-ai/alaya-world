import {lattice,compileLattice} from './lattice.ts';
import {readHall,type Hall} from './hall.ts';

// Source uses the existing pane schedule. Only the resolved rows travel.
export function compileHall(input:unknown,slots:string[]){
  const h=input as Hall;
  if(!Array.isArray(h?.roof))throw Error('Missing hall profile');
  return readHall({...h,shell:compileLattice(lattice.parse(h.shell),h.roof.length)},slots);
}
