import {z} from 'zod';
import {deck as surface} from '../packages/sdk/src/index.ts';
import {anchored, axis, bounds, clearings, color, coordinate, eastWest, fade, foot, index, label, northSouth, outline, planting,
  point, rectangle, segment, size, validSegment, visibility, way} from './city-shapes.ts';

const carriageway = z.strictObject({
  start: coordinate, slip: coordinate, end: coordinate, ramp: z.strictObject({toe: coordinate, run: size}),
}).refine(p => p.start < p.slip && p.slip < p.end, 'Invalid approach');
const marks = z.array(coordinate).min(1).max(64);
const parkway = z.strictObject({
  center: point, range: visibility, reach: visibility, raisedNode: way, channel: marks, basin: marks, river: marks,
  turn: point, merdeka: eastWest, crest: coordinate, west: carriageway, east: carriageway, north: eastWest, south: eastWest,
});
const spiral = z.strictObject({length: size, inner: size, outer: size, axis: size, north: size, south: size})
  .refine(s => s.inner < s.outer && s.axis+.2 < s.outer && s.north+15 < s.south && s.south <= s.length, 'Invalid spiral');
const helix = z.strictObject({
  walk: z.strictObject({ends: z.tuple([point,point]), count: z.int(), margin: size, lip: size}),
  lookouts: z.strictObject({extend: size, inset: size}),
  clearance: z.strictObject({entry: size, exit: size, lift: size, opening: size, outer: size, inner: size}),
  center: point, deckHalf: size, viewHalf: size, spurLimit: coordinate, spiral,
  deck: bounds.safeExtend({ramp: size, height: size}), camera: eastWest, quay: outline, green: point,
}).refine(({deck,camera}) => deck.north+2*deck.ramp <= deck.south && camera.west <= deck.west && camera.east >= deck.east,
  'Invalid bridge deck')
  .refine(({spiral:s,clearance:c,lookouts:l}) => c.entry+c.exit < s.south-s.north &&
    c.inner < s.inner && l.inset < l.extend, 'Invalid viewing aperture')
  .transform(({walk,deck,deckHalf,...s},ctx) => {
    const {west,east,north,south,ramp,height} = deck;
    const result = surface.safeParse({...walk,id:'main-walk',contact:'shore',halfWidth:deckHalf,
      axis:{x:0,z:1},landing:0,profile:{kind:'raised',from:north,to:south,ramp,height}});
    if (!result.success) {
      ctx.addIssue({code:'custom',message:result.error.issues[0]!.message});
      return z.NEVER;
    }
    return {...s,west,east,walk:result.data};
  });
const bayfront = z.strictObject({road: northSouth, path: northSouth, crest: coordinate, bearings: marks, shoulders: marks})
  .refine(({road,path,crest,bearings,shoulders}) => {
    const cuts = [...bearings,...shoulders];
    return new Set(cuts).size === cuts.length &&
      [crest,...cuts].every(z => z > Math.max(road.north,path.north) && z < Math.min(road.south,path.south));
  }, 'Invalid Bayfront crossing');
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
  steps: segment, palms: row, hotel: anchored.extend({foot: ring(35), lamp: point}),
  flyer: rectangle, annex: foot, shops: ring(21),
  esplanade: z.array(foot).max(8),
});

const frame = segment.safeExtend({edge: index});
const elevated = point.extend({y: z.number().min(0).max(100)});
const vault = z.array(z.tuple([index,index])).min(2).max(64);
function spans(pairs: z.infer<typeof vault>, n: number) {
  return pairs.every(([a,b]) => a !== b && a < n && b < n);
}
// Four roof points, a descending walk, stairs and a level landing. Only the indoor crossing is unmapped.
export const gardenBridge = z.strictObject({
  hall: ring(6), groundFrom: coordinate, path: z.array(elevated).length(10), legs: z.array(way.nullable()).length(9),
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
const shoppes = z.strictObject({
  gallery,
  shell: foot, frame, podium: foot, oculus: foot, focus: point, bounds, court: bounds, flights: bounds, doors: bounds,
  south: index, expo: index, theatre: stretch.extend({cut: z.number().gt(0).lt(1)}), shared: z.array(index).max(32),
  shopsFrom: index, vaults: z.array(vault).max(16), bridge: gardenBridge,
}).refine(s => {
  const {first,last} = s.theatre, n = s.shell.count;
  const edges = [s.south,s.expo,s.frame.edge,...s.shared];
  return first < last && last < n && s.shopsFrom < n && new Set(edges).size === edges.length &&
    edges.every(i => i+1 < n && (i < first || i >= last)) && s.vaults.every(pairs => spans(pairs,n));
}, 'Invalid mall frontage or vault');
const entry = z.strictObject({foot, entry: index.min(1)}).refine(b => b.entry+1 < b.foot.count, 'Invalid vestibule');
const sands = z.strictObject({
  center: point, museum: point, apron: outline,
  planting: northSouth.safeExtend({east: coordinate, gap: northSouth, grove: coordinate})
    .refine(p => p.north < p.gap.north && p.gap.south < p.south, 'Invalid planting gap'),
  shade: z.array(row).max(64), quays: z.array(foot).max(32),
  sphere: entry.safeExtend({foot: ring(20)}),
  crystal: entry.safeExtend({center: point, crown: z.array(elevated.extend({index})).length(6), tip: elevated})
    .refine(c => c.crown.every(({index},i,a) => index < c.foot.count && (!i || index > a[i-1]!.index)), 'Invalid crown'),
  atrium: rectangle, halls: z.array(z.strictObject({foot, pairs: vault, height: size})
    .refine(h => spans(h.pairs,h.foot.count), 'Invalid hall vault')).max(16),
});
const conservatory = z.strictObject({foot, cut: index.min(2), height: size})
  .refine(c => c.cut+1 < c.foot.count, 'Invalid conservatory section');
const gardens = z.strictObject({
  center: point, grove: point, golden: z.array(z.strictObject({way,height:size})).length(3), boundary: outline,
  beds: z.array(z.array(foot).min(1).max(4)).length(15), skyway: z.strictObject({north: point, south: point}),
  court: point, sign: segment, dome: conservatory, cloud: conservatory, pavilions: z.array(foot).max(32),
  planting, lowBefore: coordinate, silverBefore: coordinate, clearings,
});
const kallang = z.strictObject({
  foot: ring(37), frame, origin: point, indoor: foot,
  upper: ring(18), stadium: anchored,
}).refine(k => k.frame.edge+1 < k.foot.count, 'Invalid riverside frontage');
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

export const marina = z.strictObject({
  water, parkway, helix, bayfront, promontory, shore, designMuseum: ring(8), terrace, riverfront, shoppes, sands, gardens,
  barrage: z.strictObject({lawn: ring(86), canopy: ring(30), gates: z.array(rectangle).max(32)}), kallang,
  boards: z.array(z.strictObject({base: point, face: axis, text: label})).max(64),
});

export function marinaFootprints({designMuseum,riverfront:r,shoppes:m,sands:s,gardens:g,barrage,kallang:k}: z.infer<typeof marina>) {
  return [designMuseum,r.hotel.foot,r.flyer,r.annex,r.shops,...r.esplanade,m.shell,m.podium,m.bridge.hall,
    ...s.quays,s.sphere.foot,s.crystal.foot,s.atrium,...s.halls.map(h => h.foot),
    ...g.beds.flat(),g.dome.foot,g.cloud.foot,...g.pavilions,barrage.lawn,barrage.canopy,...barrage.gates,
    k.foot,k.indoor,k.upper,k.stadium.foot];
}
