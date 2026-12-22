// Basin 1. The host sets the solid radius and may require the fall
// to meet a circular opening. Apron and rim use plain Radial 1 courses.
type Band=['band',number,number,number,number,string];
type Edge=['edge',number,number,number,string];
type Pair=[number,number];
export interface Basin {
  schema:1;sections:number;contact:number;
  apron:Band[];
  water:[number,number,string];
  rim:(Band|Edge)[];
  posts:[number,number,number,number,number,string][];
  fall:{rows:Pair[];paint:string};
  spray:{seed:number;count:number;radius:Pair;rise:Pair;foot:Pair;sweep:Pair;paint:string}[];
}
interface Site {
  radius:number;extent:number;paints:string[];
  opening?:{radius:number;height:number;sections:number};
}

function check(value:unknown,where:string):asserts value {
  if(!value)throw Error('Invalid basin: '+where);
}
const fields=(o:object,n:number)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===n;
const list=(a:unknown[],min:number,max=min)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
const range=(x:number,lo:number,hi:number)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const count=(x:number,lo:number,hi:number)=>Number.isInteger(x)&&range(x,lo,hi);
const size=(x:number,max:number)=>range(x,.001,max);
const pair=(a:Pair,max:number)=>list(a,2)&&a.every(x=>range(x,0,max));

export function readBasin(input:unknown,{radius,extent,paints,opening}:Site):Basin {
  const b=input as Basin;
  const paint=(key:string)=>typeof key==='string'&&paints.includes(key);
  check(fields(b,9)&&b.schema===1&&count(b.sections,12,128)&&size(b.contact,4)&&
    size(radius,128)&&range(extent,radius,256),'header');
  const {sections:n,water,rim,apron,posts,fall,spray}=b;
  check(list(water,3)&&size(water[0],radius)&&water[0]<radius&&size(water[1],b.contact)&&paint(water[2]),'water');
  const [wet,level]=water,flat=Math.cos(Math.PI/n);
  check(list(apron,0,16)&&list(rim,2,16)&&list(posts,0,8)&&list(spray,0,8)&&
    fields(fall,2)&&list(fall.rows,2,32)&&paint(fall.paint),'members');
  // One disk, one strip per course and fall interval, two quads per
  // crossed rod and one per spray sheet. Charge before sampling rings.
  let quads=n*(apron.length+rim.length+fall.rows.length);
  for(const [i,c] of apron.entries())
    check(list(c,6)&&c[0]==='band'&&range(c[1],radius,extent)&&range(c[3],c[1]+.001,extent)&&
      size(c[2],.04)&&c[4]===c[2]&&paint(c[5]),'apron.'+i);
  const high=b.contact+.1;
  for(const [i,c] of rim.entries()){
    check(Array.isArray(c)&&size(c[1],radius)&&range(c[2],level,high)&&(c[0]==='edge'?
      list(c,5)&&size(c[3],c[2]+.1)&&paint(c[4]):
      c[0]==='band'&&list(c,6)&&size(c[3],radius)&&c[1]!==c[3]&&range(c[4],level,high)&&paint(c[5])),'rim.'+i);
  }
  const [lip,skirt]=rim;
  check(lip[0]==='band'&&lip[1]===radius&&lip[3]<=wet&&lip[2]===lip[4]&&lip[2]>level&&lip[2]<=b.contact&&
    skirt[0]==='edge'&&skirt[1]===radius&&skirt[2]===lip[2]&&skirt[3]>=lip[2],'unsealed rim');
  for(const [i,p] of posts.entries()){
    check(list(p,6)&&count(p[0],1,n)&&n%p[0]===0&&count(p[1],0,p[0]-1)&&
      range(p[2],0,lip[2])&&range(p[3],lip[2]+.001,high)&&size(p[4],.25)&&paint(p[5]),'posts.'+i);
    quads+=2*n/p[0];
  }
  let last=-1;
  for(const [i,row] of fall.rows.entries()){
    check(list(row,2)&&range(row[0],0,120)&&row[0]>last&&size(row[1],wet),'fall.'+i);
    last=row[0];
  }
  check(fall.rows[0][0]<=level&&last>level,'fall must reach the water');
  if(opening){
    const [y,r]=fall.rows.at(-1)!,[lo,a]=fall.rows.at(-2)!;
    const {height:h,radius:w,sections}=opening;
    // The two polygons need not align. Compare each outer radius
    // with the opposite flat at the crossing, using the coarsest roof.
    const crossing=a+(r-a)*(h-lo)/(y-lo);
    check(count(sections,12,512)&&size(w,128)&&lo<h&&range(y,h,h+.25)&&Math.abs(r-w)<=.08&&
      w-crossing*flat<=.08&&crossing-w*Math.cos(Math.PI/sections)<=.08,'opening');
  }
  let sheets=0;
  for(const [i,s] of spray.entries()){
    check(fields(s,7)&&count(s.seed,0,0xffffffff)&&count(s.count,1,256)&&paint(s.paint)&&
      pair(s.radius,wet)&&s.radius[0]>0&&pair(s.foot,wet)&&s.foot[0]>0&&s.foot[1]<=level+.25&&
      s.radius[0]+s.radius[1]+s.foot[0]<=wet*flat&&pair(s.rise,4)&&s.rise[0]+s.rise[1]<=4&&
      pair(s.sweep,1)&&s.sweep[1]>0&&s.sweep[1]<s.sweep[0],'spray.'+i);
    sheets+=s.count;
  }
  check(sheets<=256&&quads+sheets<=6144,'surface budget');
  return b;
}
