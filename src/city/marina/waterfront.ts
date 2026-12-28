import {checkRadial,indexStructure} from '../../../packages/sdk/src/index.ts';
import {banks,quayModel} from './quay/layout.ts';
import {z} from 'zod';
import {CourtError,slug} from '../../compiler.ts';
import {planarLength,color,footprint,offsetsCm,point,size,visibility} from '../shapes.ts';
import {along,at,checkPaint,circle,members} from '../structures.ts';
import {waterfrontSurvey,type marina} from './layout.ts';
import {grove} from './grove.ts';
import {pavilions,pavilionModels} from './fronts/pavilions.ts';
import {bay,bayFronts} from './fronts/bay.ts';
import {residence,riverside} from './fronts/riverside.ts';

type P = z.output<typeof point>;
type Marina = z.output<typeof marina>;
const barrage = z.strictObject({
  half:size,outer:size,cheek:size,start:size,pitch:size,bays:z.int().min(1).max(24),pier:size,light:size,
  lamp:slug,room:size,overhang:size.max(2),deck:color,
}).refine(b => b.half<b.light && b.light<b.outer && b.outer<b.cheek && b.pier*2<b.pitch &&
  b.room>4.43 && b.overhang>=1,'Invalid spillway section');
const suspension = z.strictObject({
  half:size,toe:size.lt(.5),post:size,radius:size,cable:size,high:size,low:size,steps:z.int().min(2).max(96),wire:color,
}).refine(s => s.post-s.radius>s.half && s.cable-.13>s.half && s.low>2 && s.high>Math.max(8,s.low),'Invalid portal clearance');
const arena = z.strictObject({
  base:size,rise:size,outer:size,opening:size,sides:z.int().min(8).max(96),bands:z.array(z.number().min(0).max(1)).min(3).max(20),
  rim:color,shell:color,rib:color,
}).refine(a => a.base>13 && a.outer>a.opening && a.bands[0]===0 && a.bands.at(-1)===1 &&
  a.bands.every((t,i) => !i || t>a.bands[i-1]),'Invalid radial courses');
const hall = z.strictObject({
  base:size,peak:size,eave:size,tip:size,steps:z.int().min(3).max(36).multipleOf(3),fold:color,panel:color,
}).refine(h => h.base>2.8 && h.base<10.8 && h.eave>12.6 && h.tip>h.eave && h.peak>h.tip,'Invalid folded roof');
const promenade = z.strictObject({
  paving:color,border:color,guide:color,joint:color,detail:visibility,pitch:size.min(2),lampEvery:z.int().min(1).max(64),
  lightRange:visibility,glow:color,pole:size.max(.2),height:size.min(4.05),
  board:z.strictObject({range:visibility,width:size,height:size,bottom:size}),
});
export const waterfrontArt = z.strictObject({survey:waterfrontSurvey,bay,pavilions,grove,barrage,suspension,arena,hall,promenade,residence});
type Art = z.output<typeof waterfrontArt>;
const outline = {scale:1};
const distance = (a:P,b:P) => planarLength(b.x-a.x,b.z-a.z);

function hoists([ring,...rest]:P[][],b:Art['barrage']) {
  // Only mapped contours, scaled around each outline's own centre.
  const center = (r:P[]) => along(r[0],r[2],.5);
  const m = members(),lid = {scale:b.overhang};
  m.edge(outline,.68,.68-(-.7),'steel');
  m.band(outline,outline,.68,2.92,0xcad9d7,'works');
  m.edge(outline,3.13,3.13-2.92,'teal');
  m.band(outline,outline,3.13,3.96,0x729d9b,'glass');
  m.edge(outline,4.43,4.43-3.96,'white');
  m.edge(lid,b.room,.19,'steel');m.slab(lid,b.room,0x93aaaa);
  const copies=rest.map(r=>({foot:footprint(r),cm:offsetsCm(r),center:center(r)}));
  return {outline:ring,height:b.room,copies,model:m.model('hoist-0',center(ring),footprint(ring))};
}

function stadium({stadium:ring,center}:Art['survey']['kallang'],s:Art['arena']) {
  const m = members(),height = s.base+s.rise;
  m.band(outline,outline,-.2,11,0x90a5a2,'glass',3);
  m.edge(outline,13,2,0xb04032);
  m.band(outline,outline,13,s.base,0x85918f,'steel');
  m.slab(outline,s.base,0x3e504b);
  const rows = s.bands.map(t => ({y:s.base+s.rise*(2*t-t*t),loop:circle(center,s.outer-(s.outer-s.opening)*t,s.sides)}));
  for (let i=1;i<rows.length;i++) {
    const a = rows[i-1],b = rows[i];
    m.add({kind:'loft',base:a.loop,top:b.loop,lo:a.y,hi:b.y,color:i<3 ? s.rim : s.shell,
      ribs:{every:4,radius:.54,minor:.19,color:s.rib}});
  }
  m.edge(rows.at(-1)!.loop,height,3.6,'steel');
  return {outline:ring,height,model:m.model('arena',center,footprint(ring))};
}

