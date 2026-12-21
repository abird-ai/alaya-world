import {z} from 'zod';
import {angle,axis,paint,point,size} from './shapes.ts';

// Ordered local forms, not triangles or callbacks. A kit can bind named
// paint slots and an existing outline; neither implies physical contact.
const height = z.number().min(-50).max(500);
const position = point.extend({y: height});
const count = z.int().min(1).max(128);
const finish = z.enum(['arcade','classic','stone','glass','frit','clock','rooflight','market','parking','temple',
  'works','steel','harbour','reception','exhibit','solar','design','shop','foliage','balcony','crystal','hotel','entry',
  'cafe','boutique','salon','galleryShop','books','hotelSign']);
const loop = z.union([
  z.strictObject({scale: z.number().positive().max(2)}),
  z.strictObject({center: point, radius: size, sides: z.int().min(3).max(96)}),
  z.array(point).min(3).max(64).refine(r => r.every((a,i) => {
    const b = r[(i+1)%r.length];
    return Math.hypot(a.x-b.x,a.z-b.z) > .001;
  }), 'Empty edge'),
]);
const storey = {lo: height, hi: height, color: paint, finish: finish.optional(), rows: count.optional()};
// Only flat finishes repeat. No nested model references or recursive stacks.
const floor = z.discriminatedUnion('kind', [
  z.strictObject({kind: z.literal('face'), ...storey, finish, a: point, b: point, bays: count, glaze:z.boolean().optional()}),
  z.strictObject({kind: z.literal('panel'), a: position, b: position, c: position, d: position, color: paint, tint: paint, glow:z.boolean().optional()}),
  z.strictObject({kind: z.literal('rim'), a: position, b: position, depth: size, color: paint}),
  z.strictObject({kind: z.literal('fan'), center: point, y: height, radius: size, sides: count, color: paint}),
]).refine(p => {
  if (p.kind === 'face' && p.lo >= p.hi) return false;
  return p.kind !== 'rim' && p.kind !== 'face' || p.a.x !== p.b.x || p.a.z !== p.b.z;
}, 'Degenerate member or inverted course');
const line = z.array(position).min(2).max(128);
const trim = z.strictObject({depth:size,color:paint});
const light = z.strictObject({drop:size,inset:size.lt(1),color:paint});
const scatter = z.strictObject({
  count,phase:z.int().min(0).max(256),width:size.lt(1),spread:size.lt(1),y:height,swing:size,
}).refine(s => s.width>s.spread && s.width+s.spread<1 && s.y-s.swing>=-50, 'Invalid fringe distribution');
const range = z.number().positive().max(5000);
// A turned member joins two radii in a vertical plane. The second
// endpoint may advance one division, e.g. for a rim or a diagonal.
const station = z.tuple([z.number().min(0).max(500),height]);
const truss = z.strictObject({kind:z.literal('truss'),center:point,axis,y:height,count:count.min(3),
  rods:z.array(z.strictObject({a:station,b:station,advance:z.boolean(),every:count,radius:size,color:paint})).min(1).max(16),
}).refine(({y,count,rods})=>rods.every(({a,b,every,advance})=>{
  const reach=Math.max(a[0],b[0]);
  return count%every===0 && y-reach>=-50 && y+reach<=500 &&
    (a[0]!==b[0] || a[1]!==b[1] || advance && a[0]>0);
}),'Invalid radial truss');
// Two skins share a sampled section across evenly spaced radial spans.
// Each span scales the run and rise independently; its edges may curl.
const unit = z.number().min(0).max(1);
const flutes = z.strictObject({
  kind:z.literal('flutes'),center:point,angle,radius:size,y:height,half:count.max(16),
  spans:z.array(z.strictObject({reach:size,rise:size})).min(3).max(48),
  sections:z.array(z.strictObject({width:size,run:unit,ramp:unit,lift:height,
    cut:z.number().min(0).max(500),depth:size,scallop:z.number().min(0).max(500),camber:height})).min(3).max(33),
  color:paint,tint:paint,edge:paint,light:paint,trim:paint,
}).refine(({sections,spans,radius,y})=>sections.every((s,i)=>{
  if (s.width>Math.PI/spans.length || i && s.run<=sections[i-1].run) return false;
  return spans.every(({reach,rise})=>{
    const h=y+rise*s.ramp+s.lift;
    return radius+reach*s.run>s.cut+s.scallop && h+Math.min(0,s.camber)>=-50 &&
      h+s.depth+Math.max(0,s.camber)<=500;
  });
}),'Invalid radial section');

