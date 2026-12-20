import {z} from 'zod';
import {CourtError} from './court.ts';
import type {Structure} from '../packages/sdk/src/index.ts';
import type {marina} from './city-marina.ts';
import {color,footprint,label,point,size} from './city-shapes.ts';
import {along,at,radial,members} from './city-structures.ts';

type P = z.output<typeof point>;
const offset = z.number().min(-200).max(200);
const pair = z.tuple([offset,offset]);
const planting = z.array(z.tuple([z.int().min(1).max(200),z.int().min(-200).max(200)])).max(48);
export const residence = z.strictObject({
  name:label,address:label,terrace:size.min(16),pitch:size.min(2),lower:z.int().min(1).max(40),
  garden:size.min(2),upper:z.int().min(1).max(20),blades:z.int().min(2).max(12),bladePitch:size,pool:color,hood:color,
  beds:z.array(z.strictObject({height:size.min(.3),points:z.array(pair).min(3).max(12)})).min(1).max(8),
  palms:planting,shade:planting,
}).refine(r => 7.41+(r.blades-1)*r.bladePitch<r.terrace,'Blades extend above the terrace');
const length = (a:P,b:P) => Math.hypot(b.x-a.x,b.z-a.z);
function bays(n:number) {
  if (n<1 || n>128) throw new CourtError('Invalid riverside bay count');
  return n;
}
const next = (r:P[],i:number) => r[(i+1)%r.length];

