import {z} from 'zod';
import {CourtError} from './court.ts';
import {axis, coordinate, foot, index, label, point, pose, size, vicinity} from './city-shapes.ts';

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
  parkland: pose, east: coordinate, run: z.number().positive().max(20000),
  rows: z.array(z.strictObject({
    spacing: z.int().min(20).max(2000), depth: size, spread: size, sail: z.boolean(),
  })).max(12),
  ships: z.array(point).max(64),
}).refine(({run,rows}) => rows.reduce((n,row) => n+Math.ceil(run/row.spacing),0) <= 512, 'Too many moorings');

const arcade = z.strictObject({
  foot, open: z.array(index).max(64), signs: z.array(z.tuple([index,size])).max(16),
});
const hip = z.strictObject({
  a: index, b: index, width: size, from: z.number().min(0).max(1).default(0),
  to: z.number().min(0).max(1).default(1), hall: z.boolean().default(false),
});
export const coast = z.strictObject({
  start: point, end: point, land: point.extend({count: z.int().min(3).max(65535)}), park: foot,
  beach, anchorage, name: label, axis, lawn: vicinity, playground: vicinity.extend({axis}), picnic: point,
  signs: z.array(z.strictObject({at: point, title: label, sub: label})).max(32),
  shelters: z.array(z.strictObject({foot, center: point})).max(32),
  shade: z.array(point.extend({scale: size.min(.2).max(3)})).max(128),
  jetty: z.strictObject({
    half: size.min(2).max(8), head: size.min(3).max(12), reach: size.max(60),
    rods: z.array(coordinate).max(32),
  }).refine(j => j.reach > j.half && j.rods.every(z => Math.abs(z) < j.reach), 'Invalid fishing deck'),
  terraces: z.array(arcade.extend({height: size.min(4.16), roofs: z.array(z.tuple([index,index,size.min(4.32)])).max(32)})).max(32),
  markets: z.array(arcade.extend({roofs: z.array(hip).max(32)})).max(32),
}).refine(({land, beach:{from,to,reaches}, anchorage:{channel,frontage}}) =>
  from.index < land.count && to.index < land.count && channel.start.index < land.count &&
  frontage.at(-1)! < land.count && reaches.every(row => row.at(-1)! < land.count),
  'Shoreline station outside mainland ring');

export function coastFootprints({terraces,markets,shelters}: z.infer<typeof coast>) {
  const arcades = [...terraces,...markets];
  for (const {foot,open,signs} of arcades) {
    if (open.some(i => i >= foot.count) || signs.some(([i]) => i >= foot.count)) throw new CourtError('Invalid arcade edge');
  }
  if (terraces.some(t => t.roofs.some(([a,b,y]) => a === b || Math.max(a,b) >= t.foot.count || y > t.height)) ||
    markets.some(m => m.roofs.length === 0 ? m.foot.count !== 4 :
      m.roofs.some(({a,b,from,to,hall,width}) => a === b || Math.max(a,b) >= m.foot.count || from >= to || hall && width <= 8.9)))
    throw new CourtError('Invalid arcade roof');
  return [...arcades,...shelters].map(s => s.foot);
}
