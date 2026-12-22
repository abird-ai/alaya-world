import {z} from 'zod';
import {atriumFrame,checkAtrium,checkEntry,doorCuts,readConcourse} from './concourse.ts';
import {barrel,barrelProfile,skylight} from './city-roof.ts';
import {gallery as arcade} from '../packages/sdk/src/index.ts';
import {bounds,color,coordinate,footprint,index,label,offsetsCm,point,segment,size,survey,validSegment,visibility,way} from './city-shapes.ts';

const frame = segment.safeExtend({edge: index});
const elevated = point.extend({y: z.number().min(0).max(100)});
const vault = z.array(z.tuple([index,index])).min(2).max(64);
function spans(pairs: z.infer<typeof vault>, n: number) {
  return pairs.every(([a,b]) => a !== b && a < n && b < n);
}
// Four roof points, a descending walk, stairs and a level landing. Only the indoor crossing is unmapped.
export const gardenBridge = z.strictObject({
  hall: survey(6), groundFrom: coordinate, path: z.array(elevated).length(10), legs: z.array(way.nullable()).length(9),
  approach: z.array(point).min(2).max(64), labels: z.tuple([coordinate,coordinate,coordinate]), captions: z.tuple([label,label,label]).optional(),
}).refine(({path,groundFrom,legs,approach,labels}) => {
  if (path.length !== 10 || groundFrom < path[5]!.x || groundFrom >= path[8]!.x) return false;
  return path.every(({x,y},i) => (!i || x > path[i-1]!.x && validSegment(path[i-1]!,path[i]!)) &&
    (i < 4 ? y === 16.5 : i < 8 ? y > 0 && y < path[i-1]!.y : y === 0)) &&
    legs.every((way,i) => (way === null) === (i === 2)) &&
    approach.every((p,i) => validSegment(i ? approach[i-1]! : path[9]!,p)) &&
    labels[0] < labels[1] && labels[1] < labels[2];
}, 'Invalid bridge profile or approach');
// Local metres along the frontage, then inland. Keep the same stations for
// tessellation, navigation and guided routes; a flight needs both landings.
const pair = z.tuple([coordinate,coordinate]);
const sections = z.array(pair).min(2).max(64)
  .refine(a => a.every(([l,r],i) => l < r && (!i || a[i-1]![1] < l)), 'Overlapping gallery spans');
const level = (height: number) => z.strictObject({height: z.literal(height), name: label, detail: label.optional(), arrival: label.optional()});
export const gallery = z.strictObject({
  title: label.optional(),
  levels: z.tuple([level(-11),level(-5.5),level(0),level(16.5)]),
  spine: z.array(pair).min(8).max(64), portals: sections.length(3), branches: sections.length(3),
  crossings: sections, escalators: z.array(coordinate).min(1).max(12), halls: z.tuple([pair,pair,pair]),
  lift: z.strictObject({station: coordinate, landing: coordinate, shaft: coordinate, left: coordinate,
    right: coordinate, front: coordinate, back: coordinate}),
}).refine(({spine,portals,branches,crossings,escalators,lift:w,halls}) => {
  if (spine.length < 8 || portals.length !== 3 || branches.length !== 3 || crossings.length < 2) return false;
  const first = spine[0]![0], last = spine.at(-1)![0];
  const [l,r] = branches[1]!;
  const bend = escalators.at(-1)!;
  // The standard car and the roof stair share this landing.
  const fits = (n: number, target: number) => Math.abs(n-target) < 1e-6;
  return spine.every(([s],i) => !i || s-spine[i-1]![0] >= 1) &&
    spine[1]![0] > first+5 && spine.at(-2)![0] < last-5 &&
    portals[2]![0] < bend && bend < portals[2]![1] &&
    [portals,branches,crossings].every(list => list.every(([a,b]) => first <= a && b <= last)) &&
    portals[1]![0] === -portals[1]![1] && portals[1]![1] > 21 &&
    crossings[0]![0] === first && crossings.at(-1)![1] === last &&
    escalators.every((s,i) => (!i || escalators[i-1]! < s) &&
      crossings.some(([,end],j) => end === s && crossings[j+1]?.[0] === s+14)) &&
    l === -9 && r === 9 && halls[1]?.[0] === 0 && halls[1]?.[1] === 18 &&
    l < w.left && w.right < -3.1 && fits(w.station-w.left,1.9) && fits(w.right-w.station,1.9) &&
    fits(w.shaft-w.front,1.8) && fits(w.back-w.shaft,1.9) &&
    11 < w.landing && w.landing+1 < w.front && w.front < 18 && w.front+1 < w.shaft && w.shaft+1 < w.back &&
    spine.some(([a,d],i) => portals[1]![0] < a && a <= -21 && (spine[i+1]?.[0] ?? a) >= 21 &&
      spine[i+1]![0] < portals[1]![1] && spine[i+1]![1] === d);
}, 'Invalid gallery profile, lift or landing');