// The clipped corners of the surveyed upper volume locate the four tips.
function folded({indoor:ring,upper}:Art['survey']['kallang'],h:Art['hall']) {
  const corners = [0,4,8,12].map(j => along(upper[j],upper[j+3],.5));
  const center = along(corners[0],corners[2],.5),m = members();
  const scale = (t:number) => corners.map(q => along(center,q,t));
  m.edge(outline,2.8,2.8-(-.2),0xacac9e);m.edge(outline,h.base,h.base-2.8,'white');
  m.slab(outline,h.base,0xccc8ba);
  m.band(scale(.78),scale(.94),h.base,10.8,0x728787,'glass',2);
  m.band(scale(.94),scale(1.07),10.8,12.6,0x9daaad,'works');
  m.add({kind:'fold',base:scale(1.12),peak:at(center,h.peak),lo:h.eave,hi:h.tip,steps:h.steps,
    color:h.panel,tint:h.fold,rib:'steel',trim:'white',tip:.48,spoke:.15,rim:.55,
    brace:{every:3,scale:.88,y:h.base,radius:.65,color:0xb84326,tie:.41,accent:0xc95931}});
  return {outline:ring,sourceHeight:h.base,upper:{outline:upper,height:h.peak},model:m.model('indoor',center,footprint(ring))};
}

function lantern(m:ReturnType<typeof members>,q:P,base:number,top:number,n:number,lo:number,hi:number,color:number) {
  const r = circle(q,base,n);
  m.add({kind:'loft',base:r,top:circle(q,top,n),lo,hi,color,glow:true});
  m.slab(r,lo,color,true);
}
function pathLamp(p:Art['promenade']) {
  const q = {x:0,z:0},m = members(),stem = circle(q,p.pole,10),base = circle(q,.2,8),cap = circle(q,.41,10);
  m.edge(base,.36,.36-(-.07),0x365057);m.edge(base,.42,.42-.36,0xcb9852);m.slab(base,.42,'steel');
  m.edge(stem,3.39,3.39-.42,0x345359);m.edge(stem,3.51,3.51-3.39,0xdaa058);
  lantern(m,q,.27,.41,10,3.49,3.9,p.glow);
  m.edge(cap,4.04,.14,0x30484c);m.band(cap,stem,4.04,p.height,0x526562);m.slab(stem,p.height,0x657a74);
  return m.model('lamp',q);
}

function segment(a:P,b:P) {
  const length = distance(a,b),x = (b.x-a.x)/length,z = (b.z-a.z)/length;
  const pt = (t:number,d:number) => ({x:a.x+x*t+z*d,z:a.z+z*t-x*d});
  return {length,pt};
}

// A crest belongs to the outgoing link. Neither the long centre split
// nor the two short links by the landing restart the pier spacing.
function spillways(line:P[],s:Art['barrage'],glow:number) {
  const mounts:{after:number;point:P}[][] = [];
  let along = 0,placed = 0;
  const models = line.slice(1).map((b,i) => {
    const a = line[i],{length,pt} = segment(a,b),m = members();
    mounts.push([]);
    for (const side of [-1,1]) {
      const x = side*s.half,w = side*s.outer;
      m.panel(pt(0,x),pt(0,w),pt(length,w),pt(length,x),-.13,0xb5af9f);
      m.rim(pt(0,w),pt(length,w),.24,1.65,'steel');
      for (let j=0;j<=s.bays;j++) {
        const t = s.start+j*s.pitch-along;
        if (t<0 || t>=length) continue;
        placed++;
        const l = t-s.pier,r = t+s.pier,d = side*s.cheek;
        const wall = [pt(l,x),pt(l,d),pt(r,d),pt(r,x)];
        m.add({kind:'courses',base:wall,lo:-1.1,color:0xd6d7c8,
          layers:[{top:.52,color:'steel'},{top:1.13,color:'white'},{top:1.21,color:'teal'}]});
        mounts[i].push({after:m.parts.length,point:pt(t,side*s.light)});
      }
    }
    along += length;
    return m.model('spillway-'+i,a);
  });
  if (placed!==2*(s.bays+1)) throw new CourtError('Missing crest pier');
  return {models,detail:{model:s.lamp,glow,mounts}};
}
function suspended([a,b]:P[],s:Art['suspension']) {
  const m = members(),{length,pt} = segment(a,b),toe = length*s.toe,span = length-2*toe;
  for (const t of [toe,length-toe]) {
    for (const side of [-1,1]) {
      const q = pt(t,s.post*side),leg = circle(q,s.radius,10);
      m.edge(leg,1.48,2.48,'steel');m.edge(leg,s.high+.3,s.high+.3-1.48,'white');
      m.edge(leg,s.high+.62,.32,'teal');m.slab(leg,s.high+.62,'teal');
      m.rod(q,s.high-5.6,pt(t,0),s.high-1.1,.18,'white');
    }
    m.rod(pt(t,-s.post),s.high-.85,pt(t,s.post),s.high-.85,.42,'white');
  }
  for (const side of [-1,1]) {
    const q = (d:number) => pt(d,side*s.cable);
    m.rod(q(0),.43,q(toe),s.high,.13,'steel');m.rod(q(length),.43,q(length-toe),s.high,.13,'steel');
    const path = Array.from({length:s.steps+1},(_,i) => {
      const t = i/s.steps;
      return at(q(toe+span*t),s.low+4*(s.high-s.low)*(t-.5)**2);
    });
    m.add({kind:'cable',path,base:.3,radius:.115,color:s.wire,tie:.047,tint:'white'});
  }
  return m.model('suspension',a);
}

