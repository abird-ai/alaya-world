import {z} from 'zod';
import {cableProfile,span} from '../packages/sdk/src/span.ts';
import type {peninsula} from './city-peninsula.ts';
import {color,coordinate,size} from './city-shapes.ts';
import {members} from './city-structures.ts';
import {CourtError} from './court.ts';

const cable = cableProfile.omit({backstay:true,offset:true,low:true,high:true,color:true,collar:true})
  .extend({collar:cableProfile.shape.collar.omit({color:true})});
export const suspension = z.strictObject({
  oxide:color, orange:color, red:color, shadow:color, steel:color,
  shaft:z.array(z.tuple([size,size,size,size])).min(1).max(16),
  portals:z.array(size).min(1).max(24), cableOffset:size, cableLow:size, cableHigh:size,
  visibility:z.number().positive().max(12000), cable,
  tower:z.strictObject({offset:size, detail:size, splices:z.array(size).min(1).max(8),
    clearance:z.tuple([coordinate,coordinate,coordinate,coordinate,coordinate,coordinate]),
    brackets:z.array(z.number().min(-15).max(15)).min(1).max(16)}),
}).refine(s => s.shaft.every(([lo,hi],i) => lo<hi && (!i || lo===s.shaft[i-1][1])) &&
  s.cableHigh<=s.shaft.at(-1)![1] && s.portals.every((y,i) => y>=4 && y<s.shaft.at(-1)![1] &&
    (!i || y>s.portals[i-1]+3.65)), 'Invalid tower sections');

type Site = z.output<typeof peninsula>;
type Design = z.output<typeof suspension>;
type Plan = z.input<typeof span>;
const origin = {x:0,z:0}, signs = [-1,1];
const point = (x:number,z:number) => ({x,z});
function template(id:string, build:(m:ReturnType<typeof members>)=>void) {
  const m = members();
  build(m);
  return {id,center:origin,parts:m.parts};
}
function checked(plan:Plan) {
  const result = span.safeParse(plan);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new CourtError(plan.id+': '+issue.path.join('.')+': '+issue.message);
}

function towers({south,north,sideSpan,walk}:Site['span'], s:Design) {
  const {oxide,orange,shadow,red,shaft,tower,cable} = s;
  const length = Math.hypot(north.x-south.x,north.z-south.z);
  const models = [
    template('pier',m => {
      const foot = Array.from({length:24},(_,i) => point(30*Math.cos(i*2*Math.PI/24),-17*Math.sin(i*2*Math.PI/24)));
      m.solid(foot,-5,6,0x948474);
      m.box(origin,41,22,6,12,0xc2b9a6,0);
    }),
    template('shaft',m => {
      for (const [lo,hi,w,d] of shaft) {
        m.add({kind:'loft',base:[point(-w,-d),point(w,-d),point(w,d),point(-w,d)],lo,hi,color:red,lid:orange});
        for (const face of signs) {
          for (const x of [-w+.22,-w*.47,0,w*.47,w-.22]) m.box(point(x,face*d),.32,.29,lo,hi,x ? orange : oxide,0);
          for (let i=-3;i<=3;i++) m.box(point(face*w,i*d/3),.28,.32,lo,hi,orange,0);
        }
      }
    }),
    template('splice',m => {
      m.box(origin,5.98,10.78,-.14,.14,oxide,0);
      const rivet = (p:typeof origin) => m.rod(p,-.036,p,.036,.035,orange);
      for (const face of signs) for (let i=-9;i<=9;i++) rivet(point(i*.28,face*5.41));
      for (let i=-17;i<=17;i++) rivet(point(3.01,i*.29));
    }),
    template('beacon',m => {
      const top = shaft.at(-1)![1];
      m.box(origin,4,5,top,top+1,oxide,0);
      m.box(origin,.45,.45,top+1,top+2.2,shadow,0);
      const light = (x:number,h:number) => ({x,y:top+h,z:0});
      m.add({kind:'panel',a:light(-.34,2),b:light(.34,2),c:light(.34,2.65),d:light(-.34,2.65),
        color:0xff441b,tint:0xff441b,glow:true});
    }),
    template('brackets',m => {
      for (const z of tower.brackets) {
        const a = point(-1,z),tip = point(7.55-.44*Math.abs(z),z);
        m.rod(a,-1,tip,-1,.46,red);
        m.rod(a,-7,tip,-1,.35,oxide);
      }
    }),
    ...[9,6].map(d => template('portal-'+d,m => {
      m.box(origin,24,d,0,3.65,red,0);
      for (const side of signs) for (let i=0;i<3;i++) {
        const width = 6.8-1.45*i;
        m.box(point(side*(12-width/2),0),width,d-.33*i,-1.25*(i+1),-1.25*i,oxide,0);
      }
      for (const side of signs) for (const h of [0,1,2.9]) {
        const z = side*(d/2+.12);
        m.rod(point(-10,z),h,point(10,z),h,.14,orange);
      }
    })),
    template('crosshead',m => m.box(origin,32,20,-9.8,-.55,oxide,0)),
    template('anchorage',m => {
      m.box(origin,40,33,-4,-.8,0xcac0aa,0);
      for (const side of signs) {
        const q = (z:number) => point(side*16.95,z);
        m.box(q(0),5.45,30,-.81,5.69,0xc6bbaa,0);
        m.box(q(0),5.62,30.4,5.68,6.17,0xe2d8c6,0);
        for (const z of [-12,-4,4,12]) m.box(q(z),5.7,1.25,-.81,5.68,0xaea594,0);
        for (const z of [-8,0,8]) {
          m.box(q(z),5.51,3.6,1.75,3.28,0x514e47,0);
          for (let h=1.86;h<3.28;h+=.22) m.box(q(z),5.58,3.62,h,h+.09,0x878378,0);
        }
      }
    }),
  ];
  const runs:Plan['runs'] = [];
  for (const t of [0,length]) {
    runs.push({stations:[t],layers:[{model:'pier'}]});
    for (const side of signs) {
      const mount = {stations:[t],offset:side*tower.offset,mirror:side<0};
      runs.push({...mount,detail:{range:tower.detail,box:tower.clearance},layers:[{model:'shaft'},
        ...tower.splices.map(lift => ({model:'splice',graded:true,lift,near:true})),{model:'beacon'}]},
        {...mount,layers:[{model:'brackets',graded:true}]});
    }
    runs.push({stations:[t],layers:[...s.portals.map(lift => ({model:lift<80 ? 'portal-9' : 'portal-6',lift})),
      {model:'crosshead',graded:true}]});
  }
  runs.push({stations:[-sideSpan-11,length+sideSpan+11],layers:[{model:'anchorage',graded:true,
    footing:{width:39,depth:32,bottom:-3,top:-3.99,color:0xa09788}}]});
  return checked({id:'suspension',start:south,end:north,deck:walk.id,range:s.visibility,models,runs,
    cables:{...cable,backstay:sideSpan,offset:s.cableOffset,low:s.cableLow,high:s.cableHigh,color:red,
      collar:{...cable.collar,color:oxide}}});
}

