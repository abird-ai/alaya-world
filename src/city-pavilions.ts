import {z} from 'zod';
import {CourtError} from './court.ts';
import {color,footprint as foot,index,point,size,survey,visibility} from './city-shapes.ts';
import {along,at,members} from './city-structures.ts';
import {drawing,frontageFrame,fronts,walls,type Fronts} from './city-fronts.ts';
import {barrel,barrelProfile,frame,sweep} from './city-roof.ts';

const mapped = (n:number,max=n) => z.strictObject({outline:survey(n,max),sourceHeight:z.number().min(0).max(500)});
const raised = point.extend({y:size});
const rows = z.int().min(1).max(128);
const steps = z.int().min(3).max(32);
// Defaults retire with the last pre-section pavilion source.
const section = z.strictObject({
  foot:size.max(1),rows:rows.max(12),glass:size,belt:size,head:size,soffit:size,rim:size,depth:size,
}).refine(s => s.glass<s.belt && s.belt<s.head && s.head<s.soffit && s.soffit<s.rim &&
  s.rim-s.depth<=s.head && s.rim-s.depth>s.belt,'Invalid shelter section');
export const pavilions = z.strictObject({
  sphere:mapped(20).extend({entry:index,base:size,rise:size,steps,glass:color,cap:color,
    plinth:z.strictObject({scale:size.max(2),level:size,depth:size,edge:color,sill:size,lip:size,rim:size})}),
  crystal:mapped(15).extend({entry:index,center:point,scale:size,bay:size,roof:color,
    glazing:z.strictObject({sill:size,shopTop:size,waist:size,pitch:size,belt:size,mullion:size,rim:size}),
    crown:z.array(raised.extend({index})).length(6),tip:raised}),
  atrium:mapped(4).extend({inset:size,rise:size,pitch:size,
    courses:z.strictObject({sill:size,fascia:size,wallRows:rows,roofRows:rows,rib:size})}),
  quays:z.array(mapped(3,64)).max(32),
  halls:z.array(mapped(3,64).extend({pairs:z.array(z.tuple([index,index])).min(2).max(64),height:size})).max(16),
  glasshouses:z.array(mapped(3,64).extend({cut:index,height:size,ribs:steps,bow:size,fan:size})).length(2),
  shelters:z.array(mapped(3,64)).max(32),
  vestibule:z.strictObject({half:size,height:size,canopy:size,light:color}),
  doors:z.strictObject({
    glass:size,jamb:size,margin:size,base:size,head:size,radius:size,bar:size,
    handle:z.strictObject({offset:size,depth:size,from:size,to:size}),
    awning:z.strictObject({lift:size,depth:size,lightInset:size,from:size,to:size}),
  }),
  kiosk:z.strictObject({height:size,detail:visibility,pitch:size,radius:size,wall:color,
    skirt:z.strictObject({sill:size,trim:size,lip:size,postBase:size})}),
  shelter:z.strictObject({height:size,projection:size,wall:color,roof:color,
    section:section.default({foot:.16,rows:2,glass:3.91,belt:4.75,head:5,soffit:5.35,rim:5.42,depth:.48}),
  }).refine(s => s.section.rim<=s.height,'Shelter exceeds mapped contact'),
  vault:z.strictObject({roof:barrel,pitch:size.min(1),wall:color,sill:size,rows:rows.max(16),ledge:size,cornice:size,depth:size,fin:size}),
  arching:z.strictObject({sillDepth:size.max(1).default(.08),detail:visibility,near:steps,far:steps,sill:size.min(.4),power:size,glass:color,rib:color,frame}),
}).refine(({vestibule:v,doors:d}) =>
  d.glass<d.jamb && d.jamb<d.handle.depth && d.handle.offset<v.half && d.handle.from<d.handle.to &&
  d.handle.to<v.height && d.awning.lightInset<v.half && d.awning.from<d.awning.to &&
  d.awning.to<=d.glass+v.canopy && d.awning.lift>=d.awning.depth,'Invalid vestibule or canopy');

type Design = z.output<typeof pavilions>;
type P = z.output<typeof point>;
const mappedRing = {scale:1};

