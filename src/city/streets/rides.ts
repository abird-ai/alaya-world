import {z} from 'zod';
import {slug} from '../../compiler.ts';
import {validCircuit} from './fleet.ts';
import {railService} from './rail-service.ts';

// Data budgets here; the matching client additionally checks platform fits,
// sight lines, track curvature and navigable water against the selected scene.
const coord=z.number().min(-40000).max(40000);
const pair=z.tuple([coord,coord]);
const point=z.strictObject({x:coord,z:coord});
const label=z.string().min(1).max(48).regex(/^[^\x00-\x1f\x7f]+$/);
const seconds=z.number().min(0).max(360);
const url=z.url({protocol:/^https$/}).max(256);
export const bayTour=z.strictObject({
  schema:z.literal(1),frame:slug,
  boarding:z.strictObject({place:slug,name:label,head:point,radius:z.number().min(1).max(17)}),
  path:z.array(point).min(4).max(64).refine(validCircuit),
  throttle:z.array(z.tuple([seconds.int(),z.number().min(0).max(1)])).min(3).max(32),
  sights:z.array(z.strictObject({from:seconds,to:seconds,target:z.tuple([coord,z.number().min(0).max(250),coord])})).min(1).max(16),
}).refine(({throttle:t,sights})=>t[0][0]===0&&t[0][1]===0&&t.at(-1)![1]===0&&t.some(s=>s[1]===1)&&
  t.every(([at],i)=>!i||at>t[i-1][0])&&sights.every(({from,to},i)=>
    (!i||from>=sights[i-1].to)&&to>=from+5&&to<=t.at(-1)![0]),'Invalid tour timing');

function sightWindow(min:number,max:number){
  const at=z.number().min(min).max(max);
  return z.tuple([at,at,at,at]).refine(t=>t.every((next,i)=>!i||next-t[i-1]>=.04-Number.EPSILON),'Invalid sight timing');
}
export const upperBay=z.strictObject({
  schema:z.literal(1),frame:z.literal('nyc/walk-v2'),
  service:z.union([z.literal(false),z.strictObject({
    seconds:z.int().min(60).max(120),libertyOutbound:sightWindow(.12,.5),
    libertyReturn:sightWindow(.4,.8),downtownReturn:sightWindow(.3,1),
  })]),
});

export const streetcar=z.strictObject({
  schema:z.literal(2),frame:z.string().max(100),units:z.literal('metres east,south'),service:z.unknown(),
  credit:label,source:url,snapshot:z.iso.datetime(),license:url,notice:url,check:url,
  relations:z.array(z.int().positive()).length(2),track:z.array(pair).min(100).max(1600),
  stops:z.array(z.strictObject({ref:z.string().regex(/^\d{5}$/),name:label,index:z.int().nonnegative(),
    head:pair,kph:z.number().min(10).max(48)})).min(4).max(80),
}).refine(({track,stops,service})=>!!railService(service,stops)&&
  stops.every(({index},i)=>index<track.length&&(i?index>stops[i-1].index:index===0)),'Invalid streetcar service');
