import {z} from 'zod';
import {frontage,type Structure} from '../packages/sdk/src/index.ts';
import {CourtError,slug} from './court.ts';
import {color,footprint,offsetsCm,index,label,point,size,survey,visibility} from './city-shapes.ts';
import {along,checkPaint,compact,members} from './city-structures.ts';

const edges = z.array(index).max(64);
const count = z.int().min(1).max(128);
const style = z.strictObject({pitch:size,tint:color});
const outline = survey(3,64);
const quay = z.discriminatedUnion('form',[
  z.strictObject({form:z.literal('arcade'),outline:survey(8)}),
  z.strictObject({form:z.literal('overlap'),outline}),
  z.strictObject({form:z.literal('podium'),outline,height:size,tint:color}),
  z.strictObject({form:z.enum(['office','residential','sail']),outline,height:size,base:size,crown:size}),
]);
const shopfront = z.strictObject({
  finishes:z.array(z.enum(['cafe','boutique','salon','galleryShop'])).min(1).max(16),
  sill:size,shopTop:size,upper:size,glassTop:size,roofline:size,rows:count,
  ledges:z.array(size).min(1).max(4),depth:size,postStart:size,postTop:size,radius:size,
}).refine(s => s.shopTop<s.upper && s.upper<s.glassTop && s.glassTop<s.roofline &&
  s.ledges.every(y => y<=s.roofline) && s.postTop<=s.roofline,'Invalid arcade courses');
const roofDetails = z.strictObject({lantern:slug,dormer:slug,inset:size.max(10)});
export const bay = z.strictObject({
  hotel:z.strictObject({outline:survey(35),roofDetails,center:point,lamp:point,height:size,detail:visibility,pitch:size,
    columnFrom:size,extra:edges,dormers:edges,signs:edges,roof:size,parapet:size,tiles:color}),
  annex:z.strictObject({outline:survey(5),height:size,water:color}),
  shops:z.strictObject({outline:survey(21),bay:size,arcade:edges,pitch:size,projection:size,setback:size,roof:color,shopfront}),
  flyer:z.strictObject({outline:survey(4),radius:size,hub:size,half:size,axle:size,spoke:size,brace:size,stance:size,spread:size,
    foot:size,cars:count,cabin:size,glass:color}),
  esplanade:z.strictObject({shells:z.tuple([survey(27),survey(24)]),base:size,rise:size,detail:visibility,
    near:count,far:count,lip:size,lift:size,wall:color,glass:color,shade:color,fold:color}),
  mall:z.strictObject({title:label,detail:visibility,height:size,slope:size,lifts:z.array(size).max(8),
    panes:count,steps:count,lights:count,approach:z.tuple([size,size])}),
  podium:z.strictObject({detail:visibility,bay:size,soffit:size,projection:size,apron:size,clearance:z.tuple([size,size,size])}),
  office:style,residential:style,sail:style,quay:z.array(quay).min(1).max(32),
});

type P = z.output<typeof point>;
type Design = z.output<typeof bay>;
type Options = {roofDetails?:z.output<typeof roofDetails>;model?:Structure;height?:number;sourceHeight?:number};

export function fronts(paint:Record<string,Record<string,unknown>>) {
  function front(outline:P[],palette:string,skin:z.input<typeof frontage>['skin'],options:Options={}) {
    const result = frontage.safeParse({outline,skin});
    if (!result.success) throw new CourtError(skin.kind+': '+result.error.issues[0].message);
    if (options.model) checkPaint(options.model,paint[palette]);
    const {schema,skin:profile} = result.data;
    return {schema,skin:profile,foot:footprint(outline),cm:offsetsCm(outline),palette,...options};
  }
  function cover(f:ReturnType<typeof front>,model:Structure) {
    checkPaint(model,paint[f.palette]);
    return {...f,skin:{kind:'covered' as const},model:compact(model)};
  }
  return {front,cover};
}

// Use the directed edge (or the chord across a door) as the local X axis.
export function frontageFrame(a:P,b:P,origin=a) {
  const length = Math.hypot(b.x-a.x,b.z-a.z),x = (b.x-a.x)/length,z = (b.z-a.z)/length;
  const offset = (q:P,d:number) => ({x:q.x-z*d,z:q.z+x*d});
  const point = (u:number,v=0) => offset({x:origin.x+x*u,z:origin.z+z*u},v);
  function ledge(m:ReturnType<typeof members>,a:P,b:P,y:number,reach:number,depth:number,color:string) {
    const l = offset(a,reach),r = offset(b,reach);
    m.panel(a,b,r,l,y,color);m.rim(l,r,y,depth,color);m.panel(a,b,r,l,y-depth,color);
    m.rim(a,l,y,depth,color);m.rim(r,b,y,depth,color);
  }
  return {length,point,ledge};
}

