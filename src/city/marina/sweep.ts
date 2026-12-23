import {z} from 'zod';
import {deck,sweep} from '../../../packages/sdk/src/index.ts';
import {bounds,color,eastWest,index,outline,point,size,validSegment,visibility,way} from '../shapes.ts';

const spiral = z.strictObject({
  length:size, inner:size, outer:size, axis:size, tube:size, hoop:size,
  pairs:z.int().min(3).max(8), frames:z.array(z.int().min(2).max(96).multipleOf(2)).min(2).max(17),
  turn:z.int().min(4).max(64), ease:z.number().min(0).lt(1), spread:size,
  returns:z.strictObject({outer:size,inner:size}),
  portal:z.strictObject({rake:size.max(2),run:size,lift:size,compression:z.number().min(0).lt(1),flare:size,opening:size,blend:size}),
});
const lattice = z.strictObject({beam:size,foot:size,tie:size,rib:size,link:size,diagonal:size,strut:size,
  reach:size,gap:size,keepout:size,headroom:size});
const screens = z.strictObject({start:z.int().min(1).max(128),pitch:z.int().min(4).max(32),radii:z.tuple([size,size]),
  angle:size.max(1),lean:size.max(1),color});
const pier = z.strictObject({radius:size,spread:size,base:size,reach:size,main:size,cross:size,color});
const rails = z.strictObject({from:size,to:size,height:size,pitch:size.min(.5),radius:size,post:size,glass:color});
const floor = z.strictObject({thickness:size,surface:color,border:color,platform:color,
  inlay:z.strictObject({from:size,endGap:size,pitch:size.min(1),size,inset:size})});
const lookouts = z.strictObject({extend:size,inset:size,radius:size,halfWidth:size,
  arms:z.array(z.strictObject({way,index,end:point})).min(1).max(16)});
const clearance = z.strictObject({entry:size,exit:size,lift:size,opening:size,outer:size,inner:size});

// One turn between successive openings. Ease the rotation around each
// platform joint, not at uniform distances along the projected axis.
function windings(s:z.output<typeof spiral>,stations:number[],begin:number,half:number) {
  const tau = 2*Math.PI,pitch = tau/s.pairs,steps = 4;
  const ends = [begin,...stations,begin+s.length], samples:number[][] = [];
  let frame = -s.frames[0];
  for (const [bay,count] of s.frames.entries()) {
    for (let i=bay ? 1 : 0;i<=count*steps;i++) {
      const t = i/steps, station = ends[bay]+(ends[bay+1]-ends[bay])*t/count;
      const d = !bay ? t-count : bay===stations.length || t<count/2 ? t : t-count;
      samples.push([station,(frame+t-s.ease*d*Math.exp(-d*d/s.spread))*tau/s.turn]);
    }
    frame += count;
  }
  const strands = Array.from({length:2*s.pairs},(_,i) => {
    const outer = i<s.pairs;
    return {angle:i*pitch,turn:outer ? 1 : -1,radius:outer ? s.outer : s.inner,
      shoulder:half+(outer ? s.returns.outer : s.returns.inner)};
  });
  return {steps,samples,strands,tube:s.tube,hoop:s.hoop,portal:s.portal};
}

// Two local profiles shared by all panels. Each diagonal advances one
// half-frame, so a corner lands on the same section as its supporting rib.
function panels(s:z.output<typeof screens>,count:number) {
  const shapes = s.radii.map((r,i) => Array.from({length:7},(_,j) => Array.from({length:7},(_,k) => {
    const a = (j-k)*s.angle+(i ? -1 : 1)*(j+k-6)*s.lean;
    return {x:r*Math.sin(a),h:r*Math.cos(a)};
  })));
  const mounts = [];
  for (let i=s.start;i+6<count;i+=s.pitch) mounts.push({frame:i,shape:mounts.length%2});
  return {shapes,mounts,color:s.color};
}

