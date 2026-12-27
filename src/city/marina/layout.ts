import {validCircuit} from '../streets/fleet.ts';
import {readFurnishing} from './garden.ts';
import {fountain} from './fountain.ts';
import {lowerWalk,park,pierEdge,quayside} from './quay/layout.ts';
import {shoppes} from './gallery.ts';
import {z} from 'zod';
import {courses,truss} from '../../../packages/sdk/src/index.ts';
import {barrage} from './canopies.ts';
import {helix} from './sweep.ts';
import {parkway} from './parkway.ts';
import {bayfront} from './ribbons.ts';
import {axis, bounds, clearings, color, coordinate, fade, foot, index, label, northSouth, outline, planting,
  point, segment, size, survey, surveyedWay, visibility, way} from '../shapes.ts';

const promontory = z.strictObject({apron: z.tuple([point,point]), lawn: point, sign: point});

const mark = point.extend({index});
const stretch = z.strictObject({first: index, last: index});
// Allow for subtraction roundoff at exact decimal clearances.
const separated = (left:number,right:number,gap:number) => right-left >= gap-2*Number.EPSILON;
const shelter = z.strictObject({
  schema:z.literal(1),covered:z.boolean(),
  benchX:z.array(coordinate.min(-1.45).max(1.45)).min(1).max(2)
    .refine(xs => xs.length<2 || separated(xs[0],xs[1],2.16),'Invalid shelter bench spacing'),
  rackX:z.array(coordinate.min(3).max(4.24)).max(3)
    .refine(xs => xs.every((x,i) => !i || separated(xs[i-1],x,.5)),'Invalid shelter rack spacing'),
}).refine(s => !s.rackX.length || separated(s.benchX.at(-1)!,s.rackX[0],1.8),'Insufficient bench to rack clearance');
const bank = z.strictObject({
  hip:z.boolean(),accent:z.union([color,z.enum(['jade','clay'])]),seat:coordinate,rows:z.int().min(2).max(6),
  canopy:z.number().min(0).max(1),palms:z.enum(['grove','all','mixed','none']),bed:size.max(16),bloom:z.array(color).min(1).max(2),
  shelter:shelter.exactOptional(),
}).refine(b => Math.abs(b.seat)>=4 && Math.abs(b.seat)<=20,'Invalid bench offset');
const shore = z.strictObject({
  water: foot, bounds, corner: mark, start: mark, end: mark, underpass: mark, flyer: z.tuple([mark,mark]),
  southApron: outline, eastApron: outline,
  edges: z.array(stretch.extend({bank: z.enum(['grass','stone','river'])})).max(64),
  canopy: z.array(stretch).max(64),
  courses:z.strictObject({stone:size.min(1),grass:size.min(1)}),
  spacing:z.strictObject({bench:size.min(20),first:size,gap:size,shelter:size.min(6),grove:size.min(8)}),
  styles:z.strictObject({east:bank,rhu:bank,stadium:bank,river:bank,promenade:bank}).refine(styles => {
    const banks = Object.values(styles);
    return banks.every(b => b.shelter) || banks.every(b => !b.shelter);
  },'Specify shelter profiles for all banks or none'),
  paths: z.array(z.strictObject({way, bank: z.enum(['east','rhu','stadium','river','promenade']),
    inland: z.union([z.literal(-1),z.literal(1)]), shade: z.array(coordinate).max(64)})).max(128),
}).refine(s => {
  const n = s.water.count;
  const marks = [s.corner,s.start,s.end,s.underpass,...s.flyer];
  return s.spacing.first<s.spacing.bench && s.spacing.gap<s.spacing.bench &&
    new Set(s.paths.map(p => p.way)).size===s.paths.length && marks.every(({index},i) => index < n && (!i || index > marks[i-1]!.index)) &&
    [s.edges,s.canopy].every(list => list.every(({first,last},i) => first > 0 && first < last && last+1 < n &&
      (!i || first >= list[i-1]!.last)));
}, 'Invalid shoreline order or range').refine(s => !s.styles.east.shelter ||
  s.paths.reduce((total,p) => total+p.shade.length,0)<=64 &&
  s.paths.every(p => new Set(p.shade).size===p.shade.length),'Too many or duplicate shoreline shade stations');

const row = segment.safeExtend({count: z.int().min(2).max(128)});
const sight = z.strictObject({name: label, center: point, height: size, span: size});
const riverfront = z.strictObject({
  skyline: sight, merlion: fountain, pavilion: sight, pier:pierEdge, park, apron: z.tuple([point,point,point]),
  steps: segment, palms: row,
});

