import {z} from 'zod';
import {span} from '../../packages/sdk/src/span.ts';
import {structure,type Structure} from '../../packages/sdk/src/structure.ts';
import {CourtError} from '../compiler.ts';
import {color,coordinate,distance2,point as position,size,surveyedWay,surveyPoints} from './shapes.ts';
import {members} from './structures.ts';

export type Plan = z.input<typeof span>;
export const origin = {x:0,z:0}, signs = [-1,1];
export const point = (x:number,z:number) => ({x,z});
export function template(id:string, build:(m:ReturnType<typeof members>)=>void) {
  const m = members();
  build(m);
  return {id,center:origin,parts:m.parts};
}
export function checked(plan:Plan) {
  const result = span.safeParse(plan);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new CourtError(plan.id+': '+issue.path.join('.')+': '+issue.message);
}

// Two cable runs meet at the common anchorage. Truss bays close at both ends.
export const twinDeck = z.strictObject({start:position, end:position, visibility:z.number().positive().max(12000),
  length:z.int().min(2800).max(5000), anchor:coordinate, halfRun:z.int().min(100).max(1250), halfMain:size,
  pitch:z.int().min(10).max(100), width:size.min(10), decks:z.tuple([size,size]), braces:z.array(size).min(1).max(16),
  cable:z.strictObject({low:size,high:size,end:size,power:z.number().min(1).max(3)}),
}).refine(({start,end,length,anchor,halfRun,halfMain,pitch,decks:[lower,upper],braces,cable}) =>
  Math.abs(Math.hypot(end.x-start.x,end.z-start.z)-length) < 10 && halfMain < halfRun &&
  anchor >= 2*halfRun && anchor+2*halfRun <= length && !(length%pitch) && !(halfRun%pitch) &&
  length/pitch<=256 && lower<upper && upper<Math.min(cable.low,cable.end) && cable.high>Math.max(cable.low,cable.end) &&
  braces.every((h,i) => h+22<=cable.high && (!i || h>=braces[i-1]+22)), 'Invalid bay crossing');

export function twin({start,end,anchor,halfRun,halfMain,length,visibility,pitch,width,decks:[lo,hi],braces,cable}:z.output<typeof twinDeck>,steel:number,terminus?:Structure) {
  const w = width/2,n = halfRun/pitch,k = halfMain/pitch;
  const models:Plan['models'] = [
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
  if(terminus){
    const {schema:_,...model}=terminus;
    models.push(model);
    runs.push({stations:[0,length],layers:[{model:model.id}]});
  }
  return checked({id:'twin',start,end,range:visibility,models,runs});
}

// Replace the visible ribbons only, never their traffic or access rules.
export const scenic=z.strictObject({
  schema:z.literal(1),twin:twinDeck,steel:color,terminus:structure.optional(),
  replace:z.array(surveyedWay).min(1).max(16).optional(),
}).refine(({twin:{start,end},replace=[]})=>
  new Set(replace.map(w=>w.way)).size===replace.length&&replace.every(w=>
    w.kind==='motorway'&&w.grade>0&&(w.flags&32)!==0&&!(w.flags&64)&&
    surveyPoints(w).every(p=>distance2(p,start,end)<=150**2)),'Invalid scenic span replacement')
  .transform(({schema,twin:recipe,steel,terminus,replace})=>({schema,span:twin(recipe,steel,terminus),replace}));
