import {z} from 'zod';
import {indexStructure, structure, type Structure} from '../../packages/sdk/src/index.ts';
import {CourtError} from '../compiler.ts';
import {group, way} from './shapes.ts';

type P = Structure['center'];
type Part = Structure['parts'][number];
type Loft = Extract<Part,{kind:'loft'}>;
type Paint = Loft['color'];
type Finish = Loft['finish'];
export const binding = z.strictObject({way: way.optional(), palette: group.optional(), model: structure})
  .refine(b => b.model.foot !== undefined, 'Expected a mapped outline');
export type Binding = z.output<typeof binding>;

export function checkBindings(models: Binding[],reserved: number[],paint?: Record<string,Record<string,unknown>>) {
  const ways = [...reserved], feet = new Set<string>(), ids = new Set<string>();
  if (models.length > 32) throw new CourtError('Too many structures');
  for (const {way,palette,model} of models) {
    const {id,foot} = model;
    if (way) ways.push(way);
    const key = [foot!.x,foot!.z,foot!.count].join(':');
    if (ids.has(id) || feet.has(key)) throw new CourtError('Duplicate structure: '+id);
    ids.add(id); feet.add(key);
    const colors = palette && paint?.[palette];
    if (palette && !colors) throw new CourtError('Missing structure palette: '+id);
    checkPaint(model,colors || undefined);
  }
  if (new Set(ways).size !== ways.length) throw new CourtError('Duplicate facade or structure way');
}

// Only after checking the complete model and its paint bindings.
export function compact(model:Structure) {
  const indexed = indexStructure(model);
  return indexed.schema===3 && JSON.stringify(indexed).length<JSON.stringify(model).length ? indexed : model;
}

export function checkPaint({id,parts,floors}:Structure,colors?:Record<string,unknown>) {
  function check(slot?: Paint) {
    if (typeof slot === 'string' && (!colors || typeof colors[slot] !== 'number'))
      throw new CourtError('Unknown paint: '+id+'.'+slot);
  }
  for (const p of [...parts,...(floors?.flat() ?? [])]) {
    if (p.kind === 'stack') continue;
    if (p.kind === 'truss') { for (const rod of p.rods) check(rod.color); continue; }
    check(p.color);
    if ('tint' in p) check(p.tint);
    if (p.kind === 'strip' || p.kind === 'ripple') { check(p.trim.color); check(p.light.color); }
    if (p.kind === 'flutes') { check(p.edge); check(p.light); check(p.trim); }
    if (p.kind === 'loft') { check(p.lid); check(p.ribs?.color); }
    if (p.kind === 'dome') check(p.ribs);
    if (p.kind === 'fold') { check(p.trim); check(p.rib); check(p.brace.color); check(p.brace.accent); }
    if (p.kind === 'courses') for (const l of p.layers) check(l.color);
    if (p.kind === 'eaves') for (const t of p.trim) check(t.color);
  }
}

export const at = ({x,z}: P,y: number) => ({x,z,y});
export const along = (a: P,b: P,t: number) => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
export const circle = (center: P,radius: number,sides = 24) => ({center,radius,sides});
export function radial(center: P,sides: number) {
  return (radius: number,i: number) => {
    const a = i*2*Math.PI/sides;
    return {x:center.x+radius*Math.cos(a),z:center.z+radius*Math.sin(a)};
  };
}
export function plan(center: P,angle: number) {
  const c = Math.cos(angle),s = Math.sin(angle);
  return (x: number,z: number) => ({x:center.x+c*x-s*z,z:center.z+s*x+c*z});
}
export const square = (q: ReturnType<typeof plan>,r: number) => [q(-r,-r),q(r,-r),q(r,r),q(-r,r)];

// Source-only conveniences. No source function, loop or expression survives.
export function members() {
  const parts: Part[] = [];
  const add = (part: Part) => { parts.push(part); };
  return {
    parts,add,
    model(id:string,center:P,foot?:Structure['foot'],floors?:Structure['floors']) {
      const result = structure.safeParse({id,center,foot,parts,floors});
      if (result.success) return result.data;
      const issue = result.error.issues[0];
      throw new CourtError(id+': '+issue.path.join('.')+': '+issue.message);
    },
    slab(base:Loft['base'],y:number,color:Paint,glow?:boolean) {
      add({kind:'slab',base,y,color,glow});
    },
    edge(base:Loft['base'],y:number,depth:number,color:Paint) {
      add({kind:'edge',base,y,depth,color});
    },
    face(a:P,b:P,lo:number,hi:number,color:Paint,finish:NonNullable<Finish>,bays:number,rows?:number) {
      add({kind:'face',a,b,lo,hi,color,finish,bays,rows});
    },
    rim(a:P,b:P,y:number,depth:number,color:Paint) {
      add({kind:'rim',a:at(a,y),b:at(b,y),depth,color});
    },
    panel(a:P,b:P,c:P,d:P,y:number,color:Paint,glow?:boolean,end=y) {
      add({kind:'panel',a:at(a,y),b:at(b,y),c:at(c,end),d:at(d,end),color,tint:color,glow});
    },
    solid(base: Loft['base'],lo: number,hi: number,color: Paint,finish?: Finish,rows?: number,spacing?: number) {
      add({kind:'loft',base,lo,hi,color,finish,rows,spacing,lid:color});
    },
    band(base: Loft['base'],top: Loft['base'],lo: number,hi: number,color: Paint,finish?: Finish,rows?: number) {
      add({kind:'loft',base,top,lo,hi,color,finish,rows});
    },
    rod(a: P,from: number,b: P,to: number,radius: number,color: Paint) {
      add({kind:'rod',a:at(a,from),b:at(b,to),radius,color});
    },
    box(center: P,width: number,depth: number,lo: number,hi: number,color: Paint,angle: number,finish?: Finish,rows?: number) {
      add({kind:'box',center,width,depth,lo,hi,color,angle,finish,rows});
    },
    dome(center: P,radius: number,lo: number,hi: number,color: Paint,ribs: Paint) {
      add({kind:'dome',center,radius,lo,hi,color,ribs});
    },
  };
}

export function assembly(id: string, {center,foot,way}: {center:P;foot:Structure['foot'];way?:number}, palette?: string) {
  const kit = members();
  function finish(): Binding {
    const result = binding.safeParse({way,palette,model:{id,center,foot,parts:kit.parts}});
    if (result.success) return result.data;
    const issue = result.error.issues[0];
    throw new CourtError(id+': '+issue.path.join('.')+': '+issue.message);
  }
  return {...kit,finish};
}