const part = z.discriminatedUnion('kind', [
  floor,truss,flutes,
  z.strictObject({kind:z.literal('sheet'),a:position,b:position,c:position,d:position,color:paint,
    finish:finish.optional(),bays:count.optional(),rows:count.optional(),glaze:z.boolean().optional()}),
  z.strictObject({kind:z.literal('tactile'),a:point,b:point,c:point,d:point,y:height,color:paint}),
  z.strictObject({kind:z.literal('rake'),a:point,b:point,lo:height,c:position,d:position,
    color:paint,tint:paint,finish,bays:count,pitch:size}),
  z.strictObject({kind:z.literal('hip'),a:position,b:position,peak:position,color:paint,tint:paint}),
  z.strictObject({kind: z.literal('stack'), base: height, pitch: size,
    sequence: z.array(z.int().min(0).max(7)).min(1).max(128)}),
  z.strictObject({kind: z.literal('box'), ...storey, center: point, angle, width: size, depth: size}),
  z.strictObject({kind: z.literal('loft'), ...storey, base: loop, top: loop.optional(), lid: paint.optional(),
    glow:z.boolean().optional(),spacing: size.min(.1).optional(),
    ribs: z.strictObject({every: count, radius: size, minor:size.optional(), color: paint,
      range: range.optional()}).optional()}),
  z.strictObject({kind: z.literal('dome'), center: point, radius: size, lo: height, hi: height, color: paint, ribs: paint}),
  z.strictObject({kind: z.literal('rod'), a: position, b: position, radius: size, color: paint}),
  z.strictObject({kind: z.literal('edge'), base:loop, y:height, depth:size, color:paint}),
  z.strictObject({kind: z.literal('slab'), base:loop, y:height, color:paint, glow:z.boolean().optional(),
    inset:z.strictObject({center:point,amount:size.lt(1)}).optional()}),
  z.strictObject({kind: z.literal('fold'), base:z.array(point).min(3).max(16),peak:position,lo:height,hi:height,
    steps:count.max(48),color:paint,tint:paint,rib:paint,trim:paint,tip:size,spoke:size,rim:size,
    brace:z.strictObject({every:count,scale:size.max(1),y:height,radius:size,color:paint,tie:size,accent:paint})}),
  z.strictObject({kind: z.literal('cove'), origin:position,axis,half:size,reach:size,drop:size,steps:count,
    ribs:count,radius:size,color:paint,tint:paint}),
  z.strictObject({kind: z.literal('cable'), path:line,base:height,radius:size,color:paint,tie:size,tint:paint}),
  z.strictObject({kind: z.literal('courses'), base:loop,lo:height,color:paint,
    layers:z.array(z.strictObject({top:height,color:paint})).min(1).max(16)}),
  z.strictObject({kind: z.literal('strip'), front:line, back:z.union([line,z.strictObject({center:point,scale:size.max(2)})]),
    color:paint,trim,light:light.extend({center:point.optional()})}),
  z.strictObject({kind:z.literal('ripple'),path:z.array(point).min(2).max(128),center:point,
    base:height,count,pitch:size,scale:size.max(2),bow:size.max(1),amplitude:size.max(1),frequency:size,
    drop:size,sag:size,back:size.max(1),color:paint,trim,light}),
  z.strictObject({kind:z.literal('pickets'),a:point,b:point,lo:height,hi:height,count,radius:size,color:paint,range:range.optional()}),
  z.strictObject({kind:z.literal('hedge'),a:point,b:point,y:height,count,radius:size,swing:size,sides:count.min(3),
    color:paint,tint:paint,every:count}),
  z.strictObject({kind: z.literal('fringe'), a:point,b:point,lo:height,hi:height,color:paint,
    center:point,scale:size.max(2),tint:paint,top:height,
    leaves:z.union([z.array(z.tuple([z.number().min(0).max(1),height])).min(1).max(128),scatter])}),
  z.strictObject({kind: z.literal('eaves'), base: loop, top: loop, lo: height, hi: height, lift: size,
    power: z.int().min(1).max(12), steps: z.int().min(2).max(32), color: paint, tint: paint,
    trim: z.array(z.strictObject({offset: height, depth: size, color: paint})).max(4)}),
]).refine(p => {
  if ('hi' in p && p.lo >= p.hi) return false;
  if (p.kind === 'sheet') return !!p.finish || !(p.bays || p.rows);
  if (p.kind === 'rake') {
    const {a,b,c,d,lo,pitch} = p;
    return lo<Math.min(c.y,d.y) && Math.max(c.y,d.y)-lo<=128*pitch &&
      (b.x-a.x)*(d.x-c.x)+(b.z-a.z)*(d.z-c.z)>0;
  }
  if (p.kind === 'hip') {
    const {a,b,peak} = p;
    return Math.abs((b.x-a.x)*(peak.z-a.z)-(b.z-a.z)*(peak.x-a.x))>.0001;
  }
  if (p.kind === 'fold') return p.hi<p.peak.y && p.brace.y<p.lo && p.steps%p.brace.every===0;
  if (p.kind === 'cable') return p.path.every((q,i) => q.y>p.base && (!i || q.x!==p.path[i-1].x || q.z!==p.path[i-1].z));
  if (p.kind === 'courses') return p.layers.every((l,i) => l.top>(i ? p.layers[i-1].top : p.lo));
  if (p.kind === 'eaves' && p.lo+p.lift >= p.hi) return false;
  if (p.kind === 'loft' && (p.spacing && !p.finish || p.glow && p.finish)) return false;
  if (p.kind === 'strip' && Array.isArray(p.back)) return p.front.length === p.back.length;
  if (p.kind === 'ripple') return p.scale>p.amplitude && p.base-p.drop-p.sag-p.light.drop>=-50 &&
    p.base+(p.count-1)*p.pitch+p.drop<=500;
  if (p.kind === 'hedge' || p.kind === 'pickets')
    return (p.a.x!==p.b.x || p.a.z!==p.b.z) && (p.kind!=='hedge' || p.swing<p.radius);
  if (p.kind === 'fringe') return Array.isArray(p.leaves) ?
    p.leaves.every(([t,y],i,a) => t>i/a.length && y<p.top) : p.leaves.y+p.leaves.swing<p.top;
  if (p.kind === 'rod') return p.a.x !== p.b.x || p.a.z !== p.b.z || p.a.y !== p.b.y;
  return true;
}, 'Degenerate member or inverted course');

