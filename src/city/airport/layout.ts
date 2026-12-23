import {z} from 'zod';
import {airportFitout,terminalSlots,type Fitout} from './fitout.ts';
import {airportHalls} from './halls.ts';
import {compileHall,checkBanks,checkCrossing,checkPassage,checkPlaza,compileLattice,lattice,readAssembly,readBasin,readDetailMounts,readLatticeSection,readPerimeter,readPlantedStrip,readPlanting,readTrestle} from '../../../packages/sdk/src/index.ts';
import {slug} from '../../compiler.ts';
import {angle,bounds,color,coordinate,index,point,size,trace,visibility,wall} from '../shapes.ts';

// Directed walls in the context pack. The extra T1 outline has no
// measured height; it still closes the back of the walking floor.
const volume=({outline,sourceHeight}:z.output<typeof wall>)=>({...trace(outline),sourceHeight});
const opening=wall.extend({first:index,last:index})
  .refine(c=>c.first+1<c.last && c.last<c.outline.length,'Invalid frontage cut');
const phase=z.number().min(0).max(8);
const wave=z.tuple([z.number().min(0).max(16),phase]);
const pendants=z.strictObject({
  model:slug,mirrored:z.boolean(),x:coordinate,y:size,z:size,wire:size.max(.1),
  columns:index.min(1).max(32),rows:index.min(1).max(64),dx:z.number().min(0).max(10),dz:size.max(10),
  sway:wave,wave:z.tuple([z.number().min(0).max(8),phase,phase]),crest:wave,colors:z.array(color).min(1).max(8),
}).refine(p=>p.columns*p.rows*(p.mirrored?2:1)<=384 && (p.columns===1 || p.dx>0),'Invalid hanging array');
const hall=z.strictObject({
  id:z.int().min(1).max(terminalSlots),place:slug,u:coordinate,v:coordinate,facing:z.enum(['north','east','west']),
  window:z.boolean(),pendants:pendants.optional(),
  ceiling:z.strictObject({drop:size.max(3),wave:z.number().min(0).max(2),frequency:phase,
    beam:z.enum(['steel','wood']),reflectors:z.boolean()}).refine(c=>c.wave<=c.drop),
  cascade:z.strictObject({half:index.min(1).max(64),pitch:size.max(2),gap:size,reach:size,wave:size,frequency:phase,low:size,high:size}).optional(),
  curtain:z.strictObject({jets:z.array(coordinate).min(1).max(16),pitch:size.min(1),width:size,top:size,wave:size,frequency:phase,paint:color}).optional(),
  width:size.min(32).max(160),
  depth:size.min(55).max(200),height:size.min(24).max(50),openings:z.array(opening).min(1).max(8),
}).refine(({window,cascade:c,curtain:t,pendants:p,width:w,depth:d,height:h})=>
  (!window || !c && !t) && (!c || c.low<c.high && c.high<h-4 && c.half*c.pitch<c.gap && c.gap<w && c.wave<c.reach && c.reach+c.wave<d) &&
  (!t || t.jets.every(x=>Math.abs(x)+1<w) && t.top+t.wave<h-4 && t.top-t.wave>12 && t.width<t.pitch) &&
  (!p || Math.abs(p.x)+(p.columns-1)*p.dx+p.sway[0]<w && p.z+(p.rows-1)*p.dz<d),'Feature outside hall');
const pair=z.tuple([coordinate,coordinate]);
const route=z.array(pair).min(2).max(64);
const apron=z.strictObject({
  half:size,north:coordinate,south:coordinate,nose:coordinate,
  stands:z.array(z.strictObject({u:coordinate,angle,tint:color})).min(1).max(8),
}).refine(a=>a.north+80<a.nose && a.nose+10<a.south && a.south-a.north<=500 &&
  a.stands.every((s,i)=>Math.abs(s.u)+40<=a.half && (!i || s.u-a.stands[i-1].u>=70)), 'Invalid apron');
const tower=wall.extend({u:coordinate,v:coordinate,radius:size,sign:bounds,
  profile:z.array(z.tuple([size,size,size,size,z.enum(['porcelain','steel','ink','silver']),z.boolean()])).min(1).max(32),
}).refine(t=>t.sourceHeight>0 && t.profile.every(([r,,lo,hi],i)=>lo<hi && hi<t.sourceHeight &&
  (!i || r===t.profile[i-1][1] && lo===t.profile[i-1][3])), 'Broken tower course');