function vestibule(m:ReturnType<typeof members>,r:P[],i:number,{vestibule:v,doors:d}:Design) {
  const {half,height} = v,{handle,awning} = d;
  const {point:q,ledge} = frontageFrame(r[i-1],r[i+1],r[i]);
  const a = q(-half,d.glass),b = q(half,d.glass);
  m.face(a,b,0,height,'pearl','exhibit',1);
  for (const x of [-half-d.margin,0,half+d.margin]) {
    const p = q(x,d.jamb);
    m.rod(p,d.base,p,height+d.head,x ? d.radius : d.bar,'bronze');
  }
  for (const x of [-handle.offset,handle.offset]) {
    const p = q(x,handle.depth);
    m.rod(p,handle.from,p,handle.to,d.bar,'pearl');
  }
  ledge(m,a,b,height+awning.lift,v.canopy,awning.depth,'bronze');
  const w = half-awning.lightInset;
  m.panel(q(-w,awning.from),q(w,awning.from),q(w,awning.to),q(-w,awning.to),height,v.light,true);
}

function sphere({front,cover}:Fronts,data:Design) {
  const {outline:r,entry,sourceHeight,plinth:p,...globe} = data.sphere;
  const f = front(r,'skypark',{kind:'globe',entry:{at:entry,...data.vestibule},...globe},{sourceHeight});
  const {base,rise,steps,glass,cap} = globe;
  const m = members(),center = along(r[0],r[r.length/2],.5);
  const angle = (i:number) => i*Math.PI/(2*steps);
  const ring = (i:number) => ({scale:Math.cos(angle(i))});
  const y = (i:number) => base+rise*Math.sin(angle(i));
  m.band(mappedRing,mappedRing,-p.sill,base,'steel','crystal');
  for (let i=0;i<steps-1;i++) m.band(ring(i),ring(i+1),y(i),y(i+1),glass,'crystal');
  const top = ring(steps-1),lip = base+rise+p.lip,plinth = {scale:p.scale};
  m.edge(top,lip,p.rim,'pearl');m.slab(top,lip,cap);
  m.edge(plinth,p.level,p.depth,p.edge);m.slab(plinth,p.level,'pearl');
  vestibule(m,r,entry,data);
  return cover(f,m.model('sphere',center,foot(r)));
}

function crystal({front,cover}:Fronts,data:Design) {
  const {outline:r,entry,sourceHeight,glazing:g,...lantern} = data.crystal;
  const f = front(r,'skypark',{kind:'lantern',entry:{at:entry,...data.vestibule},...lantern},{sourceHeight});
  const {center,crown,scale,tip,bay,roof} = lantern;
  const m = members(),base = crown.map(p => r[p.index]),waist = base.map(q => along(center,q,scale));
  m.band(base,base,-g.sill,g.shopTop,'pearl','crystal');m.band(base,waist,g.shopTop,g.waist,'aluminium');
  vestibule(m,r,entry,data);
  const heads = crown.map(q => at(q,q.y));
  for (const [i,a] of waist.entries()) {
    const k = (i+1)%waist.length,b = waist[k],c = heads[i],d = heads[k];
    const bays = Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/bay);
    m.add({kind:'rake',a,b,c,d,lo:g.waist,color:'steel',tint:'pearl',finish:'crystal',bays,pitch:g.pitch});
    m.rim(a,b,g.waist,g.belt,'steel');
    m.add({kind:'rim',a:at(a,g.waist),b:c,depth:g.mullion,color:'aluminium'});
    m.add({kind:'rim',a:c,b:d,depth:g.rim,color:'pearl'});
    m.add({kind:'hip',a:c,b:d,peak:tip,color:roof,tint:'steel'});
  }
  return cover(f,m.model('crystal',center,foot(r)));
}

function atrium({front,cover}:Fronts,{outline:r,sourceHeight:h,courses:s,...profile}:Design['atrium']) {
  const f = front(r,'skypark',{kind:'ridge',base:h,...profile},{sourceHeight:h});
  const {inset,rise,pitch} = profile;
  const m = members(),center = along(r[0],r[2],.5),ridge = r.map(q => along(q,center,inset));
  m.band(mappedRing,mappedRing,-s.sill,h-s.fascia,'steel','crystal',s.wallRows);
  m.edge(mappedRing,h,s.fascia,'pearl');
  m.band(mappedRing,ridge,h,h+rise,'pearl','crystal',s.roofRows);m.slab(ridge,h+rise,'aluminium');
  for (const [i,a] of r.entries()) {
    const k = (i+1)%r.length,b = r[k],n = Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/pitch);
    for (let j=0;j<n;j++) m.add({kind:'rim',a:at(along(a,b,j/n),h),b:at(along(ridge[i],ridge[k],j/n),h+rise),
      depth:s.rib,color:'pearl'});
  }
  return cover(f,m.model('atrium',center,foot(r)));
}

