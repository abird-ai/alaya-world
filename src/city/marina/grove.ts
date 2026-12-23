import {z} from 'zod';
import {courses,truss} from '../../../packages/sdk/src/index.ts';
import {angle,color,coordinate,footprint,offsetsCm,point,size,surrounds,survey,visibility,way} from '../shapes.ts';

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
  gold:color,
  flowersAtFoot:z.strictObject({inset:fraction,leaves:spray,blooms:spray}),
  climbers:z.strictObject({count:count.max(12),waist:fraction,rise:fraction,radius:size,leaves:count.max(12)}),
  base:courses,skirt:courses,deep:courses,sleeve:courses,cap:courses,deck:courses,frame:truss,
}).refine(s => s.range>s.detail && s.detail>s.flowers && s.near>=s.far && s.far>=6 &&
  s.climbers.waist<s.climbers.rise,'Invalid lattice');

function bounds(r:z.output<typeof point>[]) {
  const xs = r.map(p => p.x),zs = r.map(p => p.z);
  return {x:(Math.max(...xs)+Math.min(...xs))/2,z:(Math.max(...zs)+Math.min(...zs))/2,
    radius:(Math.max(...xs)-Math.min(...xs))/2};
}

const stem = {
  height:size.min(5).max(60),radius:z.union([size,z.strictObject({foot:fraction})]),tint:color,
};
const planted = z.strictObject({
  ...stem,deck:z.boolean().optional(),rings:z.array(bed.extend({plinth:size.max(3).optional()})).min(1).max(4),
}).refine(b => b.rings.filter(r => r.plinth===undefined).length===1 && (!b.deck || b.height>=49),
  'Expected one bearing ring and clearance for any observation deck');
const authored = z.strictObject({
  schema:z.literal(1),beds:z.array(planted).length(15),golden:z.array(path.extend({...stem,foot:size.gt(1)})).length(3),
  skyway,lattice,
});

// Retire the survey heuristics when unversioned grove sources leave support.
const legacy = z.strictObject({
  beds:z.array(z.array(bed).min(1).max(4)).length(15),golden:z.array(path).length(3),skyway,
  lattice:lattice.safeExtend({
    goldFoot:size.gt(1),silverBefore:coordinate,gilt:color,silver:color,green:color,
    terrace:z.strictObject({height:size.min(49),stem:size}),
  }),
}).transform(({beds,golden,skyway,lattice:l}) => {
  const {goldFoot,silverBefore,gilt,green,silver,terrace,...rest}=l;
  const radius=(foot:number,h:number) => Math.min(foot*.89,3.1+h*.027);
  // Preserve the original serialized order, including the redundant deck dimensions.
  const {range,detail,flowers,near,far,rotation,spread,gold,...body}=rest;
  const lattice={range,detail,flowers,near,far,rotation,spread,gold,terrace,...body};
  return {schema:0 as const,skyway,lattice,beds:beds.map(rows => {
    const foot=Math.max(...rows.map(r => bounds(r.outline).radius)),deck=foot>10;
    const observed=Math.max(...rows.map(r => r.sourceHeight));
    const height=deck ? terrace.height : observed<20 ? (foot>6 ? 36 : 25) : observed;
    const rings=rows.map(r => ({...r,plinth:observed>.5 && r.sourceHeight<=.5 ? r.sourceHeight : undefined}));
    return {rings,height,deck,radius:deck ? terrace.stem : radius(foot,height),
      tint:bounds(rows[0].outline).z<silverBefore ? silver : green};
  }),golden:golden.map(p => ({...p,foot:goldFoot,tint:gilt,radius:radius(goldFoot,p.height)}))};
});

type P = z.output<typeof point>;
// The first survey fixes the axis. A wider plinth need not carry the tower.
export const grove = z.union([authored,legacy]).transform(({schema,beds,golden,skyway,lattice},ctx) => {
  const {spread,...profile}=lattice;
  function tree({x,z}:P,foot:number,s:Omit<z.output<typeof planted>,'rings'>,gold:boolean) {
    const {height,tint}=s,main=!!s.deck;
    const radius=typeof s.radius==='number' ? s.radius : foot*s.radius.foot;
    if(schema && radius>=foot)ctx.addIssue({code:'custom',message:'Stem exceeds planting bed'});
    return {x,z,foot,height,main,gold,tint,radius,spread:height*spread};
  }
  const stems=beds.map((b,index) => {
    const axis=bounds(b.rings[0].outline);
    let foot=0;
    for(const {outline} of b.rings){
      const c=bounds(outline);
      if(c.radius<1 || Math.hypot(c.x-axis.x,c.z-axis.z)>=1 ||
        outline.some(p => Math.abs(Math.hypot(p.x-c.x,p.z-c.z)-c.radius)>.55))
        ctx.addIssue({code:'custom',path:['beds',index],message:'Invalid concentric planting bed'});
      foot=Math.max(foot,c.radius);
    }
    return tree(axis,foot,b,false);
  });
  if(schema){
    const {north,south,tie,path}=skyway;
    const supports=[south,north].map((a,i) => {
      const end=i ? path.at(-1)! : path[0];
      return stems.find(t => Math.hypot(t.x-a.x,t.z-a.z)<.25 && a.height<=t.height &&
        t.radius<tie && tie<t.foot && Math.hypot(t.x-end.x,t.z-end.z)<=t.spread);
    });
    if(!supports[0] || !supports[1] || supports[0]===supports[1])
      ctx.addIssue({code:'custom',path:['skyway'],message:'Expected two distinct Skyway supports'});
  }
  const trees=[...stems,...golden.map((p,i) => {
    const {loop,foot}=p,axis=bounds(loop);
    if(schema ? !surrounds(loop,axis,foot+1) : loop.some(q => Math.hypot(q.x-axis.x,q.z-axis.z)<=foot+1))
      ctx.addIssue({code:'custom',path:['golden',i],message:'Stem overlaps mapped path'});
    return tree(axis,foot,p,true);
  })];
  const rings=beds.flatMap(b => b.rings.map(({outline,sourceHeight,plinth}) =>
    ({foot:footprint(outline),cm:offsetsCm(outline),sourceHeight,height:plinth??b.height})));
  return {rings,trees,paths:golden.map(({way,loop}) => ({way,line:[...loop,loop[0]]})),skyway,profile};
});