// Keep surveyed millimetres exact, including the scenery envelope.
const mm=(height:number)=>Math.round(height*1000)/1000;
const legacyCourt=z.strictObject({
  floor:color,paving:color,link:color.optional(),
  inlay:z.strictObject({offset:size,width:size,start:coordinate,end:coordinate}).refine(a=>a.start<a.end),
  pots:z.strictObject({row:coordinate,radius:size.min(2).max(4),height:size.max(2),paint:color,soil:color}),
  colonnade:z.strictObject({offset:size,radius:size.max(.6),height:size.min(3).max(6),half:size,glass:size,pitch:size.min(2)})
    .refine(c=>c.offset+c.radius<c.half&&c.glass<c.half&&c.offset-c.radius>=5,'Invalid arcade')
    .transform(c=>({...c,base:mm(c.height+.05),low:mm(c.height-.13),high:mm(c.height+.08),
      pane:mm(c.height-.1),beam:mm(c.height-.16)})).optional(),
});
const placed=z.unknown().transform((input,ctx)=>{
  try{
    const a=readAssembly(input);
    for(const {parts,id} of a.groups)for(const {color} of parts)
      if(typeof color==='string'&&!['pearl','iron','bronze'].includes(color))throw Error(id+': missing paint '+color);
    return a;
  }catch(e){
    ctx.addIssue({code:'custom',message:(e as Error).message});
    return z.NEVER;
  }
});
const court=z.union([legacyCourt,z.strictObject({floor:color,level:z.number().min(-.05).max(.05),plaza:placed,beds:z.unknown()})])
  .transform((value,ctx)=>{
    if(!('plaza' in value))return value;
    const {beds,plaza,...rest}=value;
    try{
      const plants=readPlanting(beds,plaza);
      for(const bed of plants)if(bed.rows.some(r=>r[3]!==1&&r[3]!==6))throw Error('Unsupported tree slot: '+bed.group);
      return {...rest,plaza,beds:plants};
    }catch(e){
      ctx.addIssue({code:'custom',path:['beds'],message:(e as Error).message});
      return z.NEVER;
    }
  });
const sign=z.tuple([z.enum(['atrium','garden']),coordinate,coordinate,coordinate,size,size])
  .refine(([,a,b,z,lo,hi])=>a!==b&&Math.max(Math.abs(a),Math.abs(b))<=16&&Math.abs(z)<=90&&lo>=3&&lo<hi&&hi<=12);
