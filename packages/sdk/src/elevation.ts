import {z} from 'zod';
import {paint,point,size} from './shapes.ts';

const y = z.number().min(-50).max(500), count = z.int().min(1).max(128);
const range = z.number().positive().max(5000);
const shop = z.enum(['cafe','entry','boutique','galleryShop','books','salon','shop']);
const ledge = z.strictObject({y,reach:size,depth:size,color:paint});
const course = z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('face'),lo:y,hi:y,color:paint,rows:count,spacing:size.min(1).optional(),
    finish:z.enum(['classic','harbour','glass','crystal','foliage'])}),
  z.strictObject({kind:z.literal('shops'),lo:y,hi:y,color:paint,spacing:size.min(1),finishes:z.array(shop).min(1).max(16)}),
  z.strictObject({kind:z.literal('ledges'),items:z.array(ledge).min(1).max(16),long:size.optional()}),
  z.strictObject({kind:z.literal('bands'),levels:z.array(y).min(1).max(128),depth:size,offset:size,color:paint}),
  z.strictObject({kind:z.literal('fins'),lo:y,hi:y,reach:size,color:paint,pitch:size.min(1).optional(),
    width:size.optional(),detail:range.optional(),minimum:size.optional()}),
  z.strictObject({kind:z.literal('screen'),lo:y,hi:y,tops:z.array(y).min(3).max(64),color:paint,frame:paint,back:paint,
    trim:size,pitch:size,post:size,every:count,fin:size,lip:size}),
  z.strictObject({kind:z.literal('columns'),edges:z.array(z.boolean()).min(3).max(64),color:paint,trim:paint,
    lo:y,hi:y,along:size.lt(1),out:size,base:size,neck:size,near:count.min(3),far:count.min(3),
    plinth:z.strictObject({left:size,right:size,back:size,front:size,levels:z.array(y).min(1).max(4),depth:size}),
    rings:z.array(z.tuple([size,y,size])).max(8),teeth:z.strictObject({count,width:size.lt(1),out:size,y,depth:size})}),
  z.strictObject({kind:z.literal('awning'),detail:range,minimum:size,soffit:size,projection:size,apron:size,
    clearance:z.tuple([size,size,size]),paving:paint,level:y,trim:paint,depth:size,color:paint,
    rods:z.strictObject({from:size,inset:size,y,drop:size,radius:size,divisions:count.max(8),color:paint}),
    strip:z.strictObject({from:size,to:size,drop:size,color:paint}),
    seam:z.strictObject({out:size,width:size,y,depth:size})}),
]).refine(c=>{
  if ('lo' in c && c.lo>=c.hi) return false;
  if (c.kind==='columns') return c.near>=c.far;
  if (c.kind==='screen') return c.tops.every(t=>t>c.hi+c.trim && t-c.hi<=128*c.pitch);
  if (c.kind==='awning') {
    const {clearance:[lo,hi,reach],projection,soffit,rods:r,strip:s}=c;
    return r.from+r.inset<projection && s.to<s.from && s.from<projection && c.apron>=projection &&
      lo<=soffit-Math.max(c.depth,s.drop,r.drop+r.radius) && hi>=soffit && reach>=projection;
  }
  return true;
},'Invalid wall course or clearance');

// Draw in edge order. Charge the near case, including secondary members,
// before dropping the outline (the binding already owns the directed survey).
export const elevation = z.strictObject({outline:z.array(point).min(3).max(64),bays:z.array(count).min(3).max(64),
  courses:z.array(course).min(1).max(16)}).transform(({outline:r,bays,courses},ctx)=>{
  const fail=(message:string)=>{ctx.addIssue({code:'custom',message});return z.NEVER;};
  if (bays.length!==r.length || courses.some(c=>c.kind==='columns' && c.edges.length!==r.length ||
      c.kind==='screen' && c.tops.length!==r.length)) return fail('Mismatched wall divisions');
  let cost=0;
  for (const [i,a] of r.entries()) {
    const b=r[(i+1)%r.length],w=Math.hypot(a.x-b.x,a.z-b.z),n=bays[i];
    if (w<.01 || w>2048) return fail('Invalid wall edge');
    for (const c of courses) switch (c.kind) {
      case 'face':cost++;break;
      case 'shops':cost+=n;break;
      case 'ledges':cost+=5*c.items.length;break;
      case 'bands':cost+=c.levels.length;break;
      case 'fins':cost+=c.pitch ? Math.ceil(w/c.pitch) : n;break;
      case 'screen':cost+=1+n*6;break;
      case 'columns':if(c.edges[i])cost+=n*(c.near*(1+c.rings.length)+8*c.plinth.levels.length+c.teeth.count);break;
      case 'awning':cost+=8+n*c.rods.divisions*4;break;
    }
  }
  if (cost>8192) return fail('Elevation exceeds surface budget');
  return {kind:'walls' as const,bays,courses};
});
export type Elevation = z.output<typeof elevation>;