export const structure = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/), center: point,
  foot: point.extend({count: z.int().min(3).max(256),
    anchors: z.array(point.extend({index: z.int().nonnegative()})).max(32).optional()}).optional(),
  floors: z.array(z.array(floor).min(1).max(64)).min(1).max(8).optional(),
  parts: z.array(part).min(1).max(768),
}).superRefine(({foot,parts,floors},ctx) => {
  if (foot?.anchors?.some((a,i,list) => a.index >= foot.count || i && a.index <= list[i-1].index ||
      !a.index && (a.x !== foot.x || a.z !== foot.z)))
    ctx.addIssue({code:'custom',path:['foot','anchors'],message:'Invalid outline anchors'});
  const edges = (r: z.infer<typeof loop>) => Array.isArray(r) ? r.length : 'sides' in r ? r.sides : foot?.count;
  let cost = 0;
  for (const [i,p] of parts.entries()) {
    if (p.kind === 'stack') {
      for (const [j,index] of p.sequence.entries()) {
        const row = floors?.[index];
        if (!row) {
          ctx.addIssue({code:'custom',path:['parts',i],message:'Missing floor variant'});
          break;
        }
        const lift = p.base+j*p.pitch;
        for (const v of row) {
          const heights = v.kind==='face' ? [v.lo,v.hi] : v.kind==='fan' ? [v.y] :
            v.kind==='rim' ? [v.a.y,v.b.y] : [v.a.y,v.b.y,v.c.y,v.d.y];
          if (heights.some(y => y+lift < -50 || y+lift > 500)) {
            ctx.addIssue({code:'custom',path:['parts',i],message:'Stack exceeds height range'});
            return;
          }
          cost += v.kind === 'fan' ? 2*v.sides : 1;
          if (cost>8192) break;
        }
        if (cost>8192) break;
      }
    } else if (p.kind === 'truss') cost += p.rods.reduce((n,r)=>n+2*p.count/r.every,0);
    else if (p.kind === 'flutes') cost += p.spans.length*((p.sections.length-1)*(4*p.half+2)+2*p.half);
    else if (p.kind === 'strip') cost += 3*(p.front.length-1);
    else if (p.kind === 'ripple') cost += 3*(p.path.length-1)*p.count;
    else if (p.kind === 'pickets') cost += 2*p.count;
    else if (p.kind === 'hedge') cost += 2*p.sides*p.count;
    else if (p.kind === 'fringe') cost += 1+(Array.isArray(p.leaves) ? p.leaves.length : p.leaves.count);
    else if (p.kind === 'fan') cost += 2*p.sides;
    else if (p.kind === 'fold') cost += p.base.length*(2+5*p.steps+4*p.steps/p.brace.every);
    else if (p.kind === 'cove') cost += p.steps*(3+2*(p.ribs+1));
    else if (p.kind === 'cable') cost += (p.path.length-1)*4;
    else if (p.kind === 'slab' || p.kind === 'edge' || p.kind === 'courses') {
      const n = edges(p.base);
      if (!n) ctx.addIssue({code:'custom',path:['parts',i],message:'Missing outline'});
      else cost += n*(p.kind==='courses' ? p.layers.length+1 : 1);
    } else if (p.kind === 'loft' || p.kind === 'eaves') {
      const n = edges(p.base);
      if (!n || p.top && edges(p.top) !== n) {
        ctx.addIssue({code:'custom',path:['parts',i],message:'Missing outline or mismatched contours'});
        continue;
      }
      cost += n*(p.kind === 'eaves' ? p.steps*(1+p.trim.length) : 1+(p.lid === undefined ? 0 : 1)+(p.ribs ? 2 : 0));
    } else cost += p.kind === 'dome' ? 288 : p.kind === 'box' ? 8 : p.kind === 'rod' ? 2 : 1;
    if (cost>8192) break;
  }
  if (cost > 8192) ctx.addIssue({code:'custom',path:['parts'],message:'Structure exceeds surface budget'});
}).transform(s => ({schema:1 as const,...s}));