const count = z.int().min(1).max(64);
const banner = z.tuple([label,label]);
const signs = z.strictObject({
  wings:z.tuple([banner,banner]),outbound:banner,lift:banner,street:banner,basement:banner,
  belts:z.tuple([label,label,label]),return:banner,exit:banner,descent:banner,crossing:banner,
});
const frontage = z.strictObject({
  range:visibility,detail:visibility,pitch:size.min(4),sill:size.min(5.5).max(7),rise:size.min(18).max(20),
  ribs:count.min(8),
});
const design = z.strictObject({
  vault:barrel.extend({base:z.literal(15),skylight}).refine(v=>v.skylight.edge*2<v.steps && v.base+v.rise<=500)
    .transform(({base,skylight,...profile})=>({...barrelProfile(base,profile),skylight})),
  front:z.union([frontage.extend({marquee:label}),frontage.extend({
    banks:count.max(6),central:count.max(4),wide:size,narrow:size,breakAt:size,marquee:label,
  })]),
  concourse:z.unknown().optional(),
  arcade:z.strictObject({
    range:visibility,detail:visibility,shopPitch:size,framePitch:size,vault:z.array(pair).min(5).max(32),
    tenants:z.array(z.enum(['boutique','design','salon','books','gallery','reception','cafe'])).min(1).max(64),
  }),
  canal:z.strictObject({drop:size.max(2),canvas:pair,boats:z.array(z.tuple([coordinate,coordinate,color,z.boolean()])).max(32)}),
  transfer:z.strictObject({
    names:z.tuple([label,label,label]),run:z.literal(14),apron:size.max(4),roofRun:z.literal(32),roofApron:z.literal(3),
    tread:size.min(.14).max(.21),lobby:z.array(pair).length(4),turn:coordinate,aisle:size,
    walk:z.array(pair).length(4),skylight:z.tuple([pair,pair]),
  }),signs,
}).refine(({arcade:a,front:f,transfer:t,concourse}) => {
  const v = a.vault;
  return f.range>=a.range && a.range>a.detail && f.detail<f.range && f.sill+f.rise>25 &&
    ('banks' in f ? concourse===undefined && f.narrow>.32 && f.wide>f.narrow && f.breakAt>2*f.wide+1 :
      concourse!==undefined) &&
    v[0][0]===0 && v[0][1]===14.6 && v.at(-1)![0]===11 && v.at(-1)![1]===6.8 &&
    v.every(([x,y],i) => !i || v[i-1][0]<x && v[i-1][1]>y) &&
    t.aisle>5 && t.aisle<10.5 && new Set(t.names).size===3;
},'Invalid gallery profile or flight identities');

const section = z.strictObject({
  half:z.literal(3),steps:count,post:size.min(1),grip:size.min(.5),plant:size.min(4),apron:size.max(3),
  interior:z.array(index.max(6)).max(7),planted:z.array(index.max(6)).max(7),
  grades:z.array(z.int().min(1).max(4).nullable()).length(9),
  signs:z.array(z.tuple([index.max(6),z.union([z.literal(1),z.literal(-1)]),size.lt(1),label])).max(7),
});
const atrium = z.strictObject({
  openings:z.tuple([index,index]),clear:count.min(3),rise:size,balconies:count.max(6),
  pool:size.max(12),sails:count.max(40),
}).refine(a => a.openings.every(k => k+a.clear<=12),'Invalid atrium opening');

