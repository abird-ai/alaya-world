import {z} from 'zod';
import {pack} from './compile.ts';
import {registered, slug} from '../compiler.ts';
import {check, distance, identity, mapDigest, node, perimeter, projectLayer, round, way} from './singapore.ts';

const colour = z.string().regex(/^#[a-fA-F0-9]{6}$/).transform(s => parseInt(s.slice(1), 16));
const coord = z.number().min(-120).max(120);
const location = z.tuple([coord, coord]).transform(([x,z]) => ({x,z}));
const edge = z.tuple([node, node]);
export const residentialLayout = z.strictObject({
  ...identity, kind: z.literal('residential-layout'), family: slug,
  blocks: z.array(z.strictObject({way, number:z.string().regex(/^[1-9]\d{2}$/),
    accent:z.int().min(0).max(7), signEdge:edge})).min(1).max(6),
  joins: z.array(edge).max(8),
  court: z.tuple([coord, coord, coord, coord]),
  walk: z.array(location).min(2).max(12), beds: z.array(location).max(48),
});
export const residentialFamily = z.strictObject({
  schema:z.literal(1), kind:z.literal('residential-family'), id:slug,
  credit:z.literal('Ālaya contributors'), license:z.literal('MIT'),
  baseHeight:z.number().min(3.6).max(6), pitch:z.number().min(2.6).max(3.6),
  bayWidth:z.number().min(2.5).max(5), parapet:z.number().min(.6).max(2),
  ribbonEvery:z.int().min(3).max(12),
  bays:z.array(z.enum(['window','shade','screen'])).min(1).max(12),
  palette:z.strictObject({plaster:colour, trim:colour, glass:colour, recess:colour, plinth:colour,
    accents:z.array(colour).min(1).max(8)}),
});

export function compileResidential(metadata:unknown, district:string, source:unknown, bytes:Uint8Array, model:unknown) {
  return pack(drawResidential(metadata, district, source, bytes, model, mapDigest(bytes)));
}

export function drawResidential(metadata:unknown, district:string, source:unknown, bytes:Uint8Array, model:unknown, actual:string) {
  const region = registered(metadata);
  const layout = residentialLayout.safeParse(source), asset = residentialFamily.safeParse(model);
  check(layout.success, 'court.json: invalid residential layout');
  check(asset.success && asset.data.id === layout.data.family, 'Check the residential family and credit');
  const {destination, name, frame, mapSha256, court, walk, beds, joins} = layout.data, family = asset.data;
  check(region.id === layout.data.region && destination === 'sg-' + district, 'District identity mismatch');
  const {shape, projection, provenance} = projectLayer(region.id, district, frame, mapSha256, bytes, actual);
  const [west,east,north,south] = court;
  const fits = (p:{x:number;z:number}) => p.x>west && p.x<east && p.z>north && p.z<south;
  check(walk.every(fits) && beds.every(fits), 'Design outside study');
  const metres = walk.reduce((sum,p,i) => {
    if (!i) return 0;
    const leg = distance(walk[i-1],p);
    check(leg >= 4, 'Garden walk segment too short');
    return sum+leg;
  },0);
  check(metres<=800, 'Garden walk too long');
  const walls = new Map<string, {way:string; levels:number; sign:boolean}>();
  const seams = new Map(joins.map(([a,b]) => [a+':'+b, 0]));
  check(seams.size === joins.length, 'Duplicate join');
  const shared: {nodes:number[]; metres:number}[] = [];
  const blocks = layout.data.blocks.map(({way,number,accent,signEdge}) => {
    const {points,ids,tags} = shape(way,true);
    check(tags.building === 'residential' && tags['addr:housenumber'] === number &&
      /^[1-9]\d?$/.test(tags['building:levels'] ?? ''), 'Check block identity and storeys: ' + way);
    const levels = Number(tags['building:levels']);
    check(levels>=2 && levels<=48 && points.length>=3 && points.length<=64 && points.every(fits) &&
      accent<family.palette.accents.length, 'Unsupported residential block: ' + way);
    const area = points.reduce((sum,p,i) => {
      const q=points[(i+1)%points.length];
      check(distance(p,q)>.05, 'Degenerate wall: '+way);
      return sum+p.z*q.x-p.x*q.z;
    },0)/2;
    check(area>1 && new Set(ids).size===points.length, 'Check footprint winding and nodes: '+way);
    const sign = ids.findIndex((v,i) => v===signEdge[0] && ids[i+1]===signEdge[1]);
    check(sign>=0 && distance(points[sign],points[(sign+1)%points.length])>=5, 'Check number panel: ' + way);
    for (let i=0;i<points.length;i++) {
      const a=ids[i], b=ids[i+1], key=a+':'+b, reverse=b+':'+a;
      check(!walls.has(key), 'Duplicate directed wall');
      const other=walls.get(reverse);
      if (other) {
        const join = seams.has(key) ? key : reverse;
        check(seams.get(join)===0 && other.way!==way && levels===other.levels && !other.sign && i!==sign, 'Review shared wall');
        seams.set(join,1);
        shared.push({nodes:[a,b],metres:round(distance(points[i],points[(i+1)%points.length]))});
      }
      walls.set(key,{way,levels,sign:i===sign});
    }
    return {way, number, levels, accent, sign, points, area:round(area)};
  });
  check(shared.length === joins.length && new Set(blocks.map(b=>b.number)).size === blocks.length, 'Check shared edges and block numbers');
  check(blocks.reduce((n,b)=>n+perimeter(b.points)*b.levels,0)<=36000, 'Residential facade budget exceeded');
  const body = JSON.stringify({schema:1,reader:3,kind:'residential',destination,name,frame:projection,provenance,
    family,blocks:blocks.map(({area,...block})=>block),court,walk,beds});
  const buildings=blocks.map(({way,number,levels,area})=>({way,number,levels,area,
    designHeight:round(family.baseHeight+(levels-1)*family.pitch+family.parapet)}));
  return {body, reader: 3, region: region.id, destination, frame: frame.id,
    inspection: {provenance,family:family.id,court,walk,walkMetres:round(metres),buildings,shared}};
}
