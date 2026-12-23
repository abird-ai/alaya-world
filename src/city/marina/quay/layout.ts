import {z} from 'zod';
import {quay} from '../../../../packages/sdk/src/index.ts';
import {checkLookout,readBayFitout} from './fitout.ts';
import {CourtError} from '../../../compiler.ts';
import {museum,exhibition} from './exhibition.ts';
import {plaza} from './plaza.ts';
import {coordinate,index,offsetsCm,point,size,survey,visibility} from '../../shapes.ts';
import type {marina} from '../layout.ts';

type P = z.output<typeof point>;
const same = (p:P,q:P) => p.x===q.x && p.z===q.z;
const length = (p:P,q:P) => Math.hypot(q.x-p.x,q.z-p.z);
const pair = z.tuple([coordinate,coordinate]);
const count = z.int().min(1).max(64);
const facing = z.strictObject({song:z.enum(['red-eaves','palm-shade','across-the-blue']),u:size,v:coordinate,du:coordinate,dv:coordinate})
  .refine(s => Math.abs(Math.hypot(s.du,s.dv)-1)<.001,'Expected a unit facing');

export const lowerWalk = z.strictObject({
  prefix:z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),section:quay,stages:z.tuple([facing,facing,facing]),
  lane:z.tuple([size,size,size,size,size,size]),
}).refine(({section:q,stages,lane:[a,b,l,r,v,w]}) =>
  a>=q.start && a<b && b<=q.end && l<r && v>q.extent+.1 && v+w<r &&
  stages.every(s => s.u>=q.start && s.u<=q.end && Math.abs(s.v)>q.extent+.1 && Math.abs(s.v)<=20),
  'Invalid lower walk or stage');

const run = z.strictObject({line:survey(2,64),links:z.array(count).min(1).max(16)})
  .refine(({line,links}) => links.reduce((n,k) => n+k,0)===line.length-1 &&
    line.every((p,i) => !i || length(line[i-1],p)>=1 && length(line[i-1],p)<=200),'Invalid boardwalk run');
const level = z.number().min(-.02).max(.02);
export const quayside = z.strictObject({
  museum,plaza,fitout:z.unknown().optional(),paving:survey(2,32),
  timber:run.safeExtend({half:size.min(1).max(5),level}),
  piers:z.array(run.safeExtend({at:index,setback:z.number().min(0).max(10)})).min(1).max(8),
  pier:z.strictObject({half:size.min(1).max(4),level,cut:z.tuple([coordinate,size,coordinate,size])}),
  rail:z.strictObject({pitch:size.min(1),range:visibility,marker:size,spacing:size.min(5),limit:size,board:size.min(.1),lamps:size.min(2)}),
}).refine(({piers,pier,timber}) => {
  const [a,b,l,r] = pier.cut;
  return a<=0 && b>0 && l<-pier.half && r>pier.half && new Set(piers.map(p => p.at)).size===piers.length &&
    piers.every(({at,line,setback}) => {
      if (at<1 || at>=timber.line.length-1 || setback>=length(line[0],line[1])) return false;
      const gap = length(timber.line[at],line[0]);
      return gap===0 ? setback>=timber.half : gap>=1 && gap<=timber.half && setback===0;
    });
},'Disconnected pier or blocked boardwalk');

export const pierEdge = z.strictObject({
  first:index,last:index,open:z.tuple([index,index]),pitch:size.min(1),gap:size.max(10),
}).refine(p => p.last>p.first && p.open[0]>0 && p.open[0]<=p.open[1] && p.open[1]<=p.last-p.first,'Invalid pier edge');
const post=z.strictObject({radius:size.max(.5),height:size.max(2)});
export const park = z.strictObject({
  paving:coordinate,first:size,toe:size,
  guard:z.strictObject({level:coordinate,depth:size,post,bollard:post,
    rails:z.array(z.tuple([size.max(2),size.max(.25)])).min(1).max(8)}),
  planting:z.strictObject({scale:size,wave:size,radius:size,soil:size,low:coordinate,high:size}),
  range:visibility,near:visibility,detail:visibility,solid:size,treads:count,run:size.min(.5),rise:size.max(.3),seat:size,
}).refine(p => p.detail<p.near && p.near<p.range && p.paving<0 &&
  Math.abs(p.first+(p.treads-1)*p.rise-p.seat)<.05 && p.guard.rails.every(([h],i,a)=>
    h<=p.guard.post.height && (!i||h>a[i-1][0])) && p.planting.wave<p.planting.scale &&
  p.planting.radius>p.planting.soil && p.planting.low<p.planting.high,'Invalid park steps, rails or planting');

