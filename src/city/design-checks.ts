export const fields=(o:object,n:number)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===n;
export const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
export const count=(x:number,a:number,b:number)=>Number.isInteger(x)&&range(x,a,b);
export const tuple=(v:number[],n:number)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);

// First directed wall and vertex count. The worker still checks the
// complete ordered ring and source height against the selected survey.
export function parcelKey(ring:[number,number][]){
  return `${ring[0]}:${ring[1]}:${ring.length}`;
}

// A frontage can span recessed pilasters and shallow bends, not a street corner.
// End zero closes the directed ring. A second elevation cannot claim the same edge.
export function frontSpan(r:[number,number][],i:number,j:number,used:Set<number>){
  if(!count(i,0,r.length-1)||!count(j,0,r.length-1)||i>=(j||r.length))return 0;
  const end=j||r.length,[x,z]=r[i],[u,v]=r[j],w=Math.hypot(u-x,v-z);
  let last=0;
  for(let k=i;k<end;k++){
    const a=r[k][0]-x,b=r[k][1]-z,t=(a*(u-x)+b*(v-z))/w;
    if(used.has(k)||t<last-.05||t>w+.05||Math.abs(a*(v-z)-b*(u-x))>1.2*w)return 0;
    last=t;used.add(k);
  }
  return w;
}
