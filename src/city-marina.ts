import {shoppes} from './city-gallery.ts';
import {z} from 'zod';
import {barrage} from './city-canopies.ts';
import {helix} from './city-sweep.ts';
import {parkway} from './city-parkway.ts';
import {bayfront} from './city-ribbons.ts';
import {axis, bounds, clearings, color, coordinate, fade, foot, index, label, northSouth, outline, planting,
  point, segment, size, survey, visibility, way} from './city-shapes.ts';

const promontory = z.strictObject({apron: z.tuple([point,point]), lawn: point, sign: point});

const ring = (count: number) => foot.extend({count: z.literal(count)});
const mark = point.extend({index});
const stretch = z.strictObject({first: index, last: index});
const shore = z.strictObject({
  water: foot, bounds, corner: mark, start: mark, end: mark, underpass: mark, flyer: z.tuple([mark,mark]),
  olympicFrom: coordinate, southApron: outline, eastApron: outline,
  edges: z.array(stretch.extend({bank: z.enum(['grass','stone','river'])})).max(64),
  canopy: z.array(stretch).max(64),
  paths: z.array(z.strictObject({way, bank: z.enum(['east','rhu','stadium','river','promenade']),
    inland: z.union([z.literal(-1),z.literal(1)]), shade: z.array(coordinate).max(64)})).max(128),
}).refine(s => {
  const n = s.water.count;
  const marks = [s.corner,s.start,s.end,s.underpass,...s.flyer];
  return marks.every(({index},i) => index < n && (!i || index > marks[i-1]!.index)) &&
    [s.edges,s.canopy].every(list => list.every(({first,last},i) => first > 0 && first < last && last+1 < n &&
      (!i || first >= list[i-1]!.last)));
}, 'Invalid shoreline order or range');

const stations = z.array(size).max(64);
const stage = z.strictObject({u:size, v:z.number().min(-20).max(20), du:coordinate, dv:coordinate})
  .refine(s => Math.abs(Math.hypot(s.du,s.dv)-1) < .001, 'Expected a unit facing');
const terrace = z.strictObject({
  stages: z.tuple([stage,stage,stage]),
  origin: point, towards: point, bounds, start: size, end: size, ramp: size, width: size, tread: size.min(.2),
  steps: z.int().min(1).max(16), rise: size.max(.3), apronEnd: size,
  telescopes: z.array(z.strictObject({u: size, v: size})).max(32), seats: stations, beds: stations, lamps: stations,
}).refine(t => t.start+2*t.ramp < t.end && t.end <= Math.hypot(t.towards.x-t.origin.x,t.towards.z-t.origin.z) &&
  [t.apronEnd,...t.stages.map(s => s.u),...t.telescopes.map(s => s.u),...t.seats,...t.beds,...t.lamps].every(u => u >= t.start && u <= t.end),
  'Invalid terrace or station');
const row = segment.safeExtend({count: z.int().min(2).max(128)});
const sight = z.strictObject({name: label, center: point, height: size, span: size});
// Sculpture parts in local metres: along the jet, across the face, up.
const offset = z.number().min(-10).max(10), radius = size.max(5);
const parts = z.array(z.strictObject({
  center: z.tuple([offset,offset,offset]), radii: z.tuple([radius,radius,radius]), color,
})).min(1).max(12);
const fountain = sight.extend({
  palette: z.strictObject({stone: color, shade: color, pearl: color, shadow: color, mane: color}),
  plinth: z.strictObject({radius, edge: color, top: color, waves: z.array(color).length(6)}),
  tail: parts, head: parts, cheeks: parts, jaw: parts, muzzle: parts,
  jet: z.strictObject({start: offset, height: size.max(10), reach: size.max(30), rise: offset,
    fall: size.max(20), water: color, spray: color, foam: color}),
}).refine(({jet:j}) => Math.abs(j.height+j.rise-j.fall) < .2, 'Jet must reach the water');
const riverfront = z.strictObject({
  skyline: sight, merlion: fountain, pavilion: sight, pier: z.array(point).length(9), apron: z.tuple([point,point,point]),
  steps: segment, palms: row,
});

const sands = z.strictObject({
  center: point, museum: point, apron: outline,
  planting: northSouth.safeExtend({east: coordinate, gap: northSouth, grove: coordinate})
    .refine(p => p.north < p.gap.north && p.gap.south < p.south, 'Invalid planting gap'),
  shade: z.array(row).max(64),
});
const gardens = z.strictObject({
  center: point, grove: point, boundary: outline, court: point, sign: segment,
  planting, lowBefore: coordinate, clearings,
});
export const kallang = z.strictObject({
  podium: survey(37), edge: index, origin: point, indoor: survey(37),
  upper: survey(18), stadium: survey(43), center: point,
}).refine(k => k.edge+1 < k.podium.length, 'Invalid riverside frontage');
// Closed scenic laps in metres. The last control point joins the first.
export const circuit = z.array(point).min(4).max(64).refine(path => path.every((p,i) => {
  const q = path[(i+1)%path.length]!;
  const d = Math.hypot(p.x-q.x,p.z-q.z);
  return d >= 5 && d <= 500;
}), 'Invalid boat circuit');
const lap = z.strictObject({path: circuit, speed: z.number().positive().max(12)});
const fleet = lap.extend({colors: z.array(color).min(1).max(16)});
const viewZone = fade.safeExtend({range: visibility}).refine(v => v.end <= v.range, 'Fade extends beyond view');
const skyline = northSouth.safeExtend({x: coordinate, start: coordinate, end: coordinate})
  .refine(s => s.north < s.start && s.start < s.end && s.end < s.south, 'Invalid skyline fade');
const water = z.strictObject({
  launches: lap.extend({center: point, range: visibility, count: z.int().min(1).max(16)}),
  crews: fleet, dinghies: fleet,
  reflection: z.strictObject({center: point, normal: axis, skyline}),
  view: z.strictObject({
    bay: viewZone, basin: viewZone.safeExtend({bounds, clarity: fade}).refine(b => b.clarity.end <= b.range),
    sands: fade.safeExtend({center: point}), lawn: fade,
  }),
});

export const waterfrontSurvey = z.strictObject({
  barrage,kallang,crossings:z.strictObject({barrage:survey(5),rhuBridge:survey(2)}),
});
export const marina = z.strictObject({
  water, parkway, helix, bayfront, promontory, shore, designMuseum: ring(8), terrace, riverfront, shoppes, sands, gardens,
  boards: z.array(z.strictObject({base: point, face: axis, text: label})).max(64),
});

export function marinaFootprints({designMuseum,shoppes:m}: z.infer<typeof marina>) {
  return [designMuseum,m.shell,m.podium.foot,m.bridge.hall.foot];
}
