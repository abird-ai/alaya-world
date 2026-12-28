import {z} from 'zod';
import {planarLength,angle,bounds,coordinate,point,size} from './shapes.ts';

// A planar grid with a single half-turn stair. Paving cuts, terrain
// triangles and the continuous walking surface share one level cell.
export const hillGrid = z.strictObject({
  west:coordinate,north:coordinate,pitch:z.int().min(16).max(100),
  terraces:z.array(z.array(z.number().min(0).max(150)).min(3).max(64)).min(3).max(64),
  paving:bounds,
  well:point.extend({inner:size.min(1),outer:size,walk:size,landing:angle.min(.6).max(2),
    treads:z.int().min(8).max(96),sides:z.int().min(32).max(128).multipleOf(2),tree:point,exit:point}),
});

export function terracedHill<T extends z.output<typeof hillGrid>>(grid:T,ctx:z.RefinementCtx) {
  const {west,north,pitch,terraces,paving,well}=grid;
  const rows = terraces.length, cols = terraces[0]!.length;
  const width = (cols-1)*pitch, depth = (rows-1)*pitch;
  // Pavement cuts use the street grid. The surrounding streets are flat.
  if (west%pitch || north%pitch || Math.hypot(width,depth) > 1000 ||
    paving.west > west || paving.north > north || paving.east < west+width || paving.south < north+depth ||
    terraces.some((row,j) => row.length !== cols || row[0] || row[cols-1] || (!j || j===rows-1) && row.some(Boolean))) {
    ctx.addIssue({code:'custom',message:'Invalid hill grid or edge'});
    return z.NEVER;
  }
  // The terrain mesh cuts one opening, in a single level cell.
  const dx=well.x-west, dz=well.z-north, i=Math.floor(dx/pitch), j=Math.floor(dz/pitch);
  const top = terraces[j]?.[i];
  if (!top || Math.min(dx%pitch,dz%pitch,pitch-dx%pitch,pitch-dz%pitch) <= well.outer ||
    well.walk-well.inner < .5 || well.outer-well.walk < .5 ||
    terraces[j]?.[i+1] !== top || terraces[j+1]?.[i] !== top || terraces[j+1]?.[i+1] !== top ||
    top/well.treads > .25 || Math.PI*well.walk/well.treads < .16) {
    ctx.addIssue({code:'custom',message:'Invalid well or landing'});
    return z.NEVER;
  }
  return {...grid,schema:1 as const,center:{x:west+width/2,z:north+depth/2},
    well:{...well,rise:top,column:i,row:j}};
}

export const hill = hillGrid.transform(terracedHill);
export type Hill = z.output<typeof hill>;
export function compileHill(source:unknown):Hill {
  return hill.parse(source);
}

export const embankment = z.strictObject({
  start: point, end: point, rise: size.max(20), ramp: size, leadIn: size, leadOut: size,
  half: size.min(3), bank: size, wet: size, lip: size.min(2.6),
  spillway: size, benches: z.array(size).max(32), clearance: size,
}).refine(d => {
  const length = planarLength(d.end.x-d.start.x,d.end.z-d.start.z);
  return d.leadIn+d.leadOut+2*d.ramp < length && length <= 500 &&
    d.lip < d.wet && d.half < d.bank && d.bank < d.clearance &&
    d.spillway > 8 && d.spillway < length-8 &&
    d.benches.every((s,i) => s > 8 && s < length-14 && (!i || s > d.benches[i-1]!+2));
}, 'Invalid dam profile or fixtures').transform(d => {
  const length=planarLength(d.end.x-d.start.x,d.end.z-d.start.z), last=length-d.leadOut;
  return {schema:1 as const,...d,length,cuts:[0,d.leadIn,d.leadIn+d.ramp,last-d.ramp,last,length]};
});
export type Embankment = z.output<typeof embankment>;
export function compileEmbankment(source:unknown):Embankment {
  return embankment.parse(source);
}