function arcade({outline:r,arcade,pitch,projection,setback,roof,shopfront:s}:Design['shops'],bays:number[]) {
  const m = members(),base = {scale:1};
  for (const [i,a] of r.entries()) {
    const b = r[(i+1)%r.length],n = bays[i];
    for (let j=0;j<n;j++) m.face(along(a,b,j/n),along(a,b,(j+1)/n),-s.sill,s.shopTop,'limestone',
      s.finishes[(i+j)%s.finishes.length],2);
  }
  m.edge(base,s.upper,s.upper-s.shopTop,'cream');
  m.band(base,base,s.upper,s.glassTop,'cream','crystal',s.rows);
  m.edge(base,s.roofline,s.roofline-s.glassTop,'cream');m.slab(base,s.roofline,roof);
  for (const i of arcade) {
    const a = r[i],b = r[(i+1)%r.length],{length,point,ledge} = frontageFrame(a,b);
    for (const y of s.ledges) ledge(m,a,b,y,projection,s.depth,'cream');
    for (let j=s.postStart;j<length;j+=pitch) {
      const q = point(j,setback);
      m.rod(q,0,q,s.postTop,s.radius,'cream');
    }
  }
  return m.model('arcade',r[0],footprint(r));
}

export function bayFronts(data:Design,paint:Record<string,Record<string,unknown>>) {
  const {front,cover} = fronts(paint);
  const mapped = {scale:1};
  const {hotel:{outline:hotel,lamp,height,roofDetails,...portico},annex,shops:{outline:shops,shopfront:_,...loggia},
    flyer:{outline:wheel,...rim},esplanade:{shells,...pleats}} = data;
  const pool = members();
  pool.band(mapped,mapped,-.08,6.57,'limestone','stone');
  pool.edge(mapped,6.98,6.98-6.57,'cream');pool.slab(mapped,6.98,annex.water);
  for (const y of [7.22,7.62,7.97]) pool.edge(mapped,y,.05,'slate');
  const row = front(shops,'riverfront',{kind:'loggia',...loggia});
  if (row.skin.kind!=='loggia') throw new CourtError('Missing arcade bays');
  const river = [
    front(hotel,'riverfront',{kind:'colonnade',lantern:lamp,...portico},{height,roofDetails}),
    front(wheel,'riverfront',{kind:'wheel',...rim}),
    front(annex.outline,'riverfront',{kind:'covered'},{height:annex.height,
      model:pool.model('pool',annex.outline[0],footprint(annex.outline))}),
    cover(row,arcade(data.shops,row.skin.bays)),
    ...shells.map(r => front(r,'riverfront',{kind:'pleats',...pleats})),
  ];

  const quay = data.quay.map((item,i) => {
    const {outline:r,form} = item;
    if (form==='arcade') return front(r,'linkMall',{kind:'entry',...data.mall});
    if (form==='overlap') {
      if (!data.quay.some(p => p.form==='podium' && p.outline[0].x===r[0].x && p.outline[0].z===r[0].z))
        throw new CourtError('Missing covering podium');
      return front(r,'promontory',{kind:'covered'});
    }
    if (form==='podium') return front(r,'promontory',{kind:'retail',top:item.height,tint:item.tint,...data.podium});
    const sail = form==='sail',options:Options = {};
    if (sail) {
      const m = members();
      if (item.base!==25) throw new CourtError('Mismatched tower plinth');
      m.band(mapped,mapped,-.1,5.15,'pearl','entry');m.edge(mapped,5.54,5.54-5.15,'pearl');
      m.band(mapped,mapped,5.54,24.19,'silver','crystal',6);m.edge(mapped,item.base,item.base-24.19,'silver');
      options.model = m.model('plinth-'+i,r[0],footprint(r));
      options.sourceHeight = item.height;
    }
    return front(r,'promontory',{kind:'crown',height:item.height,base:item.base,cap:item.crown,...data[form],
      reverse:sail,bay:sail ? 2.35 : 2.84,fin:sail ? .42 : .24,lip:sail ? .34 : .14,every:sail ? 2 : 4,
      belt:sail ? 5 : 10,depth:sail ? .64 : 1.21,light:sail ? 'pearl' : 0x87b1c7,band:sail ? 'pearl' : 0x25475d},options);
  });
  return {river,quay};
}
