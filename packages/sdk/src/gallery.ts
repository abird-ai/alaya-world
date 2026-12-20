import {z} from 'zod';
import {coordinate,size} from './shapes.ts';

const pair = z.tuple([coordinate,coordinate]);
const spans = z.array(pair).max(64).refine(list =>
  list.every(([l,r],i) => l<r && (!i || list[i-1][1]<l)), 'Overlapping gallery cuts');
const pitch = size.min(2).max(32);
const stations = (points:number[]) => [...new Set(points)].sort((a,b) => a-b);

// Coordinates are station along a straight frontage, then depth. The
// walk uses the uncut spine; visible spans also split at every opening.
export const gallery = z.strictObject({
  spine:z.array(pair).min(2).max(64),portals:spans,branches:spans,crossings:spans.min(2),
  escalators:z.array(coordinate).min(1).max(12),run:size.min(4).max(40),apron:size.max(5),
  canvas:pair.optional(),framePitch:pitch,shopPitch:pitch,
}).transform(({spine,portals,branches,crossings,escalators,run,apron,canvas,framePitch,shopPitch},ctx) => {
  const first = spine[0][0],last = spine.at(-1)![0];
  const beds = escalators.map(s => [s,s+run]);
  const contains = (cuts:number[][],a:number,b:number) => cuts.some(([l,r]) => l<=a && b<=r);
  if (last-first>1000 || spine.some(([s,t],i) => i &&
      (s-spine[i-1][0]<1 || Math.abs(t-spine[i-1][1])>s-spine[i-1][0])) ||
      [portals,branches,crossings].some(list => list.some(([l,r]) => l<first || r>last)) ||
      crossings[0][0]!==first || crossings.at(-1)![1]!==last ||
      beds.some(([a,b],i) => i && a<=beds[i-1][1] || !crossings.some(([l,r],j) =>
        r===a && a-l>=apron && crossings[j+1]?.[0]===b && crossings[j+1][1]-b>=apron)) ||
      canvas && (canvas[0]<beds.at(-1)![1] || canvas[1]>last || canvas[1]-canvas[0]<1 || canvas[1]-canvas[0]>64)) {
    ctx.addIssue({code:'custom',message:'Invalid gallery extent, landing or display'});
    return z.NEVER;
  }

  const sections = stations([...spine.map(([s]) => s),...portals.flat(),...branches.flat(),...crossings.flat()]);
  const panels = sections.slice(1).map((b,i) => {
    const a = sections[i];
    return {a,b,bridge:contains(crossings,a,b),branch:contains(branches,a,b),portal:contains(portals,a,b)};
  });
  // Storefronts span intermediate bends. Only a passage resets the pitch.
  function rows(gaps:number[][]) {
    return [...gaps,[last,last]].map(([b],i) => {
      const a = i ? gaps[i-1][1] : first;
      return {a,b,count:b-a<3 ? 0 : Math.max(1,Math.round((b-a)/shopPitch))};
    });
  }
  const n = Math.max(1,Math.round((last-first)/framePitch));
  const frames = Array.from({length:n},(_,i) => {
    const s = first+(i+.5)*(last-first)/n;
    const seam = sections.find(u => Math.abs(u-s)<.2);
    return seam===undefined ? s : seam+.21;
  });

  // The flight is straight even when the gallery turns inside its bed.
  function depth(s:number) {
    let i = 1;
    while (i<spine.length-1 && s>spine[i][0]) i++;
    const [a,l] = spine[i-1],[b,r] = spine[i];
    return l+(s-a)*(r-l)/(b-a);
  }
  const belts = beds.map(([a,b]) => {
    const base = depth(b);
    return {start:a,end:b,base,slope:(depth(a)-base)/run};
  });
  const cuts = canvas ? stations([...sections,...canvas]) : sections;
  const infill = cuts.slice(1).map((b,i) => {
    const a = cuts[i],bed = beds.findIndex(([l,r]) => l<=a && b<=r);
    const wet = bed<0 && a>=beds[0][1] && b<=beds.at(-1)![0] && !contains(crossings,a,b);
    return {a,b,bed,wet,display:!!canvas && a>=canvas[0] && b<=canvas[1]};
  });
  return {schema:1 as const,spine,portals,branches,crossings,run,apron,belts,sections,panels,
    rows:{back:rows(branches),front:rows(portals),closed:rows([])},frames,infill};
});
export type Gallery = z.output<typeof gallery>;
export function compileGallery(source:unknown): Gallery {
  return gallery.parse(source);
}
