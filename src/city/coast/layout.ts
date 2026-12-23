import {z} from 'zod';
import {CourtError} from '../../compiler.ts';
import {moorings,readMarine} from './strand.ts';
import {checkClearings,readPark} from './park.ts';
import {pier} from '../../../packages/sdk/src/index.ts';
import {axis, color, coordinate, footprint, index, label, offsetsCm, point, pose, size, survey, trace, vicinity} from '../shapes.ts';

// Indices address the full SGC2 mainland ring, not a building or a clipped tile.
const station = z.int().min(0).max(65534);
const mark = point.extend({index: station});
const ordered = (a: number[]) => a.every((v,i) => !i || v > a[i-1]!);
export const beach = z.strictObject({
  from: mark, to: mark,
  reaches: z.array(z.array(station).min(2).max(3)).min(1).max(128),
}).refine(({from,to,reaches}) => from.index < to.index && from.x > to.x &&
  reaches.every((row,i) => ordered(row) && (!i || row[0]! >= reaches[i-1]!.at(-1)!)),
  'Invalid beach axis or overlapping reaches');
const anchorage = z.strictObject({
  frontage: z.array(station).min(2).max(128).refine(ordered, 'Unordered offshore stations'),
  channel: z.strictObject({start: mark, end: point, half: size}),
  sailboat: pose, east: coordinate, run: z.number().positive().max(20000),
  rows: z.array(z.strictObject({
    spacing: z.int().min(20).max(2000), depth: size, spread: size, sail: z.boolean(),
  })).max(12),
  ships: z.array(point).max(64),
}).refine(({run,rows}) => rows.reduce((n,row) => n+Math.ceil(run/row.spacing),0) <= 512, 'Too many moorings');

const arcade = z.strictObject({
  outline:survey(3,128),open:z.array(index).max(64).optional(),signs:z.array(z.tuple([index,size])).max(16),
  fronts:z.array(z.tuple([index,z.int().min(-64).max(64),z.int().min(0).max(255)])).max(128).optional(),
});
const hip = z.strictObject({
  a: index, b: index, width: size, from: z.number().min(0).max(1).default(0),
  to: z.number().min(0).max(1).default(1), hall: z.boolean().default(false),
});
const menu = z.array(label).min(1).max(32);
const source = z.strictObject({
  start:point, end:point, land:point.extend({count:z.int().min(3).max(65535)}),
  shore:z.strictObject({first:station,line:survey(3,2048)}), park:survey(3,2048), walk:survey(2,1024),
  beach:beach.safeExtend({inland:size.max(100),step:size.min(1).max(10),granite:z.array(color).min(1).max(16)}),
  anchorage, name:label, axis, lawn:vicinity, picnic:point,
  playground:z.union([
    vicinity.extend({axis,structure:z.unknown()}),
    vicinity.extend({axis,reach:size,swing:size,slides:z.tuple([size.max(6),size.max(6)])}),
  ]),
  planting:z.strictObject({grid:size.min(10),interval:size.min(8),lamp:size,shade:size,picnic:size,landscape:z.unknown().optional()}),
  furniture:z.unknown().optional(),arcades:z.unknown().optional(),marine:z.unknown().optional(),
  signs:z.array(z.strictObject({at:point,title:label,sub:label})).max(32),
  shelters:z.array(z.strictObject({outline:survey(3,128),center:point})).max(32),
  shade:z.array(point.extend({scale:size.min(.2).max(3)})).max(128),
  jetty:pier, joins:z.array(index).max(126).refine(ordered), rail:z.strictObject({end:point,half:size.max(4)}),
  lettering:z.strictObject({terrace:label,market:label,sub:label,cafes:menu,dishes:menu}),
  terraces:z.array(arcade.extend({height:size.min(4.16),roofs:z.array(z.tuple([index,index,size.min(4.32)])).max(32)})).max(32),
  markets:z.array(arcade.extend({roofs:z.array(hip).max(32)})).max(32),
});

type P = z.output<typeof point>;
const distance = (a:P,b:P) => Math.hypot(a.x-b.x,a.z-b.z);
const measured = (r:P[]) => ({foot:footprint(r),cm:offsetsCm(r)});