const links=z.unknown().transform((input,ctx)=>{
  try{return readDetailMounts(input,[60,8,20,170,22,110]);}
  catch(e){ctx.addIssue({code:'custom',message:(e as Error).message});return z.NEVER;}
});
const gallery=z.strictObject({skywalk:slug,links:links.optional(),signs:z.array(sign).max(12),perimeter:z.unknown()});
const legacyGallery=z.strictObject({
  innerCourse:index.min(1).max(21),storey:size.min(3).max(9),underside:color,glazing:color,
  balconies:z.array(z.tuple([size,size])).min(1).max(8),
  skywalk:slug,
});
const legacyFountain=z.strictObject({
  sections:z.int().min(32).max(128).multipleOf(2),inlays:z.array(size).max(16),width:size.max(.5),
  water:z.strictObject({radius:size,level:size,paint:color}),seat:z.strictObject({radius:size,level:size,paint:color}),
  rails:z.array(z.tuple([size,size,size])).length(2),
  spray:z.strictObject({count:z.int().min(0).max(256),radius:size,spread:size,rise:size.max(4)}),
}).transform(f=>({...f,post:mm(f.seat.level-.02)}));
const finish=z.strictObject({paint:color});
const fountain=z.union([legacyFountain,z.strictObject({basin:z.unknown(),water:finish,seat:finish})]);
const planting={
  turf:color,stone:color,ends:color,edge:color,foliage:z.array(color).min(1).max(6),blooms:z.tuple([color,color]),
};
const legacyTerraces=z.strictObject({
  ...planting,
  tiers:z.int().min(1).max(8),segments:z.int().min(8).max(48),base:size,rise:size.min(1).max(6),
  wave:size.max(5),frequency:size.max(2),clearing:z.tuple([index,index]),density:z.number().min(0).max(1),
}).refine(t=>t.clearing[0]<=t.clearing[1]&&t.clearing[1]<t.segments,'Invalid clearing');
const terraces=z.union([legacyTerraces,z.strictObject({...planting,strip:z.unknown()})]);
const legacyTransit=z.strictObject({
  half:size.min(60).max(140),level:size.min(10).max(22),gauge:size.max(3.6),concrete:color,soffit:color,
  car:slug,cars:z.array(coordinate).min(1).max(8),stripe:color,
}).refine(t=>t.cars.every((x,i)=>Math.abs(x)+5.8<t.half&&(!i||x-t.cars[i-1]>=11.6)),'Invalid train spacing');
const trestle=z.unknown().transform((input,ctx)=>{
  try{return readTrestle(input,['concrete','soffit','pearl','iron','bronze']);}
  catch(e){ctx.addIssue({code:'custom',message:(e as Error).message});return z.NEVER;}
});
const transit=z.union([legacyTransit,z.strictObject({trestle,concrete:color,soffit:color,car:slug,stripe:color})]);
// Airport 1–7: retire the fixed inventory with those source revisions.
const legacyAtrium=wall.extend({
  shell:lattice,section:z.unknown().optional(),concourse:court,galleries:z.union([gallery,legacyGallery]),fountain,terraces,transit,
  place:slug,u:coordinate,detail:visibility,door:size.max(.2).optional(),pool:size.min(14).max(14.5),
  roof:z.array(z.tuple([size,size,coordinate,size])).min(3).max(64),
  veil:z.array(z.tuple([size,size])).min(2).max(32).optional(),
  forecourt:bounds.optional(),planters:z.array(size).min(1).max(12).optional(),
  columns:z.array(coordinate).min(1).max(12).optional(),passage:placed.optional(),
  tracks:z.tuple([coordinate,coordinate]).optional(),piers:z.array(coordinate).min(2).max(16).optional(),
  banks:z.strictObject({radius:size,pitch:size,depth:size,step:size,offset:coordinate,arc:size.max(1.5)}).optional(),
}).refine(({roof,section,veil,door,pool,piers,tracks,banks,terraces:t,transit,galleries:g,fountain:f,planters,forecourt,concourse})=>{
  if(roof.length<3||roof.length>64)return false;
  const [r,d,v,y]=roof[0], [w,end,offset,base]=roof.at(-1)!;
  if(section!==undefined){
    if(!('trestle' in transit)||!('links' in g)||!g.links||w>110||roof.some(row=>row[3]<base||row[3]>80))return false;
  }else if(roof.length!==23||'links' in g)return false;
  if('trestle' in transit){
    if(!('basin' in f)||tracks||piers)return false;
  }else if(!tracks||!piers||tracks[0]<-4.4||tracks[0]+3.8>=tracks[1]||tracks[1]>.5||tracks[1]+1.9>=v-r||
    !piers.every(x=>Math.abs(x)>pool+3&&Math.abs(x)<w&&Math.abs(x)<transit.half))return false;
  if('basin' in f){
    if(veil||!('strip' in t))return false;
  }else if(!veil?.length||!veil.every(([h,x],i)=>x<pool&&(!i||h>veil[i-1][0]))||
    Math.abs(veil.at(-1)![0]-y)>=.5||Math.abs(veil.at(-1)![1]-r)>=.2||
    f.water.radius>=pool||f.seat.radius>=pool||f.water.level>=f.seat.level||
    f.spray.radius+f.spray.spread>=pool||f.rails.some(([radius])=>radius>pool))return false;
  const modern='plaza' in concourse;
  if('strip' in t?!modern||banks!==undefined:
    !banks||banks.radius<=pool+6||banks.radius+t.tiers*banks.pitch+t.wave>=w||
    banks.depth+t.tiers*banks.step+Math.abs(banks.offset)>=end)return false;
  if(modern?door!==undefined||forecourt||planters||!('perimeter' in g):
    !door||w*door<7||!forecourt||!planters||!('balconies' in g)||
    !planters.every(x=>x-concourse.pots.radius>=8&&x+concourse.pots.radius<forecourt.east)||
    !g.balconies.every(([a,b],i)=>a<roof[g.innerCourse][0]&&b<roof[g.innerCourse][1]&&
      (!i||a<g.balconies[i-1][0]&&b<g.balconies[i-1][1])))return false;
  return r===d && r<pool && roof.every(([x,z],i)=>!i || x>roof[i-1][0] && z>roof[i-1][1]) &&
    offset===0 && base>=12 && w>=97 && end>=70 && end<80;
},'Invalid atrium roof, pool or guideway').transform((site,ctx)=>{
  const {shell,section,roof}=site;
  try{
    const frame=compileLattice(shell,roof.length);
    const trim=section===undefined?undefined:readLatticeSection(section,roof,frame,['pearl','iron','bronze']);
    return {...site,shell:frame,section:trim};
  }catch(e){
    ctx.addIssue({code:'custom',path:['shell'],message:(e as Error).message});
    return z.NEVER;
  }
}).superRefine(({roof,section,concourse,galleries:g,passage,terraces:t,u,pool,fountain:f,shell,transit},ctx)=>{
  if(!('plaza' in concourse)||!('perimeter' in g))return;
  const [width,depth,,top]=roof.at(-1)!;
  const [w,d]=roof[section?.spring??16];
  let opening=roof[0][0];
  if('basin' in f)try{
    const basin=readBasin(f.basin,{radius:pool,extent:26,paints:['water','seat','iron','bronze','pearl'],
      opening:{radius:roof[0][0],height:roof[0][3],sections:shell.sections.far}});
    opening=Math.max(opening,...basin.fall.rows.map(row=>row[1]));
  }catch(e){ctx.addIssue({code:'custom',path:['fountain','basin'],message:(e as Error).message});}
  if('trestle' in transit)try{
    const {level,span:[a,b]}=transit.trestle;
    if(a< -140||a> -60||b<60||b>140||level<10||level>22)throw Error('Guideway outside airport span');
    checkCrossing(transit.trestle,{width:w,depth:d,x:u,z:roof[0][2],aisle:8,orbit:pool+6,opening});
  }catch(e){ctx.addIssue({code:'custom',path:['transit','trestle'],message:(e as Error).message});}
  if('strip' in t)try{
    const strip=readPlantedStrip(t.strip,t.foliage.length);
    checkBanks(strip,{x:u,z:roof[0][2],radius:pool+6,clear:8,width:w,depth:d});
    if(strip.scatter.forms.some(k=>k!==3&&k!==4)||strip.steps.some(s=>s.understory&&s.understory[0]!==6))
      throw Error('Unexpected tree form');
  }catch(e){ctx.addIssue({code:'custom',path:['terraces','strip'],message:(e as Error).message});}
  if(!passage)ctx.addIssue({code:'custom',path:['passage'],message:'Missing passage'});
  try{checkPlaza(concourse.plaza,{half:70,north:62,south:102,clear:8,start:depth});}
  catch(e){ctx.addIssue({code:'custom',path:['concourse','plaza'],message:(e as Error).message});}
  try{
    const {model:p}=readPerimeter(g.perimeter,{count:112,width,depth,
      barrier:{width:w,depth:d,height:top,open:[0,1,54,55,56,57,110,111]}});
    for(const m of [...p.wall,...p.upper]){
      const paint=m[0]==='face'||m[0]==='band'?m[4]:m[5];
      if(typeof paint==='string'&&!['pearl','iron','bronze','boutique'].includes(paint))throw Error('Unknown paint: '+paint);
    }
  }catch(e){ctx.addIssue({code:'custom',path:['galleries','perimeter'],message:(e as Error).message});}
});