const chance = z.number().min(0).max(1);
const spacing = size.min(2).max(40);
const sign = z.strictObject({text:label,sub:label});
const sands = z.strictObject({
  center: point, museum: point, apron: outline,
  planting: northSouth.safeExtend({east: coordinate, gap: northSouth, grove: coordinate})
    .refine(p => p.north < p.gap.north && p.gap.south < p.south, 'Invalid planting gap'),
  rows:z.array(surveyedWay).length(2).refine(rows=>rows.every(r=>r.kind==='pedestrian' && !r.grade && !r.flags),
    'Invalid pedestrian planting rows'),
  spacing:z.strictObject({palm:spacing,broad:spacing,setback:size.max(16),clear:size.max(16),separation:spacing}),
  boulevard:z.strictObject({count:z.int().min(2).max(64),start:size,pitch:spacing,inner:size,outer:size,
    gap:z.int().min(1).max(32)}).refine(b=>b.gap+2<b.count,'Missing boulevard planting'),
  shade: z.array(row).max(64),
});
const gardens = z.strictObject({
  center: point, grove: point, boundary: outline, court: point, sign: segment.safeExtend({front:sign,back:sign}),
  canopy:z.strictObject({range:visibility,bed:size,segments:z.int().min(12).max(96),
    spokes:z.int().min(12).max(60).multipleOf(3),roof:courses,frame:truss,
    planting:z.strictObject({radius:size,lift:size,reach:size,leaves:z.int().min(3).max(12)}),
    tree:z.strictObject({base:size,height:size,trunk:size,branch:size,fork:size,count:z.int().min(1).max(24),
      reach:size,mean:size,wave:size,radius:size,sides:z.int().min(3).max(24)}),
  }).refine(c=>c.bed>=3.9 && c.bed<4.64 && c.planting.radius<c.bed &&
    c.tree.fork>c.tree.base&&c.tree.fork<c.tree.height&&c.tree.mean-c.tree.wave>c.tree.fork,'Invalid annular canopy'),
  plaza:z.strictObject({range:visibility,radius:size,inlays:z.array(size).min(1).max(12),
    width:size,segments:z.int().min(12).max(96),floor:coordinate,ribbon:coordinate})
    .refine(p=>p.floor<p.ribbon&&p.ribbon<0&&p.inlays.every((r,i,a)=>r+p.width<p.radius &&
      (!i || r>a[i-1]+p.width)),'Invalid plaza inlays'),
  beds:z.strictObject({open:size,low:size,thin:chance,palm:chance,broad:chance,border:spacing,
    setback:size.max(10),detail:visibility,keepout:size}).refine(b=>b.keepout<b.open && b.open<b.low,'Invalid lawn'),
  planting, lowBefore: coordinate, clearings, furnishing:z.unknown().optional(),
});
export const kallang = z.strictObject({
  podium: survey(37), edge: index, origin: point, indoor: survey(37),
  upper: survey(18), stadium: survey(43), center: point,
}).refine(k => k.edge+1 < k.podium.length, 'Invalid riverside frontage');
export const circuit = z.array(point).refine(validCircuit,'Invalid boat circuit');
const lap = z.strictObject({path: circuit, speed: z.number().positive().max(12)});
const fleet = lap.extend({colors: z.array(color).min(1).max(16)});
const viewZone = fade.safeExtend({range: visibility}).refine(v => v.end <= v.range, 'Fade extends beyond view');
const skyline = northSouth.safeExtend({x: coordinate, start: coordinate, end: coordinate})
  .refine(s => s.north < s.start && s.start < s.end && s.end < s.south, 'Invalid skyline fade');
const originalWater = z.strictObject({
  launches: lap.extend({center: point, range: visibility, count: z.int().min(1).max(16)}).optional(),
  crews: fleet.optional(), dinghies: fleet.optional(),
  reflection: z.strictObject({center: point, normal: axis, skyline}),
  view: z.strictObject({
    bay: viewZone, basin: viewZone.safeExtend({bounds, clarity: fade}).refine(b => b.clarity.end <= b.range),
    sands: fade.safeExtend({center: point}), lawn: fade,
  }),
});

const water = z.union([z.strictObject({
  coverage:z.strictObject({bounds,range:visibility,bayRange:visibility}),
}),originalWater]);

export const waterfrontSurvey = z.strictObject({
  basin:survey(448),barrage,kallang,crossings:z.strictObject({barrage:survey(5),rhuBridge:survey(2)}),
});
export const marina = z.strictObject({
  water, parkway, helix, bayfront, promontory, shore, quay:quayside, terrace:lowerWalk, riverfront, shoppes, sands, gardens,
  boards: z.array(z.strictObject({base: point, face: axis, text: label})).max(64),
}).transform((data,ctx) => {
  const {gardens:g,shoppes:{bridge}}=data;
  try {
    const furnishing=g.furnishing===undefined ? undefined : readFurnishing(g.furnishing,g,bridge);
    return {...data,gardens:{...g,furnishing}};
  } catch(e) {
    ctx.addIssue({code:'custom',path:['gardens','furnishing'],message:String(e)});
    return z.NEVER;
  }
});

export function marinaFootprints({quay,shoppes:m}: z.infer<typeof marina>) {
  return [quay.museum.foot,m.shell,m.podium.foot,m.bridge.hall.foot];
}