export const helix = z.strictObject({
  walk:z.strictObject({margin:size,lip:size}),spine:z.array(point).min(3).max(256),
  deck:bounds.safeExtend({ramp:size,height:size}),deckHalf:size,camera:eastWest,
  center:point,detail:visibility,quay:outline,green:point,
  approach:z.strictObject({range:visibility,width:size.max(40),rails:z.array(size.max(2)).min(1).max(8),
    pitch:size.min(1),pad:size.max(40),rings:z.array(size).max(8)}).refine(a=>
      a.rails.every((y,i,r)=>!i || y>r[i-1]) && a.rings.every((r,i,v)=>r+.28<a.pad && (!i || r>v[i-1]+.28)),
      'Invalid approach rails or paving'),
  lookouts,clearance,spiral,rails,floor,lattice,screens,pier,
}).transform((source,ctx) => {
  const {deck:grade,deckHalf,spine,lookouts:l,clearance:c,spiral:s,rails,floor,camera,walk,center,quay,green,
    detail,screens,lattice,pier} = source;
  const fail = (field:string,message:string) => {
    ctx.addIssue({code:'custom',path:[field],message});
    return z.NEVER;
  };
  const {west,east,north,south,ramp,height} = grade;
  if (camera.west>west || camera.east<east || spine.some((p,i) => i && p.z<=spine[i-1].z))
    return fail('spine','Invalid bridge alignment');
  const support = deck.safeParse({...walk,id:'main-walk',contact:'shore',halfWidth:deckHalf,axis:{x:0,z:1},landing:0,
    count:spine.length,ends:[spine[0],spine.at(-1)],profile:{kind:'raised',from:north,to:south,ramp,height}});
  if (!support.success) return fail('walk',support.error.issues[0].message);
  if (l.inset>=l.extend || new Set(l.arms.map(a => a.way)).size!==l.arms.length ||
    l.arms.some(({index,end}) => !spine[index] || !validSegment(spine[index],end) || end.x>=spine[index].x))
    return fail('lookouts','Expected distinct bay-facing arms');
  const {from,to,...rail} = rails;
  const path = sweep.safeParse({deck:support.data.id,spine,rail:{from,to},step:3.2,
    platform:{side:-1,halfWidth:l.halfWidth,inset:l.inset,radius:l.radius,arms:l.arms.map(({index,end}) => {
      const a = spine[index];
      return {index,depth:Math.hypot(a.x-end.x,a.z-end.z)+l.extend};
    })}});
  if (!path.success) return fail('lookouts',path.error.issues[0].message);
  const {views,chain} = path.data,length = chain.at(-1)!,begin = (length-s.length)/2;
  const stations = views.map(v => chain[v.index]);
  const count = s.frames.reduce((a,b) => a+b,0);
  if (s.frames.length!==views.length+1 || s.frames.slice(1,-1).some(n => n!==s.turn) ||
    count>192 || count*s.pairs>768 || begin<0 || begin>=stations[0] || begin+s.length<=stations.at(-1)! ||
    s.inner<=deckHalf || s.inner+2*s.tube>=s.outer || s.axis+.2>=s.outer || s.returns.outer<=s.returns.inner ||
    screens.radii.some(r => r>=s.inner) || screens.start+6>=count)
    return fail('spiral','Unmatched winding intervals, radius or work budget');
  if (c.entry+c.exit>=to-from || c.inner>=s.inner || c.opening<=lattice.headroom ||
    s.portal.opening<=c.opening || s.portal.lift-.2*(1-s.portal.compression)<c.lift ||
    views.some(({a,b}) => Math.hypot(a.x-b.x,a.z-b.z)<=deckHalf+l.inset || a.z<=north || a.z>=south))
    return fail('clearance','Invalid portal or viewing aperture');
  const {inlay,...surface} = floor;
  if (inlay.size+inlay.inset>=deckHalf || inlay.size>=inlay.pitch || inlay.size>=inlay.endGap ||
    inlay.from>=length-inlay.endGap || rails.height<=.18 || floor.thickness<=.02 ||
    stations.some(t => t<pier.reach || t+pier.reach>length))
    return fail('floor','Invalid deck trim');
  const marks = [];
  for (let t=inlay.from;t<length-inlay.endGap;t+=inlay.pitch) marks.push(t);
  return {west,east,center,quay,green,approach:source.approach,walk:support.data,arms:l.arms,
    sweep:{...path.data,begin,inner:s.inner,outer:s.outer,axis:s.axis,length:s.length,clearance:c,camera},
    finish:{detail,rail,surface,marks,inlay:{x:-deckHalf+inlay.inset,size:inlay.size},pier,lattice,
      winding:windings(s,stations,begin,deckHalf),screens:panels(screens,count)}};
});
