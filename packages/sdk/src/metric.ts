// A signed lattice of local roots. Its origin and units belong to the frame.
// Use exact dyadic widths so shared edges agree at every supported level.
export type Axes=readonly [number,number]|readonly [number,number,number];
const maxLevel=30;
function coordinates(a:Axes){
  if(a.length!==2&&a.length!==3)throw Error('Expected two or three axes');
}
function cell(a:Axes){
  coordinates(a);
  for(const n of a)if(!Number.isSafeInteger(n)||Math.abs(n)>=2**51)throw Error('Cell outside local grid');
}
function map(a:Axes,f:(n:number,axis:number)=>number):Axes{
  return a.length===2?[f(a[0],0),f(a[1],1)]:[f(a[0],0),f(a[1],1),f(a[2],2)];
}

export function metricGrid(rootWidth:number,level=0){
  if(!Number.isSafeInteger(rootWidth)||rootWidth<1||2**Math.round(Math.log2(rootWidth))!==rootWidth||
    !Number.isInteger(level)||level<0||level>maxLevel)throw Error('Invalid metric grid');
  const size=rootWidth/2**level;
  // The scalar path is shared with packed worker indexes. No tuple per point.
  function index(value:number){
    const n=Math.floor(value/size);
    if(!(Math.abs(n)<2**51))throw Error('Point outside local grid');
    return n===0?(value<0?-1:0):n;
  }
  function locate(p:Axes){coordinates(p);return map(p,index);}
  function bounds(c:Axes){
    cell(c);
    return {min:map(c,n=>n*size),max:map(c,n=>(n+1)*size)};
  }
  function parent(c:Axes){
    cell(c);
    return level===0?undefined:map(c,n=>Math.floor(n/2));
  }
  function children(c:Axes){
    cell(c);
    const result:Axes[]=[];
    if(level===maxLevel)return result;
    for(let mask=0;mask<2**c.length;mask++){
      const child=map(c,(n,i)=>2*n+((mask>>i)&1));
      cell(child);result.push(child);
    }
    return result;
  }
  // Edge neighbors on a plane, face neighbors in a volume. No diagonals.
  function neighbors(c:Axes){
    cell(c);
    const result:Axes[]=[];
    for(let axis=0;axis<c.length;axis++)for(const step of [-1,1]){
      const other=map(c,(n,i)=>i===axis?n+step:n);
      cell(other);result.push(other);
    }
    return result;
  }
  // Closed query, half-open cells. Return an inclusive range; never materialize
  // a list proportional to the area of a zoomed-out map.
  function intersect(min:Axes,max:Axes){
    const first=locate(min),last=locate(max);
    if(min.length!==max.length||min.some((v,i)=>v>max[i]))throw Error('Invalid grid bounds');
    return {first,last};
  }
  return Object.freeze({level,size,index,locate,bounds,parent,children,neighbors,intersect});
}
