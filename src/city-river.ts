import {z} from 'zod';
import {CourtError,slug} from './court.ts';
import {color,index,point,size,survey,visibility} from './city-shapes.ts';
import {along,members} from './city-structures.ts';
import {drawing,frontageFrame,walls,type Fronts} from './city-fronts.ts';
import {folds} from './city-roof.ts';

const count = z.int().min(1).max(128),edges = z.array(index).max(64);
const mapped = {scale:1};
const mouldings = z.strictObject({
  long:size,ledges:z.array(z.tuple([size,size,size,z.enum(['limestone','granite','cream'])])).min(1).max(16),
  columns:z.strictObject({lo:size,hi:size,along:size,out:size,base:size,neck:size,near:count,far:count,
    plinth:z.strictObject({left:size,right:size,back:size,front:size,levels:z.array(size).min(1).max(4),depth:size}),
    rings:z.array(z.tuple([size,size,size])).max(8),teeth:z.strictObject({count,width:size,out:size,y:size,depth:size})}),
});
export const hotel = z.strictObject({
  outline:survey(35),roofDetails:z.strictObject({lantern:slug,dormer:slug,inset:size.max(10)}),
  center:point,lamp:point,height:size,detail:visibility,pitch:size,columnFrom:size,extra:edges,dormers:edges,signs:edges,
  roof:size,parapet:size,tiles:color,mouldings,
  courses:z.strictObject({apron:size,paving:color,ground:size,first:size,wall:color,eaves:size,inset:size,belt:size,
    attic:size,plaster:color,top:size,ledge:size,lid:size,slope:color,cap:color}),
});
export const flyer = z.strictObject({
  outline:survey(4),radius:size,hub:size,half:size,axle:size,spoke:size,brace:size,stance:size,spread:size,
  foot:size,cars:count.max(32),cabin:size,glass:color,
  frame:z.strictObject({shaft:size,leg:size,rim:size,diagonal:size,wire:size,sides:count.min(3).max(64),
    stretch:size,base:size,sill:size,top:size,lid:size}).refine(f=>f.sill<f.base && f.top<f.lid,'Invalid cabin courses'),
});
export const esplanade = z.strictObject({
  shells:z.tuple([survey(27),survey(24)]),base:size,rise:size,detail:visibility,near:count.min(3),far:count.min(3),
  lip:size,lift:size,wall:color,glass:color,shade:color,fold:color,bays:count,rows:count,
});

export function theatre({front,compose}:Fronts,{shells,bays,rows,...skin}:z.output<typeof esplanade>) {
  return shells.map((r,i)=>{
    const f = front(r,'riverfront',{kind:'pleats',...skin});
    if (f.skin.kind!=='pleats') throw new CourtError('Missing radial frame');
    const m = members();m.band(mapped,mapped,0,skin.base,skin.wall,'crystal',rows);
    return compose(f,[drawing(m.model('drum-'+i,r[0],f.foot)),folds(f.skin,bays)],{...f.skin.center,range:skin.detail});
  });
}

export function observation({front,cover}:Fronts,{outline:r,frame:t,...v}:z.output<typeof flyer>) {
  const f = front(r,'riverfront',{kind:'wheel',...v});
  const center = along(r[0],r[2],.5),{point:q,axis} = frontageFrame(r[1],r[2],center);
  const {radius,hub,half,axle,brace,spoke,spread,foot,stance,cars,cabin,glass} = v;
  const m = members(),y = (a:number)=>hub+radius*Math.sin(a);
  const rim = (a:number,offset:number)=>q(radius*Math.cos(a),offset);
  m.rod(q(0,-axle),hub,q(0,axle),hub,t.shaft,'slate');
  for (const side of [-1,1]) {
    for (const end of [-1,1]) m.rod(q(end*spread,side*stance),foot,q(0,side*brace),hub,t.leg,'cream');
    m.add({kind:'truss',center,axis,y:hub,count:cars*4,rods:[
      {a:[radius,side*half],b:[radius,side*half],advance:true,every:1,radius:t.rim,color:'cream'},
      {a:[radius,side*half],b:[radius,-side*half],advance:true,every:1,radius:t.diagonal,color:'slate'},
      {a:[0,side*spoke],b:[radius,side*half],advance:false,every:2,radius:t.wire,color:'slate'},
    ]});
  }
  for (let i=0;i<cars;i++) {
    const a = i*Math.PI/(cars/2),p = rim(a,0),h = y(a);
    const box = Array.from({length:t.sides},(_,j)=>{
      const angle = 2*Math.PI*j/t.sides,x = cabin*Math.cos(angle),z = cabin*Math.sin(angle);
      const d = (z*axis.x-x*axis.z)*t.stretch;
      return {x:p.x+x-axis.z*d,z:p.z+z+axis.x*d};
    });
    m.edge(box,h-t.sill,t.base-t.sill,'slate');m.band(box,box,h-t.sill,h+t.top,glass,'crystal');
    m.edge(box,h+t.lid,t.lid-t.top,'cream');m.slab(box,h+t.lid,'cream');
  }
  return cover(f,m.model('observation',center,f.foot));
}