function kiosk({front,cover}:Fronts,id:string,{outline:r,sourceHeight}:Design['quays'][number],
  {wall,skirt:s,...posts}:Design['kiosk']) {
  const f = front(r,'skypark',{kind:'posts',...posts},{sourceHeight});
  const {height:h,detail,pitch,radius} = posts;
  const m = members();
  m.band(mappedRing,mappedRing,-s.sill,h+s.lip-s.trim,wall,'crystal');
  m.edge(mappedRing,h+s.lip,s.trim,'steel');m.slab(mappedRing,h,'pearl');
  for (const [i,a] of r.entries()) {
    const {length,point} = frontageFrame(a,r[(i+1)%r.length]),count = Math.ceil(length/pitch);
    // Preserve the pitch even on a short final bay. Pickets exclude the end.
    m.add({kind:'pickets',a,b:point(count*pitch),count,lo:-s.postBase,hi:h,radius,color:'bronze',range:detail});
  }
  return cover(f,m.model(id,r[0],foot(r)));
}

function hall({front,compose}:Fronts,id:string,{outline:r,pairs,height:h,sourceHeight}:Design['halls'][number],v:Design['vault']) {
  const {pitch,wall,roof:{rise,steps}} = v;
  const f = front(r,'skypark',{kind:'vault',pairs,base:h,rise,steps,pitch,wall},{sourceHeight,height:h+rise});
  const m = members(),cap = members();
  m.band(mappedRing,mappedRing,-v.sill,h,wall,'glass',v.rows);cap.slab(mappedRing,h,'aluminium');
  const items = Array.from({length:v.rows},(_,i)=>({y:(i+1)*h/v.rows,reach:i+1===v.rows?v.cornice:v.ledge,
    depth:v.depth,color:'pearl'}));
  return compose(f,[drawing(m.model(id,r[0],f.foot)),
    walls(r,r.map((q,i)=>Math.ceil(frontageFrame(q,r[(i+1)%r.length]).length/pitch)),
      {kind:'ledges',items},{kind:'fins',lo:-v.sill,hi:h,reach:v.fin,color:'aluminium'}),
    drawing(cap.model(id+'-cap',r[0],f.foot)),{kind:'barrel',pairs,profile:barrelProfile(h,v.roof)}]);
}

export function pavilionModels(data:Design,paint:Record<string,Record<string,unknown>>) {
  const kit = fronts(paint),{front,cover,compose} = kit,base = mappedRing;
  const {shelter,vault,arching:{frame,sillDepth,...arching}} = data;
  const shore = [
    sphere(kit,data),crystal(kit,data),atrium(kit,data.atrium),
    ...data.halls.map((site,i) => hall(kit,'hall-'+i,site,vault)),
    ...data.quays.map((site,i) => kiosk(kit,'quay-'+i,site,data.kiosk)),
  ];

  const park = [
    ...data.glasshouses.map(({outline,sourceHeight,...house}) => {
      const f = front(outline,'gardens',{kind:'glasshouse',...house,...arching},{sourceHeight,height:house.height});
      if (f.skin.kind!=='glasshouse') throw new CourtError('Missing roof sections');
      const m = members();
      m.band(base,base,-sillDepth,arching.sill-frame.skirt,frame.wall,'crystal');m.edge(base,arching.sill,frame.skirt,'pearl');
      return compose(f,[drawing(m.model('sill-'+house.cut,outline[0],f.foot)),sweep(outline,f.skin,frame)],
        {...outline[0],range:arching.detail});
    }),
    ...data.shelters.map(({outline,sourceHeight},i) => {
      const m = members(),n = outline.length;
      const center = outline.reduce((c,q) => ({x:c.x+q.x/n,z:c.z+q.z/n}),{x:0,z:0});
      const roof = outline.map(q => {
        const x = q.x-center.x,z = q.z-center.z,d = Math.hypot(x,z);
        return {x:q.x+x/d*shelter.projection,z:q.z+z/d*shelter.projection};
      });
      const s=shelter.section;
      m.band(base,base,-s.foot,s.glass,shelter.wall,'crystal',s.rows);
      m.edge(base,s.belt,s.belt-s.glass,'bronze');m.edge(base,s.head,s.head-s.belt,shelter.wall);
      m.slab(roof,s.soffit,shelter.roof);m.edge(roof,s.rim,s.depth,'pearl');
      return cover(front(outline,'gardens',{kind:'covered'},{sourceHeight,height:shelter.height}),
        m.model('shelter-'+i,center,foot(outline)));
    }),
  ];
  return {shore,park};
}
