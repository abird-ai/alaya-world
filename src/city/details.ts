import {z} from 'zod';
import {displayPaint} from '../../packages/sdk/src/detail.ts';
import {angle,color,compileDetail,point,type Detail} from '../../packages/sdk/src/index.ts';
import {CourtError,slug} from '../compiler.ts';
import {pose,trace,visibility,wall,way} from './shapes.ts';
import {gatewayMounts,type StreetGateways} from './streets/gateways.ts';
import {marqueeMounts,type StreetMarquees} from './streets/marquees.ts';
import {overlookMounts,type StreetOverlooks} from './streets/overlooks.ts';
import {squareMounts,type StreetSquares} from './streets/squares.ts';
import {standMounts,type StreetStands} from './streets/stands.ts';
import {platformCost,type PlatformFixture} from './streets/railway.ts';
import {rotundaMounts,wallMounts,type StreetRotundas,type WallFinishes} from './streets/walls.ts';

// Free-standing instances are absolute, not snapped to a mutable terrain LOD.
const instance=point.extend({y:z.number().min(-50).max(500),angle,range:visibility.max(2500),
  paint:z.array(color).min(1).max(16).optional(),order:z.int().min(0).max(4095).optional()});
export const details=z.record(slug,z.strictObject({place:slug,
  model:z.unknown().transform((v,ctx):Detail=>{
    try {return compileDetail(v);}
    catch (e) {ctx.addIssue({code:'custom',message:String(e)});return z.NEVER;}
  }),instances:z.array(instance).min(1).max(64).optional()}));

const slot=z.string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/);
const paint=z.record(slot,color),n=z.number();
export const squares=z.strictObject({schema:z.literal(1),sites:z.array(z.strictObject({
  focus:point,range:n,centers:z.array(point).max(32),angle,radius:n,height:n,model:slug,paint,
  pole:z.strictObject({width:n,color}).optional(),
  grove:z.strictObject({centers:z.array(point).max(32),height:n,form:n,detail:n}).optional(),
})).max(16)});
export const gateways=z.strictObject({schema:z.literal(1),sites:z.array(pose.extend({
  focus:point,range:n,post:n,base:n,column:n,beam:n,
  roof:z.strictObject({half:n,flare:n,rise:n,eave:n,ridge:n}),
  wings:z.strictObject({post:n,offset:n,half:n,beam:n,width:n}).optional(),
  paint:z.strictObject({tile:color,ridge:color,beam:color,trim:color,stone:color,column:color}),
  plaque:z.strictObject({model:slug,paint}).optional(),
  lanterns:z.strictObject({count:n,start:n,pitch:n,pairs:n,spacing:n,lift:n,half:n,height:n,sag:n,
    wire:n,color,model:slug,paint}).optional(),
})).max(8)});
export const marquees=z.strictObject({schema:z.literal(1),sites:z.array(pose.extend({
  range:n,width:n,bottom:n,text:z.string(),post:n,paint:z.strictObject({board:color,pole:color,cap:color}),
  bunting:z.strictObject({count:n,pitch:n,half:n,pennants:n,height:n,tip:n,rope:n,width:n,
    colors:z.array(color).max(8)}).optional(),
  crest:z.strictObject({model:slug,box:z.array(n).length(6),paint}).optional(),
})).max(16)});
export const overlooks=z.strictObject({schema:z.literal(1),sites:z.array(pose.extend({
  focus:point,range:n,run:z.tuple([n,n]),viewers:z.array(n).max(8),model:slug,
  ledge:n,cap:n,joint:n,post:n,paint:z.strictObject({paving:color,stone:color,trim:color,joint:color,metal:color,viewer:color}),
})).max(8)});
export const stands=z.strictObject({schema:z.literal(1),sites:z.array(pose.extend({
  focus:point,range:n,contact:z.tuple([n,n,n]),model:slug,paint,
  pad:z.strictObject({radius:n,lo:n,hi:n,sides:n,color:slot}).optional(),
  inlay:z.strictObject({count:n,pitch:n,y:n,
    strips:z.array(z.strictObject({offset:n,half:n,color:slot})).max(16)}).optional(),
})).max(32)});

const placement=wall.extend({center:point,angle,way:way.optional(),paint});
const mount=placement.transform(({outline,...pose})=>({...trace(outline),...pose}));
const rotunda=placement.extend({
  height:n,eaves:slug,
  front:z.strictObject({radius:n,panes:n,glass:n,rim:n,mullion:n,bead:n,entry:angle,jamb:n,awning:n}),
  sign:z.strictObject({angle,width:n,half:n,text:z.string()}),
}).transform(({outline,...pose})=>({...trace(outline),...pose}));
export const rotundas=z.strictObject({schema:z.literal(1),sites:z.array(rotunda).max(8)});
export const walls=z.strictObject({schema:z.literal(1),groups:z.array(z.strictObject({
  sites:z.array(mount).min(1).max(32),
  layers:z.array(z.strictObject({id:slug,y:z.number()})).min(1).max(16),
})).min(1).max(32)});

interface MountedArt {
  details?:z.output<typeof details>;walls?:WallFinishes;rotundas?:StreetRotundas;stands?:StreetStands;overlooks?:StreetOverlooks;
  marquees?:StreetMarquees;gateways?:StreetGateways;squares?:StreetSquares;
}
export function detailBindings(art:MountedArt,places:ReadonlyMap<string,unknown>,platforms?:PlatformFixture[],
  shared?:Set<string>) {
  const library=art.details??{},unused=new Set(Object.keys(library));
  if (unused.size>32) throw new CourtError('Too many details');
  function resolve(id:string){
    const entry=Object.hasOwn(library,id) && library[id];
    if (!entry || !places.has(entry.place)) throw new CourtError('Invalid model mount: '+id);
    // A role can have many instances. A second binding can give the same
    // drawing a different role, so an editor must not promise a local effect.
    if (!unused.delete(id)) shared?.add(id);
    return entry.model;
  }
  function mount(id:string,max:number,paint:Record<string,unknown>) {
    const model=resolve(id);
    if (model.budget>max || model.slots.some(k=>!Object.hasOwn(paint,k)||typeof paint[k]!=='number'))
      throw new CourtError('Invalid model mount: '+id);
    return model;
  }
  if(art.walls)wallMounts(art.walls,resolve);
  if(art.rotundas)rotundaMounts(art.rotundas,resolve);
  if(art.stands)standMounts(art.stands,resolve);
  if(art.overlooks)overlookMounts(art.overlooks,resolve);
  if(art.marquees)marqueeMounts(art.marquees,resolve);
  if(art.gateways)gatewayMounts(art.gateways,resolve);
  if(art.squares)squareMounts(art.squares,resolve);
  let budget=platforms?platformCost(platforms,id=>{
    const model=resolve(id);
    if(library[id]!.instances)throw new CourtError('Duplicate platform placement: '+id);
    return model;
  }):0;
  for (const [id,{instances}] of Object.entries(library)) if (instances) {
    const model=library[id]!.model;
    for (const pose of instances) mount(id,256,displayPaint(model,pose));
    budget+=instances.length*model.budget;
    if (budget>4096) throw new CourtError('Display budget exceeded');
  }
  return {mount,check(){if (unused.size) throw new CourtError('Unused model: '+[...unused][0]);}};
}