export function waterfrontFootprints({survey:{barrage,kallang:k},bay:b,pavilions:p,grove}:Art) {
  return [...barrage.roofs.map(r => r.foot),...barrage.gates.map(footprint),
    ...[k.podium,k.indoor,k.upper,k.stadium,b.hotel.outline,b.flyer.outline,b.annex.outline,b.shops.outline,
      ...b.esplanade.shells,...b.quay.map(q => q.outline)].map(footprint),
    ...[p.sphere,p.crystal,p.atrium,...p.quays,...p.halls,...p.glasshouses,...p.shelters].map(s => footprint(s.outline)),
    ...grove.rings.map(r => r.foot)];
}

export function waterfrontModels(data:Marina,design:Art,ways:Record<string,number>,timber:number[],piers:number[],
  paint:Record<string,Record<string,unknown>>) {
  const {boards,riverfront:{pier,...riverfront},...rest} = data;
  const quay = quayModel(data,design.survey.basin,ways,timber,piers,paint.designMuseum);
  const {barrage:{gates,roofs},kallang,crossings} = design.survey;
  const fronts = {...bayFronts(design.bay,paint),...pavilionModels(design.pavilions,paint)};
  const {paths,skyway,...plants} = design.grove;
  const ids = [ways.skyway,...paths.map(p => p.way),ways.barrage,ways.rhuBridge];
  if (!ways.skyway || new Set(ids).size!==ids.length) throw new CourtError('Invalid garden ways');
  const grove = {...plants,paths,skyway:{way:ways.skyway,...skyway}};
  const {profile:l,trees}=plants,canopy=data.gardens.canopy;
  try {
    checkRadial({base:canopy.bed,stem:0,span:0,height:0},canopy.spokes,paint.gardens,[canopy.roof],canopy.frame);
    for(const {foot:base,radius:stem,spread:span,height,tint,main} of trees){
      const scale={base,stem,span,height},swatches={...paint.gardens,tint,steel:l.gold};
      checkRadial(scale,l.near,swatches,[l.base,main?l.deep:l.skirt,l.sleeve,main?l.deck:l.cap],l.frame);
      checkRadial(scale,l.far,swatches,[],l.frame);
    }
  } catch(e) { throw new CourtError('Gardens: '+String(e)); }
  const {barrage:b,suspension:s,promenade:p} = design;
  if (gates.length+1!==b.bays) throw new CourtError('Mismatched gates and spillways');
  const buildings = [hoists(gates,b),stadium(kallang,design.arena),folded(kallang,design.hall)];
  const court = riverside(kallang,design.residence);
  const runs = [
    {way:ways.barrage,kind:'cycleway',half:b.half,line:crossings.barrage,...spillways(crossings.barrage,b,p.glow)},
    {way:ways.rhuBridge,kind:'footway',half:s.half,line:crossings.rhuBridge,models:[suspended(crossings.rhuBridge,s)]},
  ];
  const {glow,board,pole,...path} = p,lamp = pathLamp(p);
  for (const m of [lamp,...buildings.map(b => b.model),...runs.flatMap(r => r.models)]) checkPaint(m,paint.marina);
  for (const {model} of court.sections) checkPaint(model,paint.kallang);
  const sites = [...buildings.map(({model,...site}) => ({...site,foot:model.foot!,palette:'marina',sections:[{model}]})),court]
    .map(({outline,sections,...site}) => ({...site,cm:offsetsCm(outline),
      sections:sections.map(s => ({...s,model:indexStructure(s.model)}))}));
  return {...rest,quay,riverfront,shore:banks(data.shore,design.survey.basin),barrage:{roofs,deck:b.deck},sites,
    runs:runs.map(r => ({...r,models:r.models.map(indexStructure)})),fronts,grove,
    promenade:{...path,pole:{radius:pole,sides:10},lamp},boards:{...board,items:boards}};
}