// One back-wall frame for the commercial frontage, tower, entrance and
// planting. The mapped podium remains the walking boundary at every level.
export function riverside({origin,edge,podium:r}:z.output<typeof marina>['kallang'],s:z.output<typeof residence>) {
  const a = r[edge+1],b = r[edge],d = length(a,b),u = {x:(b.x-a.x)/d,z:(b.z-a.z)/d},v = {x:-u.z,z:u.x};
  const shift = (q:P,w:P,k:number) => ({x:q.x+w.x*k,z:q.z+w.z*k});
  const pt = (x:number,z:number) => shift(shift(origin,u,x),v,z);
  const xyz = (x:number,z:number,y:number) => at(pt(x,z),y);
  const box = (l:number,h:number,n:number,f:number) => [pt(l,n),pt(h,n),pt(h,f),pt(l,f)];
  const {terrace,pitch} = s,pool = terrace+s.lower*pitch,upper = pool+s.garden,crown = upper+s.upper*pitch;
  const m = members(),mapped = {scale:1},foot = footprint(r);
  function palm(q:P,y:number,h:number) {
    m.rod(q,y,q,y+h,.09,'bronze');m.add({kind:'fan',center:q,y:y+h,radius:1.5,color:0x749332,sides:10});
  }
  function glass(base:P[],lo:number,hi:number,rows:number) {
    m.add({kind:'loft',base,lo,hi,rows,finish:'harbour',spacing:2.7,color:'silver'});
  }
  m.edge(mapped,.22,.38,'steel');
  for (const [i,a] of r.entries()) {
    const b = next(r,i),n = bays(Math.max(1,Math.round(length(a,b)/4)));
    m.face(a,b,.22,4.55,'white',i>=9 && i<16 ? 'reception' : i<25 ? 'exhibit' : 'shop',n);
    for (let j=0;j<n;j++) {
      const q = along(a,b,j/n);
      m.rod(q,0,q,4.77,.095,'steel');
    }
  }
  m.edge(mapped,4.94,.39,'white');m.slab(mapped,4.94,0xb4aa96);
  for (const a of r.slice(10,16)) {
    const post = shift(a,v,.1),lamp = shift(post,v,.14),l = shift(lamp,u,-.047),h = shift(lamp,u,.047);
    m.rod(post,.04,post,4.54,.13,'bronze');m.panel(l,h,h,l,1.64,0xffca71,true,3.28);
  }
  const center = pt(0,-18),planter = r.map(q => along(center,q,1.025));
  m.band(mapped,planter,4.59,4.72,'white');m.band(planter,planter,4.72,5.95,'silver','balcony');
  for (const [i,a] of planter.entries()) {
    if (i>=10 && i<15) continue;
    const b = next(planter,i),n = bays(Math.ceil(length(a,b)/.86));
    m.add({kind:'fringe',a,b,lo:5.95,hi:6.48,color:0xbfc973,center,scale:1.004,tint:0xbbcd6d,top:6.08,
      leaves:Array.from({length:n},(_,j) => [(j+.37+.25*Math.sin(i+j*11))/n,4.43+.75*Math.cos(j*5+i)])});
  }
  const annex = box(-17,17,-38,-20),garden = box(-17.3,17.3,-38.18,-20);
  glass(annex,4.94,12.8,2);m.slab(annex,12.8,'steel');
  for (let x=-16;x<16;x+=4) {
    m.face(pt(x,-38.2),pt(x+1.85,-38.2),12.8,terrace+.6,0xd9dc88,'foliage',1,3);
    m.rim(pt(x+1.85,-38.2),pt(x+2.16,-38.2),terrace+.6,6.5,'white');
  }
  m.band(garden,garden,12.8,terrace,'silver','crystal',3);m.slab(garden,terrace,0x7b904e);
  for (let x=-14;x<=14;x+=7) palm(pt(x,-36),terrace,2.35);

  // Cut the lobes once. The outer fold subsides towards the upper blade.
  const lobes = r.slice(1,26).flatMap((q,i,path) => [along(q,path[i-1]??q,.25),along(q,path[i+1]??q,.25)]);
  glass(box(-22,22,-24,-4),4.94,terrace,4);
  const pivot = pt(0,-15);
  for (let j=0;j<s.blades;j++) {
    const gain = 1-j/s.blades;
    const front = lobes.map((q,i) => {
      const t = i/(lobes.length-1),d = Math.sin(Math.PI*t),wave = Math.cos((t-.5)*12.24)*d;
      return at(along(pivot,q,1.01+.055*d+.052*gain*wave),7.41+j*s.bladePitch-gain*(wave*1.67+.2));
    });
    m.add({kind:'strip',front,back:{center:pivot,scale:.62},color:0xd8d5c6,trim:{depth:.27,color:'white'},
      light:{drop:.28,inset:.032,color:0xd28d4e}});
  }
  for (const sign of [-1,1]) for (const x of [7,17,26]) {
    const q = pt(x*sign,-7);m.rod(q,4.94,q,terrace,.45,'white');
  }
  const deck = [...lobes,pt(30,-24),pt(-30,-24)];
  m.slab(deck,terrace,0x918677);m.edge(deck,terrace,.46,'white');

  // Two floor variants per wing. Service galleries face away from the basin.
  const floors:NonNullable<Structure['floors']> = [];
  function storeys(base:number,count:number) {
    const top = base+pitch*count,slab = box(-26,26,-21,-3.56);
    glass(slab,base,top,count);m.slab(slab,top,'steel');
    for (const k of [-1,1]) {
      const q = (x:number,z:number) => pt(k*x,z);
      for (const x of [1.65,25.7]) {
        const pier = box(k*x,k*(x+.92),-21.35,-1.34);
        m.edge(pier,top,top-base,x>20 ? 'white' : 'steel');m.slab(pier,top,'silver');
      }
      m.face(q(16,-21.12),q(25.6,-21.12),base,top,'white','hotel',3,count);
      m.face(q(15.1,-21.2),q(16,-21.2),base,top,0xacc669,'foliage',1,count);
      for (const x of [3,7,11,14.8]) m.rim(q(x,-22),q(x+.26,-22),top,top-base,'silver');
      const galleries = [[q(27.8,-18),q(27.8,-8),q(26,-8),q(26,-18)],box(3*k,14.8*k,-22.5,-20.9)];
      const index = k<0 ? 0 : 2;
      if (base===terrace) for (const long of [false,true]) {
        const f = members(),z = long ? .56 : -1.79;
        const line = [q(2.6,-2.27),q(10,-2.27),q(13,z),q(21,z),q(25.7,-2.3)];
        for (let i=1;i<line.length;i++) {
          const a = line[i-1],b = line[i],depth = long ? -4.3 : -2;
          f.panel(a,b,shift(b,v,depth),shift(a,v,depth),-.18,long ? 0xe2d8c4 : 0x91928e);
          if (long) f.panel(a,b,shift(b,v,-.085),shift(a,v,-.085),-.34,0xffcb81,true);
          f.rim(a,b,0,long ? .32 : .23,'white');f.face(a,b,0,1.04,0xe2ebee,'balcony',Math.round(length(a,b)/2));
        }
        for (const g of galleries) {
          f.panel(g[0],g[1],g[2],g[3],-.19,'silver');
          for (const i of [0,1,3]) {
            const a = g[i],b = next(g,i);
            f.rim(a,b,0,.22,'white');f.face(a,b,0,1,0xd2dbdf,'balcony',i===0 ? 5 : 1);
          }
        }
        if (long) {
          f.face(q(17,.61),q(20,.61),.85,1.25,0xc7de90,'foliage',2);
          f.add({kind:'fan',center:q(18,.28),y:1.23,radius:.68,color:0x779c41,sides:7});
        }
        if (!f.parts.every(p => p.kind==='face' || p.kind==='rim' || p.kind==='panel' || p.kind==='fan'))
          throw new CourtError('Non-repeating gallery member');
        floors.push(f.parts);
      }
      const sequence = Array.from({length:count},(_,j) => index+((j+(k===1 ? 0 : 1))%3===0 ? 1 : 0));
      m.add({kind:'stack',base,pitch,sequence});
    }
  }
  storeys(terrace,s.lower);storeys(upper,s.upper);
  for (const k of [-1,1]) {
    for (const x of [2,23]) { const q = pt(k*x,-5);m.rod(q,pool,q,upper,.5,'white'); }
    for (const z of [-16,-11,-6]) palm(pt(28*k,z),terrace,3.25);
    for (const x of [14,19,23]) palm(pt(k*x,-2),pool,3.1);
    m.rim(pt(26.66*k,-21),pt(26.66*k,-18),crown,crown-terrace,0x3c505b);
  }
  glass(box(-13,13,-19,-8),pool,upper,1);
  for (const y of [pool,upper]) {
    const floor = box(-27,27,-22,-1);m.slab(floor,y,'white');m.edge(floor,y,.44,'silver');
  }
  m.add({kind:'cove',origin:xyz(0,-1,pool),axis:u,half:14,reach:6.5,drop:2.65,steps:9,
    ribs:8,radius:.064,color:'silver',tint:'steel'});
  m.slab(box(-14,14,-1,5.5),pool,s.pool);m.face(pt(-14,5.5),pt(14,5.5),pool,pool+.62,0x91bdcc,'balcony',12);
  glass(box(-23.7,23.7,-19,-4.65),crown,crown+5.7,1);
  const lid = Array.from({length:64},(_,i) => {
    const t = i*Math.PI/32,x = 27.8*Math.sin(t),c = Math.cos(t);
    return pt(x,-12+(13.4-1.78*Math.cos(x*.22))*Math.sign(c)*Math.abs(c)**.45);
  });
  m.slab(lid,crown+5.7,'white');m.edge(lid,crown+6,.32,'white');
  m.add({kind:'slab',base:lid,y:crown+5.66,inset:{center:pt(0,-12),amount:.045},color:0xffc17a,glow:true});
  m.slab([pt(-34,-12),pt(30,-6),pt(23,14),pt(9,15),pt(4,29),pt(-9,21),pt(-21,12),pt(-29,4)],-.019,0xc6bba4);
  m.slab([pt(-9,4),pt(10,4),pt(7,13),pt(-5,13)],-.017,0x968a78);
  m.slab([pt(-3,16),pt(5,16),pt(5,24),pt(3.6,28),pt(1.6,28),pt(-3,23)],-.015,0xb3aa97);
  const basin = box(-3.2,6.1,9.58,11.14),wall = box(-2.93,5.83,9.68,10.21);
  m.edge(basin,.24,.31,'steel');m.slab(basin,.24,0x458d92);m.edge(wall,1.67,1.44,'steel');m.slab(wall,1.67,'bronze');
  const sign = {a:pt(-2.92,10.24),b:pt(5.82,10.24),lo:.25,hi:1.66,text:s.name,sub:s.address};
  const posts = members(),hood = members(),beds = members();
  const supports = [-8,8].map(x => {
    const q = pt(x,3.64);
    posts.rod(q,0,pt(x*1.21,3.64),5.55,.24,'white');posts.rod(q,0,pt(x*.78,3.64),5.4,.15,'white');
    const vertex = radial(q,8);
    return {kind:3,ring:Array.from({length:8},(_,i) => vertex(.29,i)),height:5.55,scenery:true};
  });
  const front = Array.from({length:33},(_,i) => {
    const t = i/16-1;return xyz(t*13,12.5-7*t*t,5.9-.91*Math.cos(4.5*t));
  });
  hood.add({kind:'strip',front,back:front.map((_,i) => xyz((i-16)*13/16,0,5.28)),color:s.hood,
    trim:{depth:.21,color:'white'},light:{center:origin,drop:.23,inset:.023,color:0xffcb7a}});
  const planters = s.beds.map(({points,height}) => {
    const ring = points.map(([x,z]) => pt(x,z));
    beds.edge(ring,.22,.26,0x8c8071);beds.slab(ring,height,0x617936);
    for (const [i,a] of ring.entries()) {
      const b = next(ring,i),n = bays(Math.ceil(length(a,b)));
      beds.face(a,b,.22,height,0xd6dc94,'foliage',n);
      for (let j=0;j<n;j++) {
        const q = along(a,b,(j+.5)/n);
        beds.add({kind:'fan',center:q,y:height,radius:.58+.16*Math.sin(q.x),color:j%3 ? 0x83a944 : 0xb3bc46,sides:8});
      }
    }
    return {kind:3,ring,height,scenery:true};
  });
  const grove = [-1,1].flatMap(k => [
    ...s.palms.map(([x,z]) => ({...pt(k*x,z),height:8+x%5,form:1})),
    ...s.shade.map(([x,z]) => ({...pt(k*x,z+3*k),height:10+(x+z)%6,form:x%3 ? 0 : 2})),
  ]);
  const shade = {base:origin,face:v,box:[-13,4.7,0,13,6.8,13]};
  return {outline:r,foot,ceiling:crown+6,palette:'kallang',grove,
    fixtures:[{ring:basin,height:1.67,kind:3,scenery:true},...supports,...planters],
    sections:[{model:m.model('tower',origin,foot,floors),sign},{model:posts.model('supports',origin)},
      {model:hood.model('shade',origin),shade},{model:beds.model('beds',origin)}]};
}