function twin({start,end,anchor,halfRun,halfMain,length,visibility,pitch,width,decks:[lo,hi],braces,cable}:Site['bay'],steel:number) {
  const w = width/2,n = halfRun/pitch,k = halfMain/pitch;
  const models = [
    template('tower',m => {
      m.box(origin,width+9,23,-4,7,0x9c9a8a,0);
      for (const side of signs) m.box(point(side*w,0),5,7,7,cable.high+2,steel,0);
      for (const y of braces) {
        m.box(origin,width-2,5,y,y+3,steel,0);
        for (const side of signs) m.rod(point(side*(w-1),0),y,point(-side*(w-1),0),y+22,1,steel);
      }
    }),
    template('wires',m => {
      const height = (i:number) => Math.abs(i)>k ? cable.end+(cable.high-cable.end)*((n-Math.abs(i))/(n-k))**cable.power
        : cable.low+(cable.high-cable.low)*(i/k)**2;
      for (let i=-n;i<n;i++) for (const side of signs) {
        const a = point(side*w,pitch*i);
        m.rod(a,height(i),point(side*w,pitch*(i+1)),height(i+1),.77,steel);
        m.rod(a,hi,a,height(i),.16,steel);
      }
    }),
    template('centre',m => m.box(origin,width+7,55,-4,cable.low,0xaca99b,0)),
    template('deck',m => {
      const r = w+.5;
      for (const y of [lo,hi]) m.solid([point(-r,length),point(r,length),point(r,0),point(-r,0)],y-1.5,y,steel);
    }),
    template('truss',m => {
      for (const side of signs) {
        const x = side*w;
        m.rod(point(x,0),lo,point(x,pitch/2),hi,.49,steel);
        m.rod(point(x,pitch/2),hi,point(x,pitch),lo,.49,steel);
      }
    }),
  ];
  const runs:Plan['runs'] = [];
  for (const mid of [anchor-halfRun,anchor+halfRun]) runs.push(
    {stations:[mid-halfMain,mid+halfMain],layers:[{model:'tower'}]},
    {stations:[mid],layers:[{model:'wires'}]});
  runs.push({stations:[anchor],layers:[{model:'centre'}]}, {stations:[0],layers:[{model:'deck'}]},
    {stations:Array.from({length:length/pitch},(_,i) => i*pitch),layers:[{model:'truss'}]});
  return checked({id:'twin',start,end,range:visibility,models,runs});
}

export function crossingModels(site:Site,design:Design) {
  const {oxide,orange,red,shadow,steel} = design;
  return {main:towers(site.span,design),bay:twin(site.bay,steel),paint:{oxide,orange,red,shadow}};
}
