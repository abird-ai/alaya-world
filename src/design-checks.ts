export const fields=(o:object,n:number)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===n;
export const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
export const count=(x:number,a:number,b:number)=>Number.isInteger(x)&&range(x,a,b);
export const tuple=(v:number[],n:number)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
