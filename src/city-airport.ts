import {z} from 'zod';
import {slug} from './court.ts';
import {angle,bounds,color,coordinate,index,point,size,trace,visibility,wall} from './city-shapes.ts';

// Directed walls in the context pack. The extra T1 outline has no
// measured height; it still closes the back of the walking floor.
const volume=({outline,sourceHeight}:z.output<typeof wall>)=>({...trace(outline),sourceHeight});
const opening=wall.extend({first:index,last:index})
  .refine(c=>c.first+1<c.last && c.last<c.outline.length,'Invalid frontage cut');
const hall=z.strictObject({
  id:z.int().min(1).max(4),place:slug,u:coordinate,v:coordinate,facing:z.enum(['north','east','west']),
  feature:z.enum(['gallery','cascade','foliage','flowers']),width:size.min(32).max(160),
  depth:size.min(55).max(200),height:size.min(24).max(50),openings:z.array(opening).min(1).max(8),
});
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
const atrium=wall.extend({
  place:slug,u:coordinate,detail:visibility,door:size.max(.2),pool:size.min(14).max(14.5),
  roof:z.array(z.tuple([size,size,coordinate,size])).length(23),
  veil:z.array(z.tuple([size,size])).min(2).max(32),
  forecourt:bounds,planters:z.array(size).min(1).max(12),columns:z.array(coordinate).min(1).max(12),
  tracks:z.tuple([coordinate,coordinate]),piers:z.array(coordinate).min(2).max(16),
  banks:z.strictObject({radius:size,pitch:size,depth:size,step:size,offset:coordinate,arc:size.max(1.5)}),
}).refine(({roof,veil,door,pool,piers,tracks,banks})=>{
  if (roof.length!==23 || !veil.length) return false;
  const [r,d,v,y]=roof[0], [w,end,offset,base]=roof[22];
  return r===d && r<pool && roof.every(([x,z],i)=>!i || x>roof[i-1][0] && z>roof[i-1][1]) &&
    offset===0 && base>=12 && w>=97 && w*door>=7 && end>=70 && end<80 &&
    veil.every(([h,x],i)=>x<pool && (!i || h>veil[i-1][0])) && Math.abs(veil.at(-1)![0]-y)<.5 &&
    Math.abs(veil.at(-1)![1]-r)<.2 && tracks[0]>=-4.4 && tracks[0]+3.8<tracks[1] && tracks[1]<=.5 && tracks[1]+1.9<v-r &&
    piers.every(x=>Math.abs(x)>pool+3 && Math.abs(x)<w) && banks.radius>pool+6 &&
    banks.radius+5*banks.pitch+3<w && banks.depth+5*banks.step+Math.abs(banks.offset)<end;
},'Invalid atrium roof, pool or guideway');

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
  origin:point,east:point,extent:bounds,detail:visibility,halls:z.array(hall).length(4),
  tower,atrium,apron,overlaps:z.array(wall).max(32),north:route,south:route,
  aisle:z.strictObject({front:size,rear:size,opening:size.min(6).max(9),rows:size.min(20),columns:size.min(20)}),
}).refine(({origin,east,east:{x,z},north,south,aisle,halls,atrium,apron,extent})=>{
  if (halls.length!==4 || !north.length || !south.length || atrium.roof.length!==23) return false;
  const [gallery]=halls, [u,v]=north[0], [a,b]=north.at(-1)!, [c,d]=south.at(-1)!;
  const pool=atrium.roof[0][2], back=gallery.v-gallery.depth,linkEnd=-atrium.roof[22][1];
  return x>0 && Math.abs(Math.hypot(x,z)-1)<=.00001 &&
    north.every(([u,v],i)=>!i || (u-north[i-1][0])*z+(v-north[i-1][1])*x>0) &&
    south.every(([u,v],i)=>!i || (u-south[i-1][0])*x-(v-south[i-1][1])*z>0) &&
    a===atrium.u && c===a && b<pool-atrium.pool && d>pool+atrium.pool &&
    north.every(([u,v])=>v<=b && Math.abs(u-gallery.u)<aisle.opening) && south.every(([,v])=>v>=d) &&
    gallery.feature==='gallery' && gallery.facing==='north' && gallery.u===0 &&
    v>back && v<gallery.v && Math.abs(u)<aisle.opening && apron.south<back && back-apron.south<=1 &&
    gallery.v<linkEnd && gallery.v>linkEnd-150 && atrium.columns.every(v=>v>gallery.v && v<linkEnd) &&
    extent.north<apron.north && extent.west< -apron.half && extent.east>apron.half &&
    new Set(halls.map(h=>h.feature)).size===4 && new Set([...halls.map(h=>h.place),atrium.place]).size===5 &&
    halls.every((h,i)=>h.id===i+1 && fits(h,origin,east) && (i===0 || h.facing!=='north' &&
      h.v+h.width<extent.south && h.v-h.width>extent.north && h.u-h.depth>extent.west && h.u+h.depth<extent.east &&
      h.depth>aisle.front+aisle.rear));
},'Invalid terminal, frontage or public aisle').transform(({tower,atrium,halls,overlaps,...frame})=>{
  const {outline:base,profile,...control}=tower,{outline:floor,...garden}=atrium;
  return {schema:1 as const,...frame,tower:{...control,...trace(base),
      profile:profile.map(([from,to,lo,hi,tint,glass])=>({from,to,lo,hi,tint,glass}))},atrium:{...garden,...trace(floor)},
    halls:halls.map(({openings,...h})=>({...h,openings:openings.map(o=>({...volume(o),first:o.first,last:o.last}))})),
    overlaps:overlaps.map(volume)};
});
