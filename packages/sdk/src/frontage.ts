import {z} from 'zod';
import {shell,shellSections} from './shells.ts';
import {paint,point,size} from './shapes.ts';

const index = z.int().min(0).max(63), count = z.int().min(1).max(128);
const edges = z.array(index).max(64);
const tint = z.int().min(0).max(0xffffff);
const range = z.number().positive().max(5000);
const skin = z.discriminatedUnion('kind', [
  shell,
  z.strictObject({kind:z.literal('covered')}),
  z.strictObject({kind:z.literal('crown'),base:size,height:size,cap:size.min(7),pitch:size.min(2),bay:size.min(1),
    reverse:z.boolean(),fin:size,lip:size,every:count,belt:count,depth:size,tint,light:paint,band:paint}),
  z.strictObject({kind:z.literal('retail'),top:size.min(10),bay:size.min(3),detail:range,tint,
    soffit:size,projection:size,apron:size,clearance:z.tuple([size,size,size])}),
  z.strictObject({kind:z.literal('entry'),title:z.string().regex(/^[^\x00-\x1f\x7f]{1,48}$/),detail:range,
    height:size,slope:size.max(.5),lifts:z.array(size).max(8),panes:count.min(2),steps:count,
    lights:count,approach:z.tuple([size,size])}),
  z.strictObject({kind:z.literal('wheel'),radius:size,hub:size,half:size,axle:size,spoke:size,brace:size,
    spread:size,stance:size,foot:size,cars:count.min(4).max(64),cabin:size,glass:tint}),
  z.strictObject({kind:z.literal('pleats'),base:size,rise:size,detail:range,near:count.max(24),far:count.max(24),
    lip:size,lift:size,wall:tint,glass:tint,shade:tint,fold:tint}),
  z.strictObject({kind:z.literal('loggia'),bay:size.min(3),arcade:edges,pitch:size.min(1),projection:size,
    setback:size,roof:tint}),
  z.strictObject({kind:z.literal('colonnade'),center:point,lantern:point,detail:range,pitch:size.min(2),
    columnFrom:size,extra:edges,dormers:edges,signs:edges,roof:size,parapet:size,tiles:tint}),
]);

type P = z.output<typeof point>;
const distance = (a:P,b:P) => Math.hypot(a.x-b.x,a.z-b.z);

// One directed survey; neither a second shell nor an implicit change of
// collision height. Resolve all variable divisions before tessellation.
export const frontage = z.strictObject({outline:z.array(point).min(3).max(64),skin})
  .transform(({outline:r,skin:s},ctx) => {
    const lengths = r.map((q,i) => distance(q,r[(i+1)%r.length]));
    const valid = (list:number[]) => new Set(list).size===list.length && list.every(i => i<r.length);
    const fail = (message:string) => { ctx.addIssue({code:'custom',message});return z.NEVER; };
    const xs = r.map(q => q.x),zs = r.map(q => q.z),west = Math.min(...xs),width = Math.max(...xs)-west;
    const area = r.reduce((sum,q,i) => {
      const p = r[(i+1)%r.length];return sum+q.x*p.z-q.z*p.x;
    },0);
    if (Math.abs(area)<.01 || width<.01 || lengths.some(d => d<.01) || lengths.reduce((a,b) => a+b,0)>2048)
      return fail('Invalid frontage outline');
    const bays = (pitch:number) => lengths.map(d => Math.max(1,Math.round(d/pitch)));
    function profile() {
      switch (s.kind) {
        case 'globe': case 'lantern': case 'ridge': case 'posts': case 'vault': case 'glasshouse':
          return shellSections(r,s,ctx);
        case 'covered': return s;
        case 'crown': {
          const roof = s.height-s.cap,storeys = Math.round((s.height-s.base)/s.pitch);
          if (roof<=s.base || storeys<1 || storeys>128) return fail('Invalid crown or storeys');
          const {pitch,bay,height,...crown} = s;
          return {...crown,roof,west,width,storeys,bays:bays(bay)};
        }
        case 'retail': {
          if (s.soffit>=5.8 || s.projection<=.5 || s.apron<s.projection ||
              s.clearance[0]>s.soffit-.28 || s.clearance[1]<s.soffit || s.clearance[2]<s.projection)
            return fail('Invalid overhang');
          const {bay,...retail} = s;
          return {...retail,bays:lengths.map(d => Math.ceil(d/bay))};
        }
        case 'entry':
          if (r.length!==8 || lengths[3]<5.4 || s.height<=4.3 || s.height-s.slope*(lengths[4]+.48)<=3 ||
              s.approach[0]>5.7 || s.approach[1]>lengths[3] || .78+(s.lights-1)*1.94>lengths[4] ||
              .16+s.steps*.28>4.65 ||
              s.lifts.some((d,i) => d+2.8>lengths[4] || i && d<s.lifts[i-1]+2.8))
            return fail('Invalid recessed entrance');
          return s;
        case 'wheel':
          if (r.length!==4 || Math.abs(lengths[1]-2*s.radius)>1 || s.hub<=s.radius+s.cabin || s.stance<=s.brace ||
              s.hub+s.radius+s.cabin>500 || s.foot>=s.hub || !(s.half<s.spoke && s.spoke<s.brace && s.brace<s.axle))
            return fail('Invalid wheel span or clearance');
          return s;
        case 'pleats': {
          const center = {x:(west+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2};
          if (s.near<s.far || s.base+s.rise+s.lift>500 ||
              r.some((a,i) => {
                const b = r[(i+1)%r.length];
                return Math.hypot(a.x+b.x-2*center.x,a.z+b.z-2*center.z)<.01;
              })) return fail('Invalid pleated shell');
          return {...s,center};
        }
        case 'loggia': {
          if (!valid(s.arcade) || s.setback>=s.projection) return fail('Invalid loggia');
          const {bay,...loggia} = s;
          return {...loggia,bays:lengths.map(d => Math.ceil(d/bay))};
        }
        case 'colonnade': {
          if (![s.extra,s.dormers,s.signs].every(valid) || s.roof<1 || s.parapet<=s.roof ||
              r.some(q => distance(q,s.center)<=s.parapet)) return fail('Invalid roof or colonnade');
          const {pitch,columnFrom,extra,...portico} = s;
          return {...portico,bays:bays(pitch),columns:lengths.map((d,i) => d>=columnFrom || extra.includes(i))};
        }
      }
    }
    return {schema:1 as const,outline:r,skin:profile()};
  });

export type Frontage = z.output<typeof frontage>;
export function compileFrontage(source:unknown): Frontage {
  return frontage.parse(source);
}
