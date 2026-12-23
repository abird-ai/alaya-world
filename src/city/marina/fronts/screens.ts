import {z} from 'zod';
import {CourtError} from '../../../compiler.ts';
import {color,point,size,visibility} from '../../shapes.ts';
import {drawing,walls,type Fronts} from './models.ts';
import {members} from '../../structures.ts';

const count = z.int().min(1).max(128);
const mapped = {scale:1};
const finish = z.union([color,z.literal('pearl')]);
export const style = z.strictObject({
  pitch:size,tint:color,bay:size,reverse:z.boolean(),fin:size,lip:size,every:count,belt:count,depth:size,light:finish,band:finish,
});
export const screen = z.strictObject({
  low:size.lt(1),trim:size,post:size,pitch:size,fascia:size,offset:size,beltOffset:size,
  plinth:z.strictObject({sill:size,entry:size,ledge:size,glass:size,rows:count}),
});
export const podium = z.strictObject({
  detail:visibility,bay:size,soffit:size,projection:size,apron:size,clearance:z.tuple([size,size,size]),
  shops:z.strictObject({finishes:z.array(z.enum(['cafe','entry','boutique','galleryShop','books','salon'])).min(1).max(16),
    spacing:size,sill:size,top:size,roof:color,green:size,pitch:size.min(1),row:size.min(1),
    ledge:size,reach:size,depth:size,fin:size,offset:size,width:size}),
  shade:z.strictObject({minimum:size,paving:color,drop:size,depth:size,
    rods:z.strictObject({from:size,inset:size,y:size,drop:size,radius:size,divisions:count.max(8)}),
    strip:z.strictObject({from:size,to:size,drop:size,color}),seam:z.strictObject({out:size,width:size,y:size,depth:size})}),
});
type P = z.output<typeof point>;
type Plot = {outline:P[];height:number};

export function shops({front,compose}:Fronts,id:string,{outline:r,height:h,tint}:Plot&{tint:number},
  {shops:s,shade,...style}:z.output<typeof podium>) {
  const f = front(r,'promontory',{kind:'retail',top:h,tint,...style});
  if (f.skin.kind!=='retail') throw new CourtError('Missing retail divisions');
  const {detail,soffit,projection,apron,clearance,bays} = f.skin;
  const m = members(),top = h-s.green;
  m.slab(mapped,h,s.roof);
  const items = [s.ledge,top+.1,h].map(y=>({y,reach:s.reach,depth:s.depth,color:tint}));
  return compose(f,[drawing(m.model(id,r[0],f.foot)),walls(r,bays,
    {kind:'shops',lo:-s.sill,hi:s.top,color:'pearl',finishes:s.finishes,spacing:s.spacing},
    {kind:'face',lo:s.top,hi:top,color:tint,finish:'crystal',rows:Math.round((h-8)/s.row),spacing:s.pitch},
    {kind:'face',lo:top,hi:h,color:'pearl',finish:'foliage',rows:1,spacing:s.pitch},
    {kind:'ledges',items},
    {kind:'awning',detail,soffit,projection,apron,clearance,minimum:shade.minimum,paving:shade.paving,level:-shade.drop,
      trim:'silver',depth:shade.depth,color:'pearl',rods:{...shade.rods,color:'steel'},strip:shade.strip,seam:shade.seam},
    {kind:'fins',minimum:shade.minimum,detail,lo:s.ledge,hi:top,reach:s.offset,width:s.width,pitch:s.fin,color:tint})]);
}

export function tower({front,compose}:Fronts,id:string,{outline:r,height,base,crown:cap,form}:Plot&{base:number;crown:number;form:string},
  spec:z.output<typeof style>,s:z.output<typeof screen>) {
  const sail = form==='sail';
  const f = front(r,'promontory',{kind:'crown',height,base,cap,...spec},sail ? {sourceHeight:height} : {});
  if (f.skin.kind!=='crown') throw new CourtError('Missing wall divisions');
  const {bays,tint,storeys,roof,light,band,fin,lip,every,depth,belt,west,width,reverse} = f.skin;
  const m = members();
  if (sail) {
    const p = s.plinth;
    if (base!==25 || !(p.entry<p.ledge && p.ledge<p.glass && p.glass<base)) throw new CourtError('Mismatched tower plinth');
    m.band(mapped,mapped,-p.sill,p.entry,'pearl','entry');m.edge(mapped,p.ledge,p.ledge-p.entry,'pearl');
    m.band(mapped,mapped,p.ledge,p.glass,'silver','crystal',p.rows);m.edge(mapped,base,base-p.glass,'silver');
  }
  m.slab(mapped,roof,'steel');
  const tops = r.map(q=>roof+cap*(s.low+(1-s.low)*(reverse ? 1-(q.x-west)/width : (q.x-west)/width)));
  const levels:number[] = [];
  for (let k=belt;k<storeys;k+=belt) levels.push(base+(roof-base)*k/storeys);
  const belts = levels.length ? [{kind:'bands' as const,levels,depth,offset:s.beltOffset,color:band}] : [];
  return compose(f,[drawing(m.model(id,r[0],f.foot)),walls(r,bays,
    {kind:'face',lo:base,hi:roof,color:tint,finish:'harbour',rows:storeys},
    {kind:'bands',levels:[roof],depth:s.fascia,offset:s.offset,color:light},
    {kind:'screen',lo:base,hi:roof,tops,color:tint,frame:light,back:'steel',trim:s.trim,pitch:s.pitch,post:s.post,every,fin,lip},
    ...belts)]);
}
