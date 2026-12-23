import {z} from 'zod';
import {slug} from '../../../compiler.ts';
import {angle,coordinate,index,label,size,visibility} from '../../shapes.ts';

const pair=z.tuple([coordinate,coordinate]),count=z.int().min(1).max(32);
const local=size.max(12),swatch=size.max(.5),fraction=size.lt(1);
const profile=z.tuple([coordinate,coordinate,local]).refine(([a,b])=>a<b,'Invalid span');
const planter=z.strictObject({
  length:local,width:local,inner:local,soil:local,bevel:local,palm:local,scale:local,wave:fraction,
  pitch:local,reach:count.max(8),slats:count.max(8),gap:fraction,
}).refine(p=>p.bevel<p.soil&&p.soil<p.width&&p.width<p.inner&&p.inner<p.length&&p.length<=4&&
  p.wave<p.scale&&p.reach*p.pitch<p.inner&&p.soil+p.gap*(p.slats-1)<p.width,'Invalid planter');
const shelter=z.strictObject({
  paving:z.strictObject({length:local,width:local,outer:local,band:z.tuple([fraction,fraction])}),
  column:z.strictObject({base:swatch,shaft:swatch,top:swatch,fork:local,brace:swatch,
    arms:z.array(z.tuple([local,local,local])).min(1).max(6)}),
  sail:z.strictObject({length:local,width:local,height:local,lift:local,flare:local,dip:local,
    segments:z.int().min(12).max(72),opening:fraction,seam:fraction,rim:fraction,cap:fraction,depth:swatch,
    minor:swatch,major:swatch,tie:swatch,pitch:count}),
  fan:z.strictObject({count:count.min(3),hub:swatch,lamp:swatch,root:swatch,shoulder:local,tip:local,
    sweep:swatch,chord:swatch,taper:swatch,height:local,twist:swatch}),
}).refine(({paving:p,column:c,sail:s,fan:f})=>
  p.outer>1&&p.band[0]>p.band[1]&&c.base>c.shaft&&c.shaft>=c.top&&c.arms.every(a=>a[2]>c.fork)&&
  s.opening<s.cap&&s.cap<s.seam&&s.seam<s.rim&&s.segments%s.pitch===0&&s.length<=9.6&&s.width<=6.9&&
  s.height+s.lift+s.flare-s.dip+s.depth<=6.57+1e-9&&s.height-s.lift+s.flare-s.dip>=4.7&&
  f.root<f.hub&&f.lamp<f.hub&&f.hub<f.shoulder&&f.shoulder<f.tip&&f.tip<=3.5&&
  f.height-f.twist>3.78&&f.height+f.twist<4.2,'Invalid canopy or rotor');
const wheel=z.strictObject({
  axles:pair,hub:local,sides:count.min(8),
  profile:z.array(z.tuple([z.number().min(0).max(.6),local])).length(5),
}).refine(w=>w.axles[0]<w.axles[1]&&w.profile[4][0]===0&&w.profile.every(([r,d],i,a)=>
  d<=1.25&&(!i||r<=a[i-1][0]&&d>=a[i-1][1])),'Invalid wheel profile');
const counter=z.strictObject({
  left:coordinate,right:coordinate,inner:local,outer:local,start:coordinate,pitch:local,row:local,tub:swatch,top:swatch,
}).refine(c=>c.left<c.start-c.tub&&c.start+c.pitch*6+c.tub<c.right&&c.pitch>2*c.tub&&
  c.inner<c.row-c.tub&&c.outer>c.row+c.tub&&c.top<c.tub,'Invalid serving counter');
const wafer=z.strictObject({
  x:coordinate,z:coordinate,base:swatch,rim:swatch,top:local,sides:count.min(8),steps:count.max(10),
  root:swatch,rise:swatch,wire:swatch,scoops:z.array(z.tuple([local,local])).length(3),
}).refine(w=>w.base<w.rim&&w.scoops.every(([y,r],i,a)=>y>(i?a[i-1][0]:w.top)&&
  y+r<=4.66&&w.x-r>=.29&&w.x+r<=1.35&&w.z-r>=-.21&&w.z+r<=.85),'Invalid cone mount');

const van=z.strictObject({
  u:size,v:size,angle,sign:label,stop:pair,mirror:slug,door:slug,hatch:slug,
  body:z.strictObject({length:local,width:local,sill:local,trim:z.array(local).length(4),
    roof:profile,cap:profile,eave:local,lip:local,height:local}),
  wheel,counter,wafer,
  awning:z.strictObject({left:coordinate,count,pitch:local,root:local,edge:local,high:local,low:local}),
}).refine(({body:b,stop:[x,z],wheel:w,awning:a,wafer:c,counter:t})=>
  b.length<=2.5&&b.width<=1.2&&b.trim.every((h,i,v)=>h>(i?v[i-1]:b.sill))&&
  b.trim[3]<b.eave&&b.eave<b.lip&&b.lip<b.height&&b.height<c.top&&
  Math.abs(x)<b.length&&z>t.outer&&w.axles.every(x=>Math.abs(x)+w.profile[0][0]<b.length)&&
  a.left>=-.9&&a.left+a.count*a.pitch<=2.28&&a.high>a.low&&a.high<=2.67&&a.low>=2.14&&
  a.root>=1&&a.root<a.edge&&a.edge<=1.89,'Invalid van or blocked serving side');

export const plaza=z.strictObject({
  name:label,direction:label,code:label,mast:size.min(5),low:size,high:size,tall:z.array(index).max(16),
  palms:z.array(index).max(64),range:visibility,detail:visibility,legs:z.array(pair).length(4),
  sails:z.array(pair).max(12),beds:z.array(z.tuple([size,size,z.int().min(-1).max(2)])).max(64),
  planter,shelter,van,
}).refine(p=>p.low>4&&p.high>=p.low&&p.detail<p.range&&p.legs.every(([x,z])=>
  Math.abs(x)>3.5&&Math.abs(x)<6&&Math.abs(z)>3.5&&Math.abs(z)<6),'Invalid plaza clearance');
