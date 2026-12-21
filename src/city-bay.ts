import {z} from 'zod';
import {CourtError} from './court.ts';
import {color,footprint,index,size,survey} from './city-shapes.ts';
import {along,members} from './city-structures.ts';
import {frontageFrame,fronts} from './city-fronts.ts';
import {esplanade,flyer,hotel,observation,portico,theatre} from './city-river.ts';
import {entry,entrance} from './city-entry.ts';
import {podium,screen,shops,tower,style} from './city-screens.ts';

const edges = z.array(index).max(64);
const count = z.int().min(1).max(128);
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
export const bay = z.strictObject({
  hotel,flyer,esplanade,mall:entry,podium,screen,
  annex:z.strictObject({outline:survey(5),height:size,water:color}),
  shops:z.strictObject({outline:survey(21),bay:size,arcade:edges,pitch:size,projection:size,setback:size,roof:color,shopfront}),
  office:style,residential:style,sail:style,quay:z.array(quay).min(1).max(32),
});

type Design = z.output<typeof bay>;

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
  const kit = fronts(paint),{front,cover,compose} = kit,mapped = {scale:1};
  const {annex,shops:{outline:r,shopfront:_,...loggia}} = data;
  const pool = members();
  pool.band(mapped,mapped,-.08,6.57,'limestone','stone');
  pool.edge(mapped,6.98,6.98-6.57,'cream');pool.slab(mapped,6.98,annex.water);
  for (const y of [7.22,7.62,7.97]) pool.edge(mapped,y,.05,'slate');
  const row = front(r,'riverfront',{kind:'loggia',...loggia});
  if (row.skin.kind!=='loggia') throw new CourtError('Missing arcade bays');
  const river = [
    portico(kit,data.hotel),observation(kit,data.flyer),
    cover(front(annex.outline,'riverfront',{kind:'covered'},{height:annex.height}),
      pool.model('pool',annex.outline[0],footprint(annex.outline))),
    cover(row,arcade(data.shops,row.skin.bays)),...theatre(kit,data.esplanade),
  ];
  const quay = data.quay.map((item,i) => {
    const {outline:r,form} = item;
    if (form==='arcade') return entrance(kit,r,data.mall);
    if (form==='overlap') {
      if (!data.quay.some(p => p.form==='podium' && p.outline[0].x===r[0].x && p.outline[0].z===r[0].z))
        throw new CourtError('Missing covering podium');
      return compose(front(r,'promontory',{kind:'covered'}),[]);
    }
    if (form==='podium') return shops(kit,'podium-'+i,item,data.podium);
    return tower(kit,'tower-'+i,item,data[form],data.screen);
  });
  return {river,quay};
}