function contact(outline:z.output<typeof point>[],height:number) {
  return {foot:footprint(outline),cm:offsetsCm(outline),height};
}

const bridge = gardenBridge.safeExtend({section,atrium,captions:z.tuple([label,label,label])})
  .transform(({legs,hall,section, ...bridge},ctx) => {
    const {grades,interior,planted,signs,...profile} = section;
    const {path} = bridge;
    const rise = path[7].y/profile.steps;
    if (rise<.12 || rise>.2 || grades.some((g,i) => (g===null)!==(legs[i]===null)) ||
        new Set(signs.map(([i]) => i)).size!==signs.length || !interior.includes(2) ||
        planted.some(i => interior.includes(i))) {
      ctx.addIssue({code:'custom',message:'Invalid bridge step, indoor span or grade'});
      return z.NEVER;
    }
    const spans = legs.map((way,i) => {
      const a = path[i],b = path[i+1],d = Math.hypot(b.x-a.x,b.z-a.z);
      const flight = i===7,landing = i===8;
      const sign = signs.find(([index]) => index===i);
      return {way,grade:grades[i],flight,landing,inside:interior.includes(i),
        posts:Math.ceil(d/(flight ? profile.grip : profile.post)),
        beds:planted.includes(i) ? Math.round(d/profile.plant) : 0,
        sign:sign && {side:sign[1],at:sign[2],text:sign[3]}};
    });
    const {steps,half,apron} = profile;
    return {...bridge,hall:contact(hall,18),outline:hall,spans,steps,half,apron};
  });

