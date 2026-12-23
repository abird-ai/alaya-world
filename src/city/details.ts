import {z} from 'zod';
import {angle,compileDetail,point,type Detail} from '../../packages/sdk/src/index.ts';
import {CourtError,slug} from '../compiler.ts';
import {visibility} from './shapes.ts';

// Free-standing instances are absolute, not snapped to a mutable terrain LOD.
const instance=point.extend({y:z.number().min(-50).max(500),angle,range:visibility.max(2500)});
export const details=z.record(slug,z.strictObject({place:slug,
  model:z.unknown().transform((v,ctx):Detail=>{
    try {return compileDetail(v);}
    catch (e) {ctx.addIssue({code:'custom',message:String(e)});return z.NEVER;}
  }),instances:z.array(instance).min(1).max(64).optional()}));

export function detailBindings(library:z.output<typeof details>={},places:ReadonlyMap<string,unknown>) {
  const unused=new Set(Object.keys(library));
  if (unused.size>32) throw new CourtError('Too many details');
  function mount(id:string,max:number,paint:Record<string,unknown>={}) {
    const entry=Object.hasOwn(library,id) && library[id];
    if (!entry || !places.has(entry.place) || entry.model.budget>max ||
        entry.model.slots.some(k=>!Object.hasOwn(paint,k)||typeof paint[k]!=='number'))
      throw new CourtError('Invalid model mount: '+id);
    unused.delete(id);
    return entry.model;
  }
  let budget=0;
  for (const [id,{instances}] of Object.entries(library)) if (instances) {
    budget+=instances.length*mount(id,256).budget;
    if (budget>4096) throw new CourtError('Display budget exceeded');
  }
  return {mount,check(){if (unused.size) throw new CourtError('Unused model: '+[...unused][0]);}};
}
