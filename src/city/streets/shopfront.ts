import {z} from 'zod';
import {joinedFront,type Company} from './arcade.ts';
import {slug} from '../../compiler.ts';
import {color,label,point,size} from '../shapes.ts';

// One ground-floor infill. Local +X along the front, -Z into the lot.
// Cosmetic instances cannot grant access or change a clearance box.
const offset=z.number().min(-48).max(48),span=size.max(48),turn=z.number().min(-360).max(360);
const mount=z.tuple([offset,offset,offset,turn]);
const finish=z.enum(['box','stone','oak','steel','glass','glow','soft','tube','pot','orb','bulb','shade','brick','tile','cane','brass','cement','terrazzo']);
const part=z.tuple([finish,color,offset,offset,offset,span,span,span]).rest(turn).refine(p=>p.length<=11);
const contact=z.tuple([offset,offset,offset,offset,span]).refine(([l,b,r,f])=>l<r&&b<f);

const ring=z.tuple([point,point,point,point]);
const group=z.strictObject({at:z.array(mount).min(1).max(256),pieces:z.array(part).min(1).max(256)});
const base=z.strictObject({
  id:slug,name:label,ring,
  height:z.union([z.literal(0),span]),rise:span.optional(),
  ceiling:size.min(2.5).max(6),entry:z.tuple([offset,offset,size.min(1.4).max(3),size.min(2.15).max(4)]),
  solids:z.array(contact).min(3).max(100),
  groups:z.array(group).min(1).max(96),
  signs:z.array(z.tuple([label,color,offset,offset,offset,span,span,turn])).max(32),
  lights:z.array(z.tuple([offset,offset,offset])).max(16),
});
const single=base.extend({schema:z.union([z.literal(1),z.literal(2)])})
  .refine(({groups})=>groups.reduce((n,g)=>n+g.at.length*g.pieces.length,0)<=4096,'Too many shop parts')
  .refine(({schema,groups})=>groups.every(g=>g.pieces.every(([f])=>f!=='cement'&&f!=='terrazzo'&&
    (schema===2||f!=='tile'&&f!=='brick'&&f!=='cane'&&f!=='brass'))),'Unsupported shop finish');
const joined=base.extend({
  schema:z.literal(3),parcels:z.array(ring).min(2).max(4),
  opposite:z.tuple([offset,offset,size,size]).optional(),company:z.custom<Company>().optional(),
  groups:z.array(group.extend({at:z.array(mount).min(1).max(512),pieces:z.array(part).min(1).max(512)})).min(1).max(192),
  fittings:z.array(part).min(1).max(1024),
}).refine(joinedFront,'Invalid joined shop').transform(({fittings,groups,...shop})=>({
  ...shop,groups:[{at:[[0,0,0,0] as [number,number,number,number]],pieces:fittings},...groups],
})).refine(({groups})=>groups.reduce((n,g)=>n+g.at.length*g.pieces.length,0)<=6144,'Too many shop parts');

export const shopfront=z.union([single,joined])
  .refine(({schema,ceiling,height,rise,entry:[,,,h]})=>h<=ceiling&&
    (height===0?schema===2&&rise!==undefined&&ceiling<rise:rise===undefined&&ceiling<height),'Invalid shop clearance');

export const shopfronts=z.record(slug,shopfront).refine(record=>{
  const rows=Object.entries(record);
  return rows.length>0&&rows.length<=32&&rows.every(([key,item])=>item.id===key);
},'Invalid shopfront inventory');
