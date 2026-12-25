import {z} from 'zod';
import {slug} from '../../compiler.ts';
import {color,label,point,size} from '../shapes.ts';

// One ground-floor infill. Local +X along the front, -Z into the lot.
// Cosmetic instances cannot grant access or change a clearance box.
const offset=z.number().min(-48).max(48),span=size.max(48),turn=z.number().min(-360).max(360);
const mount=z.tuple([offset,offset,offset,turn]);
const finish=z.enum(['box','stone','oak','steel','glass','glow','soft','tube','pot','orb','bulb','shade']);
const part=z.tuple([finish,color,offset,offset,offset,span,span,span]).rest(turn).refine(p=>p.length<=11);
const contact=z.tuple([offset,offset,offset,offset,span]).refine(([l,b,r,f])=>l<r&&b<f);

export const shopfront=z.strictObject({
  schema:z.literal(1),id:slug,name:label,ring:z.tuple([point,point,point,point]),height:span,
  ceiling:size.min(2.5).max(6),entry:z.tuple([offset,offset,size.min(1.4).max(3),size.min(2.15).max(4)]),
  solids:z.array(contact).min(3).max(100),
  groups:z.array(z.strictObject({
    at:z.array(mount).min(1).max(256),pieces:z.array(part).min(1).max(256),
  })).min(1).max(96),
  signs:z.array(z.tuple([label,color,offset,offset,offset,span,span,turn])).max(32),
  lights:z.array(z.tuple([offset,offset,offset])).max(16),
}).refine(({groups})=>groups.reduce((n,g)=>n+g.at.length*g.pieces.length,0)<=4096,'Too many shop parts')
  .refine(({ceiling,height,entry:[,,,h]})=>h<=ceiling&&ceiling<height,'Invalid shop clearance');