export function portico({front,compose}:Fronts,{outline:r,lamp,height,roofDetails,mouldings:d,courses:c,...v}:z.output<typeof hotel>) {
  const f = front(r,'riverfront',{kind:'colonnade',lantern:lamp,...v},{height});
  if (f.skin.kind!=='colonnade') throw new CourtError('Missing column divisions');
  const {center,columns,bays,detail,tiles,signs,dormers} = f.skin;
  const inset = (distance:number)=>r.map(p=>frontageFrame(p,center).point(distance));
  const apron = members(),base = members(),cap = members();
  apron.slab(inset(-c.apron),-.021,c.paving);base.band(mapped,mapped,-.16,c.ground,'limestone','stone');
  const wall = walls(r,bays,
    {kind:'face',lo:c.ground,hi:c.first,color:c.wall,finish:'classic',rows:2},
    {kind:'face',lo:c.first,hi:c.eaves,color:'limestone',finish:'classic',rows:1},
    {kind:'ledges',long:d.long,items:d.ledges.map(([y,reach,depth,color])=>({y,reach,depth,color}))},
    {kind:'columns',edges:columns,color:'cream',trim:'limestone',...d.columns});
  const upper = inset(c.inset),roof = inset(v.roof),top = inset(v.parapet);
  cap.band(mapped,upper,c.eaves,c.belt,'cream');cap.band(upper,roof,c.belt,c.attic,tiles);
  cap.band(roof,roof,c.attic,c.top,c.plaster,'classic');cap.edge(roof,c.ledge,c.ledge-c.top,'cream');
  cap.slab(roof,c.ledge,'limestone');cap.band(roof,top,c.ledge,c.lid,c.slope);cap.slab(top,c.lid,c.cap);
  const labels = signs.flatMap(i=>{
    const j = (i+1)%r.length,a = roof[i],b = roof[j],m = members(),windows = members();
    const {point:q,length} = frontageFrame(a,b,along(a,b,.5)),half = Math.min(length*.48,15);
    m.face(q(-half,.55),q(half,.55),32.2,35.22,'cream','hotelSign',1);
    for (let k=1;k<6;k++) {
      const {point,ledge} = frontageFrame(a,b,along(upper[i],upper[j],k/6));
      windows.face(point(-1.06,-1.86),point(1.06,-1.86),27,29.12,'limestone','classic',1);
      ledge(windows,point(-1.22,-1.86),point(1.22,-1.86),29.34,.36,.23,'cream');
    }
    return [drawing(m.model('sign-'+i,a)),drawing(windows.model('row-'+i,a),'near')];
  });
  const points = dormers.map(i=>frontageFrame(r[i],center).point(roofDetails.inset));
  const mounts = points.length ? [{kind:'mount' as const,id:roofDetails.dormer,points}] : [];
  return compose(f,[drawing(apron.model('apron',center),'near'),drawing(base.model('portico',center,f.foot)),wall,
    drawing(cap.model('attic',center,f.foot)),...mounts,
    {kind:'mount',id:roofDetails.lantern,points:[lamp]},...labels],{...center,range:detail});
}
