import {z} from 'zod';
import {elevation,frontage,type Elevation,type Structure} from '../../../../packages/sdk/src/index.ts';
import {CourtError} from '../../../compiler.ts';
import {planarLength,footprint,offsetsCm,point} from '../../shapes.ts';
import {checkPaint,compact,members} from '../../structures.ts';
import type {barrelProfile,sweep,folds} from './roof.ts';

type P = z.output<typeof point>;
type Layer = {lod?:'near'|'far'} & (
  | {kind:'model';model:Structure}
  | {kind:'mount';id:string;points:P[]}
  | {kind:'sign';text:string;a:P;b:P;lo:number;hi:number}
  | {kind:'stop';point:P;yaw:number}
  | Elevation | ReturnType<typeof sweep> | ReturnType<typeof folds>
  | {kind:'barrel';pairs:number[][];profile:ReturnType<typeof barrelProfile>});
export const drawing = (model:Structure,lod?:'near'|'far'):Layer => ({kind:'model',model,lod});
export function walls(outline:P[],bays:number[],...courses:Elevation['courses']) {
  const result = elevation.safeParse({outline,bays,courses});
  if (!result.success) throw new CourtError('Elevation: '+result.error.issues[0].message);
  return result.data;
}

// Measure the recipe before any edge divisions, index lookups or expansion.
// Only the ordered layers and the complete survey reach the consumer.
export function fronts(paint:Record<string,Record<string,unknown>>) {
  function front(outline:P[],palette:string,skin:z.input<typeof frontage>['skin'],options:{height?:number;sourceHeight?:number}={}) {
    const result = frontage.safeParse({outline,skin});
    if (!result.success) throw new CourtError(skin.kind+': '+result.error.issues[0].message);
    return {skin:result.data.skin,foot:footprint(outline),cm:offsetsCm(outline),palette,...options};
  }
  function compose({skin,...f}:ReturnType<typeof front>,layers:Layer[],focus?:P&{range:number}) {
    if (!paint[f.palette] || layers.length>24 || !layers.length && skin.kind!=='covered' ||
        !focus && layers.some(l=>l.lod)) throw new CourtError('Invalid frontage layers');
    return {...f,schema:2 as const,focus,layers:layers.map(l=>{
      if (l.kind!=='model') return l;
      checkPaint(l.model,paint[f.palette]);
      return {...l,model:compact(l.model)};
    })};
  }
  const cover = (f:ReturnType<typeof front>,model:Structure) => compose(f,[drawing(model)]);
  return {front,cover,compose};
}
export type Fronts = ReturnType<typeof fronts>;

// Use the directed edge (or the chord across a door) as the local X axis.
export function frontageFrame(a:P,b:P,origin=a) {
  const length = planarLength(b.x-a.x,b.z-a.z),x = (b.x-a.x)/length,z = (b.z-a.z)/length;
  const offset = (q:P,d:number) => ({x:q.x-z*d,z:q.z+x*d});
  const point = (u:number,v=0) => offset({x:origin.x+x*u,z:origin.z+z*u},v);
  function ledge(m:ReturnType<typeof members>,a:P,b:P,y:number,reach:number,depth:number,color:string) {
    const l = offset(a,reach),r = offset(b,reach);
    m.panel(a,b,r,l,y,color);m.rim(l,r,y,depth,color);m.panel(a,b,r,l,y-depth,color);
    m.rim(a,l,y,depth,color);m.rim(r,b,y,depth,color);
  }
  return {length,point,ledge,axis:{x,z}};
}
