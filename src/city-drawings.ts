import {z} from 'zod';
import {size,visibility} from './city-shapes.ts';

// Presentation dimensions, not contact, camera or navigation authority.
const tube=size.max(.5),unit=size.lt(1),span=size.max(32),count=z.int().min(1).max(64);
const offset=z.number().min(-32).max(32);
const pair=z.tuple([offset,offset]),triple=z.tuple([offset,offset,offset]);
const levels=z.array(span).min(1).max(12).refine(a=>a.every((h,i)=>!i||h>a[i-1]));

export const estuaryDrawings = z.strictObject({
  escalator:z.strictObject({
    glass:span,top:span,rail:tube,tread:span,nosing:tube,edge:span,belt:tube,height:span,light:tube,
    depth:span,plant:span,trunk:tube,crown:span,
  }).refine(d=>
    d.tread<d.edge&&d.edge<=2&&d.glass<d.height&&d.height<=d.top&&d.top<=1.2&&d.light<d.belt,'Invalid escalator profile'),
  rainOculus:z.strictObject({
    door:span,transom:span,lip:unit,drain:tube,glass:span,top:span,post:tube,spoke:tube,inlet:tube,
    axis:tube,base:tube,depth:tube,curve:span,opening:unit,
  }).refine(d=>
    d.inlet<d.drain&&d.drain<d.lip&&d.glass<d.top&&d.spoke<d.post&&d.door+d.transom<=5.2,'Invalid rainOculus profile'),
  lobby:z.strictObject({
    basin:span,pool:span,inlay:span,centre:span,angle:tube,arc:tube,seat:span,back:span,pot:span,palm:span,
    trunk:tube,fronds:count.max(20),length:span,repeat:span.min(.5),soffit:tube,taper:tube,
  }).refine(d=>
    d.centre<d.inlay&&d.inlay<d.pool&&d.pool<d.basin&&d.basin<d.seat&&d.seat<d.back&&d.pot>d.trunk&&d.palm>4,'Invalid lobby profile'),
  canalDetails:z.strictObject({
    height:span,pitch:span.min(1),post:tube,cell:tube.min(.25),row:span,step:span,crown:span,beam:tube,
    hanger:tube,ceiling:span,shift:tube,base:offset,curve:tube,wave:span,wire:tube,drop:tube,variation:tube,
  }).refine(d=>
    d.height<=1.2&&d.step>d.shift&&d.ceiling>d.crown&&d.crown>=10&&d.base+32*d.curve+d.wave<d.crown&&
    d.variation<d.drop&&d.wire<d.hanger&&d.hanger<d.beam,'Invalid canalDetails profile'),
  balcony:z.strictObject({
    glass:span,outside:span,top:span,shoe:span,pitch:span.min(1),post:tube,collar:tube,shade:tube,tip:tube,
    wire:tube,drop:span,lip:tube,
  }).refine(d=>
    4.5<d.glass&&d.glass<d.outside&&1.02<d.shoe&&d.shoe<d.top&&d.top<=1.2&&
    d.wire<d.collar&&Math.max(d.tip,d.collar)<d.shade&&d.lip<d.drop,'Invalid balcony profile'),
  mallFront:z.strictObject({
    recess:span,cornice:span,lip:span,blades:count.max(10),pitch:span,offset:span,blade:tube,grip:tube,
    piping:tube,
  }).refine(d=>
    d.blade<d.pitch&&d.offset<d.recess&&d.recess<d.cornice,'Invalid mallFront profile'),
  pathTrim:z.strictObject({
    inset:tube,edge:tube,stripe:tube,verge:tube,root:tube,detail:visibility,joint:tube,timber:span,
    rail:tube,cap:tube,steel:span,bar:tube,grip:tube,post:tube,
  }).refine(d=>
    d.inset<d.edge&&d.rail<d.cap&&d.bar<d.grip&&d.timber>.53&&d.timber<=1.09&&d.steel>.9&&d.steel<=1.08,'Invalid pathTrim profile'),
  approach:z.strictObject({
    base:tube,depth:span,rail:tube,post:tube,height:span,
  }).refine(d=>
    d.base<d.depth&&d.rail<d.post&&d.height<=1.2,'Invalid approach profile'),
  shoreDetails:z.strictObject({
    range:visibility,coping:tube,detail:visibility,toe:span,radius:span,crown:unit,height:tube,pad:span,
    depth:span,eave:span,half:span,ridge:span,tip:span,rib:tube,high:span,low:span,flowers:visibility,
    foliage:span,stem:tube,petal:tube,
  }).refine(d=>
    d.detail<=d.range&&d.radius>.14&&d.height>.072&&d.eave<=4.32&&d.half<=2.73&&d.ridge<d.eave&&
    d.eave<d.pad&&d.half<d.depth&&4.37<d.tip&&d.tip<=4.76&&3.38<d.low&&d.low<d.high&&d.high<=4.22,'Invalid shoreDetails profile'),
  forecourt:z.strictObject({
    range:visibility,bed:span,curb:span,coping:tube,soil:tube,detail:visibility,shrubs:count.max(18),
    radius:span,spread:tube,tip:tube,height:span,
  }).refine(d=>
    d.detail<=d.range&&d.bed<d.curb&&d.soil<d.coping&&d.coping<d.height&&d.tip<d.spread&&d.radius+d.spread<1.24,'Invalid forecourt profile'),
  deckDetails:z.strictObject({
    range:visibility,length:span.min(.5),width:span.min(.5),edge:tube,pitch:span.min(1),lamp:span,
    detail:visibility,frame:tube,segments:count.min(8),spacing:tube,splay:tube,axis:span,slat:tube,
    back:tube,potted:tube,base:tube,stem:tube,shade:tube,glow:span,rim:span,cap:span,pennant:span,
    brace:tube,bottom:span,top:span,stripes:count.max(8),stripe:tube,
  }).refine(d=>
    d.detail<=d.range&&d.lamp<d.pitch&&d.stem<d.base&&d.base<d.shade&&d.glow>4.1&&d.glow<d.rim&&d.rim<d.cap&&
    d.bottom<2.53&&2.82+(d.stripes-1)*d.stripe<d.top&&d.top<3.84,'Invalid deckDetails profile'),
  seawall:z.strictObject({
    lawn:z.strictObject({range:visibility,edge:unit,paving:offset,fringe:offset,level:offset}),
    board:z.strictObject({range:visibility,post:tube,left:offset,right:offset,depth:tube,face:tube,base:span,top:span,inset:tube}),
    wall:z.strictObject({range:visibility,depth:span,height:offset,lines:z.array(offset).length(4),joint:span.min(.5),
      width:tube,steps:count.max(8),first:span,tread:span,rise:span,lip:span}),
    mast:z.strictObject({foot:tube,top:tube,offset:offset,span:span,reach:offset,shade:pair,width:pair,brace:tube,
      stay:tube,buoy:count,marker:tube}),
    trees:z.strictObject({range:visibility,detail:visibility,patch:visibility,flowers:visibility,
      scale:z.tuple([span,span,span]),mulch:span,roots:count.max(12)}),
    bed:z.strictObject({cap:pair,lip:pair,soil:pair,half:count.max(10),pitch:span,border:span,offset:span}),
  }).refine(({lawn:l,board:b,wall:w,mast:m,trees:t,bed:p})=>
    l.paving<l.fringe&&l.fringe<l.level&&l.level<0&&b.left<b.right&&b.face>b.depth&&b.base+2*b.inset<b.top&&
    w.lines.every((x,i,v)=>x<0&&(!i||x<v[i-1]))&&w.width<w.joint&&w.rise<=w.lip&&
    m.top<m.foot&&m.shade[1]<m.reach&&m.reach<m.shade[0]&&m.width.every(x=>x>0)&&
    Math.max(t.patch,t.flowers)<=t.detail&&t.detail<=t.range&&
    p.cap.every((x,i)=>x>p.lip[i]&&p.lip[i]>p.soil[i]&&p.soil[i]>0)&&p.half*p.pitch<p.soil[0]&&
    p.half*p.border<p.lip[0]&&p.offset<p.lip[1],'Invalid seawall, sign or planting profile'),
  boardwalk:z.strictObject({
    rail:z.strictObject({low:unit,post:span,radius:tube,levels,wire:tube,height:span,depth:tube,width:tube}),
    reflector:z.strictObject({every:count,width:tube,low:span,high:span}),
    apron:z.strictObject({south:offset,east:offset,step:unit,wall:span,curb:unit}),
    tiles:z.strictObject({min:span,range:visibility,buoy:span,start:span,pitch:span.min(1),length:span,width:span,
      lightEvery:count,light:span,edge:pair}),
    timber:z.strictObject({border:tube,inner:tube,depth:span,range:visibility,light:span,first:span,post:triple}),
    buoy:z.strictObject({height:span,radius:tube,hole:tube,outer:tube,inner:tube,segments:count.min(8),repeat:count,stripe:count}),
  }).refine(({rail:r,reflector:m,apron:a,tiles:t,timber:b,buoy:q})=>
    r.low<r.levels[0]&&r.levels.at(-1)!<r.post&&r.post<=r.height&&r.height<=1.13&&
    m.low<m.high&&m.high<=r.post&&a.step<a.curb&&a.east<0&&a.south<0&&
    t.buoy<t.min&&t.length<t.pitch&&t.light<t.length&&t.width<t.edge[0]&&t.edge[0]<t.edge[1]&&
    b.inner<b.border&&b.post[0]<b.post[1]&&b.post[1]<0&&b.post[2]>0&&
    q.hole<q.radius&&q.inner<q.outer&&q.segments%q.repeat===0&&q.stripe<q.repeat,
    'Invalid boardwalk rail, marker or life ring'),
});
