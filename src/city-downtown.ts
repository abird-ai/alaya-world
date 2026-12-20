import {z} from 'zod';
import {bounds,index,label,point,size,survey,trace,validSegment,visibility,wall,way} from './city-shapes.ts';

const portal=z.strictObject({half:size.min(1).max(6),depth:size.max(8),canopy:size.max(6),plaza:size.max(24)})
  .refine(p=>p.plaza>p.canopy && p.plaza>=4,'Invalid station canopy');
const exit=wall.extend({
  name:label,letter:z.string().regex(/^[A-Z0-9]{1,3}$/),side:index,portal:z.enum(['left','right','standard','narrow']),
  node:point.optional(),height:size.min(4),
});
const customs=wall.extend({first:index,last:index})
  .refine(c=>c.first+1<c.last && c.last<c.outline.length,'Invalid arcade cut');
const market=wall.extend({
  way,center:point,ridge:size.min(8.5).max(9.35),finial:size.min(23),spokes:z.array(index).length(8),
}).refine(({outline,spokes,center})=>spokes.every((j,i)=>outline[j] && validSegment(outline[j],center) &&
  (!i || j>spokes[i-1])),'Invalid market spokes');
const temple=wall.extend({
  way,depth:size,tiers:z.int().min(1).max(8),step:size.min(5),inset:z.strictObject({x:size,z:size}),lift:size,height:size,
}).refine(({outline:[a,b],tiers,inset,depth})=>a && b && validSegment(a,b) &&
  Math.hypot(a.x-b.x,a.z-b.z)>2*((tiers-1)*inset.x+7) && depth>2*((tiers-1)*inset.z+1.4),'Invalid temple edge');
const ion=wall.extend({way,center:point,height:size,upper:z.strictObject({height:size,outline:survey(3,256)})});

// The exit's projected centre must leave both jambs on the selected
// exterior edge. No recess or implied underground route at a station.
export const downtown=z.strictObject({
  market,temple,ion,customs,chinatown:bounds.safeExtend({below:size}),
  detail:visibility,portals:z.strictObject({wide:portal,standard:portal,narrow:portal}),stations:z.array(exit).min(1).max(128),
}).refine(({market,temple,ion})=>new Set([market.way,temple.way,ion.way]).size===3,'Duplicate downtown way')
  .refine(({stations,portals})=>stations.every(({node,outline,side,portal})=>{
    const a=outline[side],b=outline[(side+1)%outline.length];
    if (!a || !b || !validSegment(a,b)) return false;
    const x=b.x-a.x,z=b.z-a.z,w=Math.hypot(x,z);
    const center=node ? (node.x-a.x)*x/w+(node.z-a.z)*z/w : w/2;
    const {half}=portals[portal==='left'||portal==='right'?'wide':portal];
    return center>=half && center<=w-half;
  }),'Invalid station frontage')
  .transform(({market,temple,ion,customs,stations,...rest})=>{
    const {outline:r,spokes,...roof}=market,{outline:t,...hall}=temple,{outline:p,upper,...podium}=ion;
    const {outline:c,...arcade}=customs;
    return {schema:1 as const,...rest,market:{...roof,...trace(r),spokes:spokes.map(index=>({index,...r[index]}))},
      temple:{...hall,...trace(t),second:t[1]},ion:{...podium,...trace(p),upper:{...trace(upper.outline),height:upper.height}},
      customs:{...arcade,...trace(c)},stations:stations.map(({outline,...station})=>({...station,...trace(outline)}))};
  });
