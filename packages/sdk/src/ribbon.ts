import {z} from 'zod';
import {axis,coordinate,point,size} from './shapes.ts';

// Project all parallel runs on one axis. A transverse joint joins two
// legs without a cap, even through a bend or a change in width.
const width = size.min(.5).max(50);
const leg = z.strictObject({end:point,half:width,taper:size.optional()});
const marks = z.array(coordinate).max(64);
export const ribbon = z.strictObject({
  axis,start:point,legs:z.array(leg).min(1).max(64),pitch:size.min(.5),
  from:coordinate,to:coordinate,crest:coordinate,rise:size,bend:z.number().nonnegative(),
  slope:size.max(.25),clearance:size,shoulders:marks,bearings:marks,
}).transform(({axis,start,legs,pitch,from,to,crest,rise,bend,slope,clearance,shoulders,bearings},ctx) => {
  const station = (p:z.output<typeof point>) => p.x*axis.x+p.z*axis.z;
  const first = station(start),last = station(legs.at(-1)!.end),sign = Math.sign(last-first);
  const low = from+clearance/slope,high = to-clearance/slope;
  const crown = (s:number) => rise-bend*(s-crest)**2;
  const cuts = [low,...shoulders,...bearings,high];
  if (!(low<crest && crest<high) || Math.min(crown(low),crown(high))<clearance ||
    Math.abs(Math.min(first,last)-from)>1 || Math.abs(Math.max(first,last)-to)>1 ||
    low<=Math.min(first,last) || high>=Math.max(first,last) ||
    new Set(cuts).size!==cuts.length || [...shoulders,...bearings].some(s => s<=low || s>=high)) {
    ctx.addIssue({code:'custom',message:'Invalid ribbon landings, clearance or cuts'});
    return z.NEVER;
  }
  const spans = [];
  let a = start,posts = 0;
  for (const [i,{end:b,half,taper}] of legs.entries()) {
    const u = station(a),v = station(b),lo = Math.min(u,v),hi = Math.max(u,v);
    const next = legs[i+1],delta = next ? next.half-half : 0;
    if ((v-u)*sign<.1 || Math.hypot(b.x-a.x,b.z-a.z)>2*(hi-lo) ||
      (taper ? !delta || taper>=hi-lo || Math.abs(delta)>.25*taper : !!delta)) {
      ctx.addIssue({code:'custom',path:['legs',i],message:'Reversed leg or unmatched taper'});
      return z.NEVER;
    }
    const stops = [lo,hi,...cuts.filter(s => lo<s && s<hi)];
    if (taper && !stops.includes(v-sign*taper)) stops.push(v-sign*taper);
    stops.sort((a,b) => a-b);
    const rows = stops.map(s => {
      const t = (s-u)/(v-u);
      // Preserve exact joins even if projected interpolation rounds differently.
      const p = s===u ? a : s===v ? b : {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
      const y = Math.max(0,Math.min(crown(s),(s-from)*slope,(to-s)*slope));
      const width = s===v && next ? next.half : taper ? half+delta*Math.max(0,1-Math.abs(v-s)/taper) : half;
      return {p,y,half:width,posts:0,solid:false,bearing:s<hi && bearings.includes(s)};
    });
    // The lower row owns each interval and any bearing at the joint.
    for (let j=1;j<rows.length;j++) {
      const l = rows[j-1],r = rows[j];
      l.solid = stops[j]<=low || stops[j-1]>=high;
      const d = Math.hypot(r.p.x-l.p.x,r.p.z-l.p.z);
      if (d<.01) ctx.addIssue({code:'custom',path:['legs',i],message:'Collapsed ribbon interval'});
      l.posts = Math.ceil(d/pitch);
      posts += l.posts;
    }
    spans.push({a,b,half,rows});
    a = b;
  }
  if (posts>4096) ctx.addIssue({code:'custom',message:'Ribbon exceeds post budget'});
  return {schema:1 as const,across:{x:axis.z,z:-axis.x},clearance,spans};
});

// A turning run follows its own local normals. Sample each leg uniformly
// in its directed order. Clip low intervals on the actual rendered chord,
// not on the analytic grade, which may bend between two stations.
const sampledLeg = z.strictObject({
  end:point,levels:z.array(z.number().min(0).max(500)).min(2).max(129),
  bearings:z.array(z.number().min(0).lt(1)).max(64),
});
export const profiledRibbon = z.strictObject({
  start:point,half:width,depth:size,headroom:size,pitch:size.min(.5),
  legs:z.array(sampledLeg).min(1).max(64),
}).transform(({start,half,depth,headroom,pitch,legs},ctx) => {
  const clearance = depth+headroom;
  let a = start,posts = 0,intervals = 0;
  const spans = legs.map(({end,levels,bearings},i) => {
    const steps = levels.length-1,d = Math.hypot(end.x-a.x,end.z-a.z)/steps;
    const toes = [],supports = [];
    if (d<.01 || new Set(bearings).size!==bearings.length ||
        i && Math.abs(legs[i-1].levels.at(-1)!-levels[0])>1e-6)
      ctx.addIssue({code:'custom',path:['legs',i],message:'Invalid ribbon joint or bearings'});
    for (let j=0;j<steps;j++) {
      const l = levels[j],r = levels[j+1],from = j/steps,to = (j+1)/steps;
      if (Math.abs(r-l)>.25*d)
        ctx.addIssue({code:'custom',path:['legs',i,'levels',j],message:'Excessive ribbon grade'});
      if (Math.min(l,r)<clearance) {
        const cut = l===r ? from : from+(to-from)*(clearance-l)/(r-l);
        toes.push({from:l<clearance ? from : cut,to:r<clearance ? to : cut});
      }
      for (const t of bearings) if (t>=from && t<to) {
        const y = l+(r-l)*(t-from)*steps-depth;
        if (y>=headroom) supports.push({index:j,t,y});
      }
    }
    posts += Math.ceil(d/pitch)*steps;
    intervals += steps;
    a = end;
    return {end,levels,toes,supports};
  });
  if (posts>4096 || intervals>512) ctx.addIssue({code:'custom',message:'Profiled ribbon exceeds work budget'});
  return {schema:1 as const,start,half,depth,clearance,spans};
});

export type ProfiledRibbon = z.output<typeof profiledRibbon>;
export function compileProfiledRibbon(source:unknown): ProfiledRibbon {
  return profiledRibbon.parse(source);
}

export type Ribbon = z.output<typeof ribbon>;
export function compileRibbon(source:unknown): Ribbon {
  return ribbon.parse(source);
}
