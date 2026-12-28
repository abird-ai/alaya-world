import {z} from 'zod';
import {planarLength,color,point,size} from '../../shapes.ts';
import type {Frontage} from '../../../../packages/sdk/src/index.ts';

const steps = z.int().min(3).max(32);
export const barrel = z.strictObject({
  rise:size,steps,fascia:size,stripes:z.array(color).min(1).max(8),
});
export const skylight = z.strictObject({bay:size.min(1),edge:z.int().min(0).max(15),width:size,lift:size});

export function barrelProfile(base:number,{rise,steps,...style}:z.output<typeof barrel>) {
  return {base,...style,trim:'pearl',end:'aluminium',heights:Array.from({length:steps+1},(_,j)=>base+rise*Math.sin(Math.PI*j/steps))};
}

const count=z.int().min(1).max(128);
export const frame = z.strictObject({
  wall:color,skirt:size,depth:size,foot:size,outer:size,inner:size,lift:size,crown:size,half:size,tie:size,
  bays:count,nearRows:count,farRows:count,
});

type P = z.output<typeof point>;
type Skin<K extends string> = Extract<Frontage['skin'],{kind:K}>;
// Resolve the two sampling grids once. The arches can lean independently
// of the rise, and the frame can flare beyond the skin on either side.
export function sweep(r:P[],s:Skin<'glasshouse'>,f:z.output<typeof frame>) {
  const {cut,bow,fan,sections,sill,glass,rib}=s;
  const dx=r[cut].x-r[0].x,dz=r[cut].z-r[0].z,length=planarLength(dx,dz);
  function profile(n:number,rows:number) {
    const samples=Array.from({length:n+1},(_,i)=>{
      const v=i*Math.PI/n,h=Math.sin(v);
      return {t:.5-.5*Math.cos(v)-bow*h*h,h,out:(1-2*i/n)*(i===0 ? f.outer : f.inner),lift:f.lift+f.crown*h};
    });
    return {rows,samples};
  }
  return {kind:'sweep' as const,trim:'pearl',brace:'silver',axis:{x:dx/length,z:dz/length},sill,glass,rib,
    sections:sections.map((q,j)=>({...q,sweep:(j/(sections.length-1)-.5)*q.rise*fan})),
    bays:f.bays,depth:f.depth,foot:f.foot,half:f.half,tie:f.tie,
    near:profile(s.near,f.nearRows),far:profile(s.far,f.farRows)};
}

export function folds(s:Skin<'pleats'>,bays:number) {
  const {center,base,rise,lip,lift,glass,shade,fold}=s;
  const profile=(n:number)=>Array.from({length:n+1},(_,j)=>{
    const v=j/n*Math.PI/2;
    return {scale:Math.cos(v),y:base+rise*Math.sin(v)};
  });
  return {kind:'folds' as const,center,lip,lift,glass,shade,fold,bays,near:profile(s.near),far:profile(s.far)};
}
