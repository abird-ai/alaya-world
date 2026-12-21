import {z} from 'zod';
import {courses,truss} from '../packages/sdk/src/index.ts';
import {angle,color,coordinate,footprint,offsetsCm,point,size,survey,visibility,way} from './city-shapes.ts';

const count = z.int().min(1).max(32);
const bed = z.strictObject({outline:survey(3,64),sourceHeight:z.number().min(0).max(100)});
const path = z.strictObject({way,height:size.max(60),loop:survey(16)});
const anchor = point.extend({height:size});
const tube=size.max(.25);
const skyway = z.strictObject({
  path:survey(80),north:anchor,south:anchor,half:size,deck:size,detail:visibility,
  tie:size,clear:size,fascia:size.max(1),rails:z.array(z.tuple([size.max(2),tube])).min(1).max(6),
  post:z.strictObject({height:size.max(2),radius:tube}),
  stay:z.strictObject({pitch:count,drop:size.max(1),radius:tube}),
}).refine(s => s.deck>5 && s.post.height>.75 && Math.min(s.north.height,s.south.height)>s.deck+s.post.height &&
  s.rails.every(([h,r],i,a)=>(!i||h>a[i-1][0])&&h-r<=s.post.height)&&
  Math.abs(s.rails.at(-1)![0]-s.post.height)<=s.rails.at(-1)![1]&&s.stay.drop<s.fascia&&
  s.tie<s.clear && s.path.every((q,i,a) => i===0 || i===a.length-1 ||
    a[i-1].x!==a[i+1].x || a[i-1].z!==a[i+1].z),'Invalid suspended path');
const fraction = size.lt(1),spray=z.tuple([size,size,count.max(12)]);
const lattice = z.strictObject({
  range:visibility,detail:visibility,flowers:visibility,near:count,far:count,rotation:angle,spread:fraction,
  goldFoot:size,silverBefore:coordinate,gold:color,gilt:color,silver:color,green:color,
  terrace:z.strictObject({height:size.min(49),stem:size}),
  flowersAtFoot:z.strictObject({inset:fraction,leaves:spray,blooms:spray}),
  climbers:z.strictObject({count:count.max(12),waist:fraction,rise:fraction,radius:size,leaves:count.max(12)}),
  base:courses,skirt:courses,deep:courses,sleeve:courses,cap:courses,deck:courses,frame:truss,
}).refine(s => s.range>s.detail && s.detail>s.flowers && s.near>=s.far && s.far>=6 &&
  s.goldFoot>1 && s.climbers.waist<s.climbers.rise,'Invalid lattice or observation deck');

function bounds(r:z.output<typeof point>[]) {
  const xs = r.map(p => p.x),zs = r.map(p => p.z);
  return {x:(Math.max(...xs)+Math.min(...xs))/2,z:(Math.max(...zs)+Math.min(...zs))/2,
    radius:(Math.max(...xs)-Math.min(...xs))/2};
}

// The first mapped ring fixes the axis. A concentric plinth can provide
// the largest foot without owning the full stem height.
export const grove = z.strictObject({
  beds:z.array(z.array(bed).min(1).max(4)).length(15),golden:z.array(path).length(3),skyway,lattice,
}).transform(({beds,golden,skyway,lattice:l},ctx) => {
  const stems = beds.map((rows,index) => {
    const {x,z} = bounds(rows[0].outline);
    let foot = 0,observed = 0;
    for (const {outline,sourceHeight} of rows) {
      const c = bounds(outline);
      if (c.radius<1 || Math.hypot(c.x-x,c.z-z)>=1 ||
          outline.some(p => Math.abs(Math.hypot(p.x-c.x,p.z-c.z)-c.radius)>.55))
        ctx.addIssue({code:'custom',path:['beds',index],message:'Invalid concentric planting bed'});
      foot = Math.max(foot,c.radius);observed = Math.max(observed,sourceHeight);
    }
    const main = foot>10;
    const height = main ? l.terrace.height : observed<20 ? (foot>6 ? 36 : 25) : observed;
    return {x,z,foot,height,main,gold:false,tint:z<l.silverBefore ? l.silver : l.green};
  });
  const trees = [...stems,...golden.map(({loop,height}) => {
    const {x,z} = bounds(loop);
    if (loop.some(p => Math.hypot(p.x-x,p.z-z)<=l.goldFoot+1))
      ctx.addIssue({code:'custom',message:'Stem overlaps mapped path'});
    return {x,z,foot:l.goldFoot,height,main:false,gold:true,tint:l.gilt};
  })].map(t => ({...t,radius:t.main ? l.terrace.stem : Math.min(t.foot*.89,3.1+t.height*.027),spread:t.height*l.spread}));
  const rings = beds.flatMap((rows,index) => {
    const stem = rows.some(b => b.sourceHeight>.5);
    return rows.map(({outline,sourceHeight}) => ({foot:footprint(outline),cm:offsetsCm(outline),sourceHeight,
      height:!stem || sourceHeight>.5 ? trees[index].height : sourceHeight}));
  });
  const {goldFoot,silverBefore,gilt,green,silver,spread,...profile} = l;
  return {rings,trees,paths:golden.map(({way,loop}) => ({way,line:[...loop,loop[0]]})),skyway,profile};
});
