import {z} from 'zod';
import {readDetail, type Detail} from './detail.ts';

const repeat=z.strictObject({count:z.int().min(2).max(64),step:z.tuple([z.number(),z.number(),z.number()]),
  members:z.array(z.unknown()).min(1).max(32)});
const source=z.strictObject({schema:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4)]).default(1),
  bounds:z.unknown(),budget:z.unknown(),slots:z.array(z.string()).default([]),
  parts:z.array(z.unknown()).min(1).max(256)});

// Expand a single level of rows. No interpreter or author-controlled loops
// survive in the package. Preserve author order (also the draw order).
export function compileDetail(input:unknown):Detail {
  const {parts,...mount}=source.parse(input);
  const out:unknown[]=[];
  for (const part of parts) {
    if (!part || typeof part!=='object' || !('members' in part)) out.push(part);
    else {
      const {count,step,members}=repeat.parse(part);
      if (out.length+count*members.length>256 || !step.some(Boolean)) throw Error('Invalid detail row');
      for (let i=0;i<count;i++) for (const member of members) {
        if (!member || typeof member!=='object' || !('a' in member) || !('b' in member) && !('kind' in member && member.kind==='disc'))
          throw Error('Rows require point-based members');
        const copy:Record<string,unknown>={...member};
        for (const key of ['a','b','c','d']) {
          const p=copy[key];
          if (Array.isArray(p) && p.length===3 && p.every(Number.isFinite)) copy[key]=p.map((n,j)=>n+i*step[j]);
        }
        out.push(copy);
      }
    }
    if (out.length>256) throw Error('Invalid detail count');
  }
  return readDetail({...mount,parts:out});
}