const same = (a:z.output<typeof point>,b:z.output<typeof point>) => a.x===b.x && a.z===b.z;
export const shoppes = z.strictObject({
  gallery:gallery.safeExtend({title:label}),design,bridge,
  shell:survey(65),frame,podium:survey(11),oculus:survey(76),focus:point,bounds,court:bounds,flights:bounds,doors:bounds,
  south:index,expo:index,theatre:z.strictObject({first:index,last:index,cut:size.lt(1)}),
  shared:z.array(index).max(32),shopsFrom:index,vaults:z.array(vault).max(16),
}).transform(({shell,podium,oculus,shared,shopsFrom,design,gallery,...mall},ctx) => {
  function fail(message:string) {
    ctx.addIssue({code:'custom',message});
    return z.NEVER;
  }
  const {theatre:{first,last,cut},frame,bridge:{outline,...bridge}} = mall,n = shell.length;
  if (shell.some((p,i) => !validSegment(p,shell[(i+1)%n])) ||
      gallery.halls.some(([x,z]) => Math.abs(x)>500 || Math.abs(z)>500))
    return fail('Excessive gallery edge or hall extent');
  const edges = [mall.south,mall.expo,frame.edge,...shared];
  if (first>=last || last>=n || shopsFrom>=n || new Set(edges).size!==edges.length ||
      edges.some(i => i+1>=n || i>=first && i<last) || !mall.vaults.every(p => spans(p,n)) ||
      !same(shell[frame.edge+1],frame.start) || !same(shell[frame.edge],frame.end) ||
      !shared.every(i => podium.some((p,j) => same(p,shell[i+1]) && same(podium[(j+1)%podium.length],shell[i]))))
    return fail('Invalid gallery frontage, shared edge or vault');

  const {transfer:t,arcade:a,canal:c,front} = design;
  const {levels,title,halls,lift,...layout} = gallery;
  const result = arcade.safeParse({...layout,run:t.run,apron:t.apron,canvas:c.canvas,framePitch:a.framePitch,shopPitch:a.shopPitch});
  if (!result.success) return fail(result.error.issues[0].message);
  const plan = result.data;
  if (c.boats.some(([s,t]) => !t || Math.abs(t)>3 || !plan.infill.some(r => r.wet && r.a<=s-3.4 && r.b>=s+3.4)))
    return fail('Boat outside a straight canal reach');
  const lobby = plan.spine.findIndex(([s]) => s>lift.station);
  const depth = plan.spine[lobby][1];
  let concourse;
  if (design.concourse!==undefined) {
    try {
      concourse=readConcourse(design.concourse,{lift,turn:t.turn,frames:plan.frames.length,vault:a.vault}).model;
      const {doors,court}=concourse;
      const length=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
      for(const side of ['south','expo'] as const){
        const i=mall[side];
        doorCuts(doors[side],length(shell[i],shell[i+1]),side);
      }
      const p=shell[first],q=shell[first+1];
      doorCuts(doors.theatre,length({x:p.x+(q.x-p.x)*cut,z:p.z+(q.z-p.z)*cut},shell[last]),'theatre');
      const wing=Math.hypot(plan.portals[1][1]-21,depth-12);
      for(const side of ['northWing','southWing'] as const)doorCuts(doors[side],wing,side);
      checkEntry(doorCuts(doors.central,16,'central'),t.lobby,depth);
      checkAtrium(atriumFrame(outline,court.windows),bridge);
    } catch(error) { return fail((error as Error).message); }
  }
  // Express the first mapped node in the frontage frame. The approach
  // must overlap the roof landing and enclose the start of the deck.
  const {start:p,end:q} = frame,dx = q.x-p.x,dz = q.z-p.z,w = Math.hypot(dx,dz);
  const east = bridge.path[0].x-(p.x+q.x)/2,south = bridge.path[0].z-(p.z+q.z)/2;
  const along = (east*dx+south*dz)/w,inland = (south*dx-east*dz)/w;
  const [[l,a0],[m,b0],[u,b1],[r,a1]] = t.walk;
  if (lift.right>=t.turn || t.turn>=-2.5 || t.lobby.at(-1)![0]!==0 ||
      t.lobby.at(-1)![1]+t.roofApron!==halls[1][1] ||
      t.skylight.some(([x,z],i) => x!==plan.branches[1][i] || z!==depth+34.5) ||
      l>=-1 || r<=1 || a0!==a1 || a0<depth+50 || a0>depth+54.5 || b0!==b1 ||
      m>=along-.5 || u<=along+.5 || b0<inland || b0>inland+bridge.half ||
      bridge.path[0].y!==levels[3].height) return fail('Disconnected roof or lift landing');
  const flight = (i:number) => ({
    id:t.names[i],lo:levels[i].height,hi:levels[i+1].height,
    steps:Math.round((levels[i+1].height-levels[i].height)/t.tread),
  });
  const flights = [flight(2),flight(1),flight(0)];
  const faces = [];
  for (let i=0;i<n;i++) {
    if (edges.includes(i) || i>first && i<last) continue;
    const a = shell[i],b = shell[(i+1)%n];
    const length = Math.hypot(b.x-a.x,b.z-a.z)*(i===first ? cut : 1);
    const glass = i<shopsFrom || length<4;
    faces.push({edge:i,glass,count:glass ? Math.ceil(length/2.4) : Math.max(1,Math.round(length/front.pitch))});
  }
  const {shopPitch,framePitch,...arc} = a;
  const {canvas,drop} = c;
  const boats = c.boats.map(([station,offset,paint,awning]) => ({station,offset,paint,awning}));
  const {pitch,...entry} = front;
  const {names,run,apron,tread,...transfer} = t;
  return {...mall,bridge,shell:footprint(shell),cm:offsetsCm(shell),podium:contact(podium,0),oculus:contact(oculus,0),faces,
    gallery:{...plan,title,levels,halls,lift,lobby,flights},transfer,
    design:{front:entry,concourse,vault:design.vault,signs:design.signs,arcade:arc,canal:{drop,boats,center:(canvas[0]+canvas[1])/2}}};
});
