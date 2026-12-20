import {z} from 'zod';
import {point, tiers} from '../packages/sdk/src/index.ts';
import {way} from './city-shapes.ts';

const facade = z.strictObject({way, center: point, tiers})
  .transform(({tiers,...site}) => ({...site,layers:tiers}));
export const facades = z.array(facade).max(128).transform((list,ctx) => {
  if (new Set(list.map(m => m.way)).size !== list.length ||
      list.reduce((n,m) => n+m.layers.length,0) > 512)
    ctx.addIssue({code:'custom', message:'Duplicate or excessive facade selection'});
  return list;
});