type Marina = z.output<typeof marina>;
export function quayModel({shore,terrace,riverfront,quay:q}:Marina,basin:P[],ways:Record<string,number>,
  boards:number[],spurs:number[],paint:Record<string,unknown>) {
  const {timber,piers,paving,plaza,rail}=q,{origin,towards}=terrace.section;
  const {corner,start,end,underpass,flyer,water}=shore;
  const {pier,merlion}=riverfront;
  const ids = [ways.olympic,ways.boulevard,...boards,...spurs];
  if (ids.some(id => !id) || new Set(ids).size!==ids.length || boards[0]!==ways.timber ||
      boards.length!==timber.links.length || spurs.length!==piers.reduce((n,p) => n+p.links.length,0) ||
      !same(origin,paving.at(-1)!) || !same(towards,timber.line[0]))
    throw new CourtError('Mismatched promenade or pier ways');
  if (water.count!==basin.length || !same(basin[0],water) || pier.last>=basin.length ||
      [corner,start,end,underpass,...flyer].some(p => !same(basin[p.index],p)) ||
      corner.index<2 || plaza.tall.some(i => !i || i>corner.index))
    throw new CourtError('Mismatched quay survey');
  const span = length(basin[corner.index],basin[corner.index-1]);
  if (plaza.sails.some(([u,v]) => u<10 || u+10>span || v<7) ||
      plaza.beds.some(([u,v]) => u<4 || u+4>span || v<2) || plaza.van.u+3>span || plaza.van.u<3)
    throw new CourtError('Plaza fixture off the surveyed seawall');
  const edge = basin.slice(pier.first,pier.last+1);
  const rails = edge.slice(1).map((p,i) => ({
    count:Math.ceil(length(edge[i],p)/pier.pitch),rail:i+1<pier.open[0] || i+1>pier.open[1],
  }));
  let fitout;
  if(q.fitout!==undefined||'carving' in merlion){
    if(!('carving' in merlion)||q.fitout===undefined)throw new CourtError('Mixed bay layouts');
    try{
      fitout=readBayFitout(q.fitout,q.museum.cafe);
      checkLookout(merlion,riverfront.park,edge,rails,pier.gap);
    }catch(e){throw new CourtError((e as Error).message);}
  }
  const {jet,center}=merlion;
  const splash = center.x+jet.start+jet.reach;
  if (!fitout&&!edge.some((p,i) => {
    const a = edge[i-1];
    if (!i || (a.z>center.z)===(p.z>center.z)) return false;
    const x = a.x+(center.z-a.z)*(p.x-a.x)/(p.z-a.z);
    return x>center.x+merlion.plinth.radius && x<splash;
  })) throw new CourtError('Fountain jet misses the quay edge');

  function route({line,links}:z.output<typeof run>,ids:number[]) {
    const parts = links.map((count,i) => ({way:ids[i],count}));
    const repeats = line.slice(1).map((p,i) => Math.round(length(line[i],p)/rail.board)/8);
    return {line,parts,repeats};
  }
  let next = 0;
  const branches = piers.map(({at,setback,...r}) => {
    const path = route(r,spurs.slice(next));
    next += r.links.length;
    return {...path,at,setback,landing:!same(timber.line[at],r.line[0])};
  });
  return {
    ...q,fitout,museum:exhibition(q.museum,paint),basin:{foot:water,cm:offsetsCm(basin)},paving:{line:paving,way:ways.olympic},boulevard:ways.boulevard,
    timber:{...route(timber,boards),half:timber.half,level:timber.level},piers:branches,
    lookout:{first:pier.first,rails,gap:pier.gap},
  };
}

// Edge samples are owned by the directed water ring, not the current
// window. Preserve the edge index as the seed for individual rocks.
export function banks({courses,edges,...shore}:Marina['shore'],basin:P[]) {
  return {...shore,edges:edges.map(e => {
    const pitch = e.bank==='grass' ? courses.grass : courses.stone;
    const counts = Array.from({length:e.last-e.first},(_,i) =>
      Math.ceil(length(basin[e.first+i],basin[e.first+i+1])/pitch));
    return {...e,counts};
  })};
}
