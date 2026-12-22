import {z} from 'zod';
import {color,label,point,size} from './city-shapes.ts';

const offset=z.number().min(-10).max(10),radius=size.max(5);
const steps=z.int().min(1).max(24),fraction=size.max(1),length=size.max(12);
const parts=z.array(z.strictObject({
  center:z.tuple([offset,offset,offset]),radii:z.tuple([radius,radius,radius]),color,
})).min(1).max(12);

const jet=z.strictObject({start:offset,height:size.max(10),reach:size.max(30),rise:offset,fall:size.max(20),
    water:color,spray:color,foam:color,nozzle:radius,flare:radius,pulse:fraction,lobes:steps,twist:size,
    drops:z.strictObject({count:z.int().min(1).max(128),start:fraction,run:fraction,cycle:z.int().min(1).max(64),
      width:radius,wave:radius,lift:radius,length:radius,depth:radius,fall:radius}),
    ripples:z.strictObject({count:steps.max(8),radius,width:radius,step:radius,base:offset,top:offset})});
const base={
  name:label,center:point,height:size,span:size,
};
const plinth=z.strictObject({radius,edge:color,top:color,level:offset,depth:radius});
const sculpture=z.strictObject({
  ...base,plinth,carving:z.unknown(),palette:z.record(z.string().regex(/^[a-z][a-z0-9]{0,31}$/),color),jet,
});
const stream=(j:z.output<typeof jet>)=>Math.abs(j.height+j.rise-j.fall)<.2&&j.nozzle>j.pulse&&
  j.drops.start+j.drops.run<=1&&j.ripples.width<j.ripples.step&&j.ripples.top>=j.ripples.base;

// Retire the fixed part inventory when no supported district uses it.
const legacy=z.strictObject({
  ...base,
  palette:z.strictObject({stone:color,shade:color,pearl:color,shadow:color,mane:color}),
  tail:parts,head:parts,cheeks:parts,jaw:parts,muzzle:parts,
  plinth:z.strictObject({radius,edge:color,top:color,waves:z.array(color).length(6),level:offset,depth:radius,
    swell:z.strictObject({radius,inset:fraction,squeeze:fraction,base:offset,rise:fraction,
      crest:fraction,lobes:steps,phase:fraction})}),
  body:z.strictObject({radius,bulge:radius,squeeze:fraction,lean:offset,start:offset,base:offset,height:length,
    scales:z.strictObject({rows:steps,columns:steps,curve:fraction,overlap:size.max(2),relief:fraction,lip:fraction})}),
  fin:z.strictObject({x:offset,sweep:offset,reach:length,taper:radius,z:offset,width:radius,
    curl:fraction,fold:fraction,y:offset,tilt:offset,height:length,cut:radius,sag:radius,
    ribs:steps.max(8),relief:fraction,rim:fraction}),
  mane:z.strictObject({near:steps,far:steps,start:offset,arc:radius,curl:radius,bow:radius,radius,flare:radius,
    tip:radius,ridge:fraction,front:fraction,back:fraction,chin:offset,lift:offset,neck:offset,slope:offset,
    ends:z.array(length).min(1).max(6),x:offset,squeeze:fraction,top:length,power:radius,skew:fraction}),
  brow:z.strictObject({x:offset,sweep:offset,bow:radius,z:offset,width:radius,y:offset,tilt:offset,lift:radius,arch:radius}),
  whiskers:z.strictObject({count:steps.max(8),radius:fraction,root:row(),tip:row()}),
  tooth:z.strictObject({x:offset,z:offset,tip:radius,root:radius,low:offset,high:offset}),
  jet,
}).refine(({jet:j,plinth:p,body:b,mane:m,fin:f,tooth:t})=>
  stream(j)&&p.swell.radius<=p.radius&&
  p.swell.radius>p.swell.inset*p.waves.length&&b.scales.columns>=4&&f.cut<f.height&&f.taper<f.reach&&
  m.near>=m.far&&m.front<m.back&&m.ends.every(y=>y<m.top)&&t.low<t.high,
  'Invalid carving, wave profile or jet landing');

export const fountain=z.union([sculpture.refine(s=>stream(s.jet),'Invalid jet landing'),legacy]);

function row(){return z.strictObject({x:offset,z:offset,y:offset,pitch:fraction});}