// Check the retained jambs, not just the cut indices. Local x runs
// along the frontage; depth points from the door into the hall.
function fits(h:z.output<typeof hall>,origin:z.output<typeof point>,east:z.output<typeof point>) {
  const local=(p:z.output<typeof point>)=>{
    const x=p.x-origin.x,z=p.z-origin.z,u=x*east.x+z*east.z-h.u,v=z*east.x-x*east.z-h.v;
    return h.facing==='north'?[u,-v]:h.facing==='east'?[v,u]:[-v,-u];
  };
  return h.openings.every(({first,last,outline})=>{
    if (!outline[first] || !outline[last]) return false;
    const [l,a]=local(outline[first]),[r,b]=local(outline[last]);
    return l < -h.width && r>h.width && Math.abs(a)<6 && Math.abs(b)<6;
  });
}
export const airport=z.strictObject({
  origin:point,east:point,extent:bounds,detail:visibility,halls:z.array(hall).min(1).max(terminalSlots),
  tower,atrium:z.union([wall.extend({
    place:slug,u:coordinate,detail:visibility,pool:size.min(14).max(14.5),rooms:z.array(z.unknown()).min(1).max(2),
  }),legacyAtrium]),apron,overlaps:z.array(wall).max(32),north:route,south:route,
  aisle:z.strictObject({bench:slug,front:size,rear:size,opening:size.min(6).max(9),rows:size.min(20).optional(),columns:size.min(20).optional()}),
  fitout:z.unknown().optional(),
}).transform(({atrium,fitout:input,...site},ctx)=>{
  let fitout:Fitout|undefined;
  try{
    const {rows,columns}=site.aisle;
    if(input!==undefined){
      if(!('rooms' in atrium))throw Error('Mixed terminal layouts');
      fitout=airportFitout(input,site,atrium.place).source;
    }else if(rows===undefined||columns===undefined||site.halls.length!==4||site.halls.some((h,i)=>h.id!==i+1))
      throw Error('Invalid legacy terminal layout');
  }catch(e){
    ctx.addIssue({code:'custom',path:['fitout'],message:(e as Error).message});
    return z.NEVER;
  }
  if(!('rooms' in atrium))return {...site,fitout,atrium};
  try{
    const rooms=airportHalls(atrium.rooms,atrium.u,atrium.pool,site.halls[0].v,site.aisle.opening,compileHall);
    return {...site,fitout,atrium:{...atrium,rooms:rooms.map(r=>r.hall)}};
  }catch(e){
    ctx.addIssue({code:'custom',path:['atrium','rooms'],message:(e as Error).message});
    return z.NEVER;
  }
}).refine(({origin,east,east:{x,z},north,south,aisle,halls,atrium,apron,extent})=>{
  if (!halls.length || !north.length || !south.length) return false;
  const [gallery]=halls, [u,v]=north[0], [a,b]=north.at(-1)!, [c,d]=south.at(-1)!;
  const roof='rooms' in atrium?atrium.rooms[0].roof:atrium.roof;
  const pool=roof[0][2], back=gallery.v-gallery.depth,linkEnd=-roof.at(-1)![1];
  return x>0 && Math.abs(Math.hypot(x,z)-1)<=.00001 &&
    north.every(([u,v],i)=>!i || (u-north[i-1][0])*z+(v-north[i-1][1])*x>0) &&
    south.every(([u,v],i)=>!i || (u-south[i-1][0])*x-(v-south[i-1][1])*z>0) &&
    a===atrium.u && c===a && b<pool-atrium.pool && d>pool+atrium.pool &&
    north.every(([u,v])=>v<=b && Math.abs(u-gallery.u)<aisle.opening) && south.every(([,v])=>v>=d) &&
    gallery.window && gallery.facing==='north' && gallery.u===0 &&
    v>back && v<gallery.v && Math.abs(u)<aisle.opening && apron.south<back && back-apron.south<=1 &&
    gallery.v<linkEnd && gallery.v>linkEnd-150 && ('rooms' in atrium||!atrium.columns||atrium.columns.every(v=>v>gallery.v&&v<linkEnd)) &&
    extent.north<apron.north && extent.west< -apron.half && extent.east>apron.half &&
    halls.slice(1).every(h=>!h.window) && new Set([...halls.map(h=>h.place),atrium.place]).size===halls.length+1 &&
    halls.every((h,i)=>fits(h,origin,east) && (i===0 || h.facing!=='north' &&
      h.v+h.width<extent.south && h.v-h.width>extent.north && h.u-h.depth>extent.west && h.u+h.depth<extent.east &&
      h.depth>aisle.front+aisle.rear));
},'Invalid terminal, frontage or public aisle').superRefine(({atrium,halls,aisle},ctx)=>{
  if('rooms' in atrium)return;
  const {passage,columns,concourse}=atrium;
  const {colonnade,link}='plaza' in concourse?{colonnade:undefined,link:undefined}:concourse;
  const issue=(message:string)=>ctx.addIssue({code:'custom',path:['atrium','passage'],message});
  if(passage?columns||colonnade||link!==undefined:!columns||!colonnade||link===undefined)
    issue('Supply either a passage or the complete legacy arcade');
  else if(passage&&halls[0]){
    // Stay under the raised road across this approach.
    try{checkPassage(passage,{half:aisle.opening,length:9-atrium.roof.at(-1)![1]-halls[0].v,clear:5,height:5.58});}
    catch(e){issue((e as Error).message);}
  }
}).transform(({tower,atrium,halls,overlaps,...frame})=>{
  const {outline:base,profile,...control}=tower,{outline:floor,...garden}=atrium;
  const schema=frame.fitout?.schema===2?10:frame.fitout?9:'rooms' in garden?8:garden.section?7:'trestle' in garden.transit?6:'basin' in garden.fountain?5:'strip' in garden.terraces?4:'plaza' in garden.concourse?3:garden.passage?2:1;
  return {schema,...frame,tower:{...control,...trace(base),
      profile:profile.map(([from,to,lo,hi,tint,glass])=>({from,to,lo,hi,tint,glass}))},atrium:{...garden,...trace(floor)},
    halls:halls.map(({openings,...h})=>({...h,openings:openings.map(o=>({...volume(o),first:o.first,last:o.last}))})),
    overlaps:overlaps.map(volume)};
});