export type Structure = z.output<typeof structure>;
export function compileStructure(source: unknown): Structure {
  return structure.parse(source);
}

// Transport for checked models. Share horizontal positions across storeys,
// keeping each elevation and every authored double. No indexing of paint,
// scales, nested trim, floor sequences or the identifying footprint.
export function indexStructure({parts,floors,...model}:Structure) {
  const xz:number[] = [], ids = new Map<string,number>();
  function ref(p:z.output<typeof point> & {y?:number}) {
    const key = p.x+','+p.z;
    let i = ids.get(key);
    if (i===undefined) {
      ids.set(key,i=ids.size);
      xz.push(p.x,p.z);
    }
    return p.y===undefined ? i : [i,p.y];
  }
  function member(p:Structure['parts'][number]) {
    const row:Record<string,unknown> = {...p};
    for (const k of ['a','b','c','d','center','peak','origin'] as const)
      if (k in p) row[k] = ref(row[k] as z.output<typeof point>);
    for (const k of ['base','top','path','front','back']) {
      const line = row[k];
      if (Array.isArray(line)) row[k] = line.map(ref);
    }
    // Structure 3: common members have fixed columns. Keep named fields
    // on richer variants; never drop an optional finish or inset.
    const {kind,a,b,c,d,center,base,y,lo,hi,depth,radius,color,tint,count} = row;
    switch (p.kind) {
      case 'rim': return [kind,a,b,depth,color];
      case 'rod': return [kind,a,b,radius,color];
      case 'edge': return [kind,base,y,depth,color];
      case 'fan': return [kind,center,y,radius,p.sides,color];
      case 'courses': return [kind,base,lo,color,p.layers];
      case 'face': return p.glaze ? row : [kind,a,b,lo,hi,color,p.finish,p.bays,p.rows ?? null];
      case 'slab': return p.inset ? row : [kind,base,y,color,p.glow ?? null];
      case 'panel': return [kind,a,b,c,d,color,tint,p.glow ?? null];
      case 'pickets': return p.range ? row : [kind,a,b,lo,hi,count,radius,color];
      case 'hedge': return [kind,a,b,y,count,radius,p.swing,p.sides,color,tint,p.every];
      case 'fringe': return [kind,a,b,lo,hi,color,center,p.scale,tint,p.top,p.leaves];
      default: return row;
    }
  }
  const indexed = parts.map(member), levels = floors?.map(row => row.map(member));
  return xz.length ? {...model,schema:3 as const,xz,parts:indexed,floors:levels} : {...model,parts,floors};
}
