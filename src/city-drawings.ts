import {z} from 'zod';
import {size,visibility} from './city-shapes.ts';

// Presentation dimensions, not contact, camera or navigation authority.
const tube=size.max(.5),unit=size.lt(1),span=size.max(32),count=z.int().min(1).max(64);
const offset=z.number().min(-32).max(32);
const pair=z.tuple([offset,offset]),triple=z.tuple([offset,offset,offset]);
const levels=z.array(span).min(1).max(12).refine(a=>a.every((h,i)=>!i||h>a[i-1]));

export const estuaryDrawings = z.strictObject({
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