// Partition the measured fronts here. No window can re-tile an arcade
// from a shortened edge or move a nameboard to a neighbouring stall.
function frontage<T extends z.output<typeof arcade>>({outline:r,open,fronts,signs,...site}:T,terrace:boolean,authored:boolean) {
  if (authored) {
    if (!fronts || open) throw new CourtError('Expected authored arcade fronts');
    const bays=r.map(()=>0),starts=r.map(()=>0);
    for (const [edge,count,first] of fronts) {
      if (!count || edge>=r.length || bays[edge] || !terrace && count<0) throw new CourtError('Invalid arcade run');
      bays[edge]=count;starts[edge]=first;
    }
    return {...site,...measured(r),bays,starts,signs};
  }
  // Coast 2–3: retire pitch-based partitioning with the last open-edge source.
  if (!open || fronts) throw new CourtError('Missing arcade profile');
  const length = (i:number) => distance(r[i],r[(i+1)%r.length]);
  const half = terrace ? 3.4 : 4.35;
  if (new Set(open).size!==open.length || open.some(i => i>=r.length) ||
      signs.some(([i,x]) => i>=r.length || x<half || x+half>length(i))) throw new CourtError('Invalid arcade edge');
  const bays = r.map((_,i) => {
    const len=length(i), dining=open.includes(i);
    if (!dining && (!terrace || len<=9)) return 0;
    const jamb=(dining ? terrace ? 2.6 : 1.25 : .78)+.1;
    const n=Math.max(1,Math.round((len-2*jamb)/(terrace && dining ? 10 : 3.7)));
    if (n>64 || len-2*jamb<n) throw new CourtError('Invalid arcade width');
    return dining ? n : -n; // Recessed shop windows on the landward side.
  });
  return {...site,...measured(r),bays,signs};
}

export const coast = source.transform(({shore:{first,line},park,walk,terraces,markets,shelters,furniture,marine:profile,...data}) => {
  const {land,beach:{from,to,reaches,step},anchorage:{channel,frontage:stations},jetty,joins,playground:g,lawn}=data;
  const last=first+line.length-1, at=(i:number) => line[i-first];
  if (last>=land.count || [from,to,channel.start].some(p => !at(p.index) || distance(p,at(p.index))!==0) ||
      reaches.some(row => row[0]<first || row.at(-1)!>last) ||
      stations.some((i,j) => !at(i) || j>0 && at(i).x>=at(stations[j-1]).x) ||
      line.reduce((n,p,i) => n+(i ? Math.ceil(distance(p,line[i-1])/step) : 0),0)>8192)
    throw new CourtError('Invalid directed shoreline');
  if (joins.some(i => !i || i>=jetty.line.length-1) || distance(channel.end,jetty.cross[1])>1 ||
      distance(data.rail.end,jetty.cross[0])>3 || distance(jetty.line[0],channel.start)>channel.half)
    throw new CourtError('Invalid pier landing or channel');
  if ('reach' in g && g.radius<Math.max(8.8,Math.hypot(g.reach+1.6,g.swing)+.62) ||
      distance(lawn.center,g.center)<lawn.radius+g.radius ||
      shelters.some(s => distance(s.center,lawn.center)<lawn.radius+5.2))
    throw new CourtError('Invalid playground or lawn clearance');
  if (terraces.some(t => t.roofs.some(([a,b,y]) => a===b || Math.max(a,b)>=t.outline.length || y>t.height)) ||
      markets.some(m => !m.roofs.length ? m.outline.length!==4 :
        m.roofs.some(({a,b,from,to,hall,width}) => a===b || Math.max(a,b)>=m.outline.length ||
          from>=to || hall && (width<=8.9 || distance(m.outline[a],m.outline[b])*(to-from)<=8.9))))
    throw new CourtError('Invalid arcade roof');
  // Absence selects the original Coast 2 contract, never a partial Coast 3.
  let layout;
  if (furniture!==undefined) {
    try { layout=readPark(furniture,data,walk,shelters); }
    catch(e) { throw new CourtError(String(e)); }
  }
  const authored=data.arcades!==undefined;
  if (authored && !layout) throw new CourtError('Missing Coast 4 park layout');
  const grounds='structure' in g;
  if (grounds!==(data.planting.landscape!==undefined) || grounds && !authored)
    throw new CourtError('Incomplete Coast 5 grounds');
  if (profile!==undefined && !grounds) throw new CourtError('Incomplete Coast 6 grounds');
  let marine;
  try {
    if (grounds) checkClearings({...data,shelters},park,walk);
    if (profile!==undefined) {
      marine=readMarine(profile,data.beach.inland);
      moorings(data,marine,line,first,true);
    }
  } catch(e) { throw new CourtError(String(e)); }
  return {schema:marine ? 6 as const : grounds ? 5 as const : authored ? 4 as const : layout ? 3 as const : 2 as const,...data,furniture:layout,marine,jetty:{...jetty,walkHalf:jetty.half-.05,barHalf:jetty.head-.2},
    shore:{first,...trace(line)},walk:trace(walk),park:trace(park),
    shelters:shelters.map(({outline,center}) => ({center,...measured(outline)})),
    terraces:terraces.map(t => frontage(t,true,authored)),markets:markets.map(m => frontage(m,false,authored))};
});
