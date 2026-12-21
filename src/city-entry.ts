import {z} from 'zod';
import {color,label,point,size,visibility} from './city-shapes.ts';
import {drawing,frontageFrame,type Fronts} from './city-fronts.ts';
import {at,members} from './city-structures.ts';

const count = z.int().min(1).max(128);
export const entry = z.strictObject({
  title:label,detail:visibility,height:size,slope:size,lifts:z.array(size).max(8),
  panes:count,steps:count,lights:count,approach:z.tuple([size,size]),
  wing:z.strictObject({wall:color,louvre:color,first:size,spacing:size.min(.1),count:count.max(32),out:size,depth:size}),
  blade:z.strictObject({overhang:size,half:size,depth:size,edge:color,lights:color}),
  floor:z.strictObject({apron:color,tile:color,warning:color,path:color}),
  lift:z.strictObject({wall:color,door:color,light:color}),
  stairs:z.strictObject({screens:z.array(size).length(3),runs:z.array(size).length(2),light:color,edge:color}),
});
type P = z.output<typeof point>;

export function entrance({front,compose}:Fronts,r:P[],{wing,blade,floor,lift,stairs,...v}:z.output<typeof entry>) {
  const f = front(r,'linkMall',{kind:'entry',...v}),origin = r[4];
  const {axis,length,point} = frontageFrame(r[5],origin,origin),width = frontageFrame(origin,r[3]).length;
  const q = (d:number,x:number) => point(-d,x),h = (d:number) => v.height-v.slope*d;
  const rect = (a:number,b:number,l:number,u:number) => [q(a,l),q(a,u),q(b,u),q(b,l)];
  const core = [r[0],r[1],r[2],q(length,width),r[6],r[7]],base = members();
  base.edge(core,.42,.54,'steel');base.band(core,core,.42,3.42,wing.wall,'crystal');
  base.edge(core,3.66,.24,'silver');base.slab(core,3.66,'silver');
  const vents = members();
  for (const [i,a] of core.entries()) {
    const edge = frontageFrame(a,core[(i+1)%core.length]);
    for (let j=0;j<wing.count;j++) vents.rim(edge.point(0,wing.out),edge.point(edge.length,wing.out),
      wing.first+wing.spacing*j,wing.depth,wing.louvre);
  }
  const cover = members(),start = -blade.overhang,end = length+.48;
  function roof(m:ReturnType<typeof members>,l:number,u:number,y:number,color:string|number,glow=false) {
    const [a,b,c,d] = rect(start,end,l,u);
    m.panel(a,b,c,d,h(start)+y,color,glow,h(end)+y);
  }
  const l = -blade.half,u = width+blade.half;
  roof(cover,l,u,blade.depth,'silver');roof(cover,l,u,0,'steel');
  for (const d of [start,end]) cover.rim(q(d,l),q(d,u),h(d)+blade.depth,blade.depth,'white');
  for (const x of [l,u]) cover.add({kind:'rim',a:at(q(start,x),h(start)+blade.depth),b:at(q(end,x),h(end)+blade.depth),
    depth:blade.depth,color:'white'});

  const near = members(),far = members();
  for (const x of [0,width]) {
    const a = q(0,x),b = q(length,x);
    const sheet = {kind:'sheet' as const,a:at(a,.26),b:at(b,.26),c:at(b,h(length)),d:at(a,h(0)),color:'glass'};
    for (const m of [near,far]) m.rim(a,b,.26,.39,'steel');
    far.add({...sheet,finish:'crystal',bays:v.panes-1,rows:2});
    roof(near,x-.12,x+.12,-.02,blade.edge,true);near.add({...sheet,glaze:true});
    for (let j=0;j<=v.panes;j++) {
      const d = j*length/v.panes,p = q(d,x);
      near.rod(p,.25,p,h(d),j%3 ? .043 : .095,'silver');
      if (!(j%3)) near.rod(p,h(d)-.14,q(d,width/2),h(d)-.14,.085,'white');
    }
    for (const y of [1.05,2.97]) near.rod(a,y,b,y,.04,'silver');
    near.rod(a,h(0)-.22,b,h(length)-.22,.14,'white');
  }
  for (const m of [near,far]) m.face(q(length,0),q(length,width),-.12,h(length),'glass','crystal',4,2);
  far.face(origin,r[3],-.1,h(0),'glass','crystal',4,2);

  // Scenic recess only. The single approach stays outside the surveyed wall.
  near.slab(rect(-5.7,0,-3,width+2),-.009,floor.apron);near.slab([origin,r[3],q(length,width),r[5]],.014,floor.tile);
  const [a,b,c,d] = rect(0,-.62,.54,width-.54);
  near.add({kind:'tactile',a,b,c,d,y:.021,color:floor.warning});
  for (let i=-2;i<=2;i++) {
    const x = width/2+i*.088;
    near.panel(q(-.62,x),q(-.62,x+.052),q(-4.86,x+.052),q(-4.86,x),.018,floor.path);
  }
  for (const d of v.lifts) {
    const box = rect(d,d+2.8,1.28,4.26);
    near.edge(box,.24,.23,'ink');near.band(box,box,.24,3.21,lift.wall,'crystal');
    near.edge(box,3.47,.26,'silver');near.slab(box,3.47,'steel');
    near.rim(q(d-.05,1.59),q(d-.05,3.95),2.69,2.67,'ink');
    for (const x of [1.71,2.8]) near.rim(q(d-.07,x),q(d-.07,x+1.04),2.5,2.48,lift.door);
    const a = q(d-.06,2.42),b = q(d-.06,3.12);
    near.panel(a,b,b,a,2.92,lift.light,true,3.03);
  }
  for (const x of [.18,width-.18]) {
    const a = q(.23,x),b = q(5.62,x);
    near.rim(a,b,.76,.76,'steel');near.panel(a,b,b,a,.7,stairs.light,true,.75);near.rod(a,.83,b,.83,.042,'silver');
  }
  for (const x of stairs.screens) {
    const p = q(.12,x),mid = q(1.5,x);
    for (const [a,b,y] of [[p,mid,1.04],[mid,q(4.65,x),.08]] as const) {
      near.add({kind:'sheet',a:at(a,.02),b:at(b,.02),c:at(b,y),d:at(a,1.04),color:'glass',glaze:true});
      near.rod(a,1.06,b,y+.02,.076,'ink');near.rod(a,.89,b,y-.06,.042,'silver');
    }
    near.rod(p,.03,p,1.05,.087,'silver');
  }
  for (const x of stairs.runs) for (let i=0;i<v.steps;i++) {
    const d = .16+i*.28;
    near.panel(q(d,x),q(d,x+1.81),q(d+.27,x+1.81),q(d+.27,x),.03,i<5 ? 'steel' : 'ink');
    for (const z of [x,x+1.76]) near.panel(q(d,z),q(d+.27,z),q(d+.27,z+.048),q(d,z+.048),.04,stairs.edge);
  }
  for (let i=0;i<v.lights;i++) {
    const d = .68+i*1.94;
    near.panel(q(d,.43),q(d,width-.43),q(d+.1,width-.43),q(d+.1,.43),h(d)-.055,blade.lights,true);
  }
  near.add({kind:'face',a:origin,b:r[3],lo:3.04,hi:h(0),color:'glass',finish:'frit',bays:4,rows:2,glaze:true});
  for (const x of [.23,width-.23]) near.rod(q(0,x),0,q(0,x),h(0),.16,'white');
  for (const x of [.74,width-.74]) near.rod(q(-.62,x),4.17,q(-.62,x),h(-.62),.038,'steel');
  const fascia = rect(-.71,-.48,.22,width-.22);
  near.edge(fascia,4.3,1.31,'ink');near.slab(fascia,2.99,'ink');
  const left = q(2.4,-.14),right = q(7.6,-.14),back = [left,right,q(7.6,0),q(2.4,0)],sign = members();
  sign.slab(back,4.41,'ink');sign.slab(back,3.11,'ink');sign.rim(q(2.4,-.11),q(7.6,-.11),4.41,1.3,'ink');
  return compose(f,[drawing(base.model('wing',origin)),drawing(vents.model('vents',origin),'near'),
    drawing(cover.model('blade',origin)),drawing(far.model('shell',origin),'far'),drawing(near.model('recess',origin),'near'),
    {kind:'sign',lod:'near',text:v.title,a:q(-.73,width-.26),b:q(-.73,.26),lo:3.04,hi:4.26},
    {kind:'sign',lod:'near',text:v.title,a:left,b:right,lo:3.12,hi:4.4},drawing(sign.model('back',origin),'near'),
    {kind:'stop',lod:'near',point:q(-v.approach[0],v.approach[1]),yaw:Math.atan2(-axis.x,-axis.z)}],
  {...origin,range:v.detail});
}
