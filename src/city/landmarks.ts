import {z} from 'zod';
import {CourtError} from '../compiler.ts';
import {drawing,mappedDrawing} from './perimeter.ts';
import {skylineModels} from './skyline.ts';
import {anchored,angle,color,foot,matchSurveys,point,size,trace,visibility,wall,way} from './shapes.ts';
import type {Binding} from './structures.ts';

const model = z.strictObject({way, center: point});
const mapped = model.extend({foot});
export const rotated = mapped.extend({angle});
const odd = z.int().min(1).max(41).refine(n => n%2 === 1, 'Expected an odd count');
const pyramid = rotated.extend({
  base: size, shoulder: size, tip: size, arcade: size, crown: size, height: size,
  levels: z.int().min(1).max(120), bays: z.int().min(1).max(48),
  wings: z.strictObject({offset: size, width: size, depth: size, base: size, top: size}),
}).refine(t => t.tip < t.shoulder && t.shoulder < t.base && t.arcade < t.wings.base &&
  t.wings.base < t.wings.top && t.wings.top <= t.crown && t.crown < t.height, 'Invalid pyramid profile');
const flute = z.strictObject({base: size, top: size, fromHeight: size, toHeight: size, radius: size, color})
  .refine(f => f.fromHeight < f.toHeight, 'Inverted flute');
const lookout = mapped.extend({
  pedestal: z.strictObject({radius: size, height: size}), shaft: z.strictObject({base: size, top: size, height: size}),
  flutes: z.tuple([flute,flute]),
  cornice: z.strictObject({radius: size, depth: size, heights: z.array(size).min(1).max(16)}),
  lantern: z.strictObject({radius: size, width: size, depth: size, base: size, top: size, spring: size, arch: size}),
  cap: z.strictObject({radius: size, base: size, height: size}),
}).refine(({pedestal,shaft,lantern:l,cap,cornice,flutes}) =>
  pedestal.height < shaft.height && shaft.height === l.base && l.base < l.spring && l.spring < l.arch &&
  l.arch < l.top && l.top <= cap.base && cap.base < cap.height && flutes.every(f => f.toHeight <= cap.height) &&
  cornice.heights.every((y,i,a) => y <= cap.base && (!i || a[i-1]!+cornice.depth <= y)), 'Invalid lookout profile');
export const profiles = z.strictObject({
  pyramid, lookout, rotunda: mapped.extend({radius: size, columns: z.int().min(4).max(32)}),
  clock: rotated.extend({height: size.min(73), bays: odd, pitch: size, depth: size.min(8)}),
  glasshouse: rotated.extend({bays: odd.max(13), pitch: size, rise: size}),
  tapered: mapped.extend({fritAbove: size, ribRange: visibility,
    sections: z.array(z.tuple([size, z.number().positive().max(2)])).min(1).max(32)}),
  hall: anchored.extend({angle, height: size.min(93), portico:z.strictObject({columns:odd, pitch:size, offset:size})}),
  radio: anchored.extend({braces: z.int().min(1).max(12), antenna: z.strictObject({count:z.int().min(1).max(16),pitch:size}),
    shaft: z.array(z.tuple([z.number().min(0).max(500),size,size,size])).min(1).max(16)}),
});

export function validProfiles(s:z.output<typeof profiles>){
  return s.tapered.sections.every(([y],i,a) => !i || y > a[i-1]![0]) &&
    s.radio.shaft.every(([lo,hi],i,a) => lo < hi && (!i || lo === a[i-1]![1]));
}

const mappedWall=wall.extend({way:way.optional()});
export const localHeights=z.strictObject({
  schema:z.literal(1),walls:z.array(mappedWall.extend({localHeight:size})
    .transform(({outline,...row})=>({...trace(outline),...row}))).min(1).max(32),
});

const outline=mappedWall.extend({height:size.optional(),localHeight:size.optional(),whole:z.literal(true).optional()})
  .refine(w=>w.height===undefined||w.localHeight===undefined,'Conflicting landmark heights')
  .transform(({outline,...row})=>({...trace(outline),...row}));
export const landmarks=z.strictObject({
  schema:z.literal(1),walls:z.array(outline).min(1).max(32),
  profiles:profiles.refine(validProfiles,'Invalid skyline').optional(),
  buildings:z.array(drawing).min(1).max(32).optional(),
});

type Survey=Omit<z.output<typeof outline>,'foot'|'way'>&{schema:1};
export type SurveyedBinding=Binding&{survey?:Survey};

// Lower recipes first, then authored buildings, independently of survey order.
// Keep the directed outline with its model, not in the crossing inventory.
export function landmarkModels({profiles,walls,buildings}:z.output<typeof landmarks>):SurveyedBinding[]{
  const models=profiles?skylineModels(profiles):[];
  for(const b of buildings??[])models.push(mappedDrawing(b,walls));
  matchSurveys(walls,models.map(b=>b.model.foot!));
  return models.map(b=>{
    const {x,z,count}=b.model.foot!;
    const {foot,way,...survey}=walls.find(({foot:f})=>f.x===x&&f.z===z&&f.count===count)!;
    if(way!==b.way)throw new CourtError('Mismatched landmark way');
    return {...b,survey:{schema:1,...survey}};
  });
}
