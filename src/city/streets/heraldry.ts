import {count,fields,range,tuple} from '../design-checks.ts';

// Across [first,end) folds, interpolate the top and hem from left to right.
type Band=[first:number,end:number,topLeft:number,topRight:number,hemLeft:number,hemRight:number,lift:number,paint:number];
export interface Motif {folds:number;bands:Band[]}
export type Motifs=Record<string,Motif>;
export type Flag=string|null;
export type Pair=[left:Flag,right:Flag];

export function checkMotifs(book:Motifs){
  if(!book||typeof book!=='object'||Array.isArray(book)||Object.keys(book).length>16)throw Error('Invalid motifs');
  for(const [name,m] of Object.entries(book)){
    if(!/^[a-z][a-z0-9-]{0,23}$/.test(name)||!fields(m,2)||!count(m.folds,1,12)||
      !Array.isArray(m.bands)||!count(m.bands.length,1,12))throw Error('Invalid motif');
    let patches=0;
    for(const band of m.bands){
      if(!tuple(band,8))throw Error('Invalid motif band');
      const [i,j,a,b,c,d,lift,paint]=band;
      if(!count(i,0,m.folds-1)||!count(j,i+1,m.folds)||!range(a,0,c)||!range(b,0,d)||c>1||d>1||
        a===c&&b===d||!range(lift,0,.02)||!count(paint,0,0xffffff)||(patches+=j-i)>24)throw Error('Invalid motif band');
    }
  }
}

export function flags(book:Motifs,slots:Flag[],n:number){
  if(!Array.isArray(slots)||slots.length!==n)return false;
  for(const id of slots)if(id!==null&&(typeof id!=='string'||!Object.hasOwn(book,id)))return false;
  return true;
}
