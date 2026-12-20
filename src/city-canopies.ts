import {z} from 'zod';
import {canopy} from '../packages/sdk/src/index.ts';
import {color,coordinate,index,rectangle,size} from './city-shapes.ts';

const paint = z.union([color,z.enum(['white','steel'])]);
const roof = (count:number) => z.strictObject({
  outline:z.array(z.tuple([coordinate,coordinate])).length(count),
  height:size,surface:paint,bearings:z.array(index).min(1).max(64),radius:size,capital:size,
});
const section = z.strictObject({
  depth:size,lining:paint,fascia:z.array(z.strictObject({drop:z.number().nonnegative(),color:paint})).min(1).max(8),
  sides:z.int(),base:coordinate,plinth:z.strictObject({top:size,color:paint}),neck:size,shaft:paint,
}).refine(s => s.fascia.at(-1)?.drop===0,'Fascia must meet roof');
const gallery = z.strictObject({
  first:index,last:index,bend:index,setback:size,inset:size,half:size,pitch:size,glass:paint,
  sills:z.array(z.strictObject({top:size,depth:size,color:paint})).min(1).max(8),
}).refine(g => g.first<=g.bend && g.bend<g.last && g.last<86,'Invalid gallery range');
const rail = z.strictObject({
  first:index,last:index,pitch:size,height:size,depth:size,color:paint,lift:size,radius:size,post:paint,
});

export const barrage = z.strictObject({
  section,lawn:roof(86),canopy:roof(30),gallery,rail,gates:z.array(rectangle).max(32),
}).transform(({section:s,lawn,canopy:shade,gallery,rail,gates},ctx) => {
  const roofs = [];
  for (const roof of [lawn,shade]) {
    const {height,surface,bearings:at,radius,capital} = roof;
    const outline = roof.outline.map(([x,z]) => ({x,z}));
    // Recess the gallery inside the curve, away from the waterfront path.
    const {first,last,bend,setback,inset,...wall} = gallery;
    const screen = roof===lawn ? {...wall,path:outline.slice(first,last+1).map(({x,z},i) =>
      ({x:x-Math.min(setback,Math.max(0,first+i-bend)),z:z+inset}))} : undefined;
    const result = canopy.safeParse({
      outline,surface,lining:s.lining,soffit:height-s.depth,
      fascia:s.fascia.map(({drop,color}) => ({top:height-drop,color})),
      columns:{at,sides:s.sides,radius,capital,base:s.base,plinth:s.plinth,neck:height-s.neck,color:s.shaft},
      screen,rail:roof===lawn ? rail : undefined,
    });
    if (!result.success) {
      const issue = result.error.issues[0];
      ctx.addIssue({code:'custom',path:[roof===lawn ? 'lawn' : 'canopy',...issue.path],message:issue.message});
      return z.NEVER;
    }
    roofs.push({foot:{...outline[0],count:outline.length},...result.data});
  }
  return {roofs,gates};
});
