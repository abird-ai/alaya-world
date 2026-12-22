// Perimeter 1 · closed, concentric runs. Ring 0 is the host's floor;
// ring 1 is the inside of the barrier. Indices advance around the floor.
type Paint=string|number;
type Face=['face',number,number,number,Paint,string[],number];
type Member=Face
  | ['brace'|'post'|'rim',number,number,number,number,Paint]
  | ['band',number,number,number,Paint];

export interface Perimeter {
  schema:1;
  rings:[number,number][];
  gaps:[number,number][];
  wall:Member[];
  upper:Member[];
}
interface Boundary {
  count:number;width:number;depth:number;
  barrier?:{width:number;depth:number;height:number;open:number[]};
}

function check(value:unknown,where:string):asserts value {
  if(!value)throw Error('Invalid perimeter: '+where);
}
const list=(v:unknown[],min:number,max:number)=>Array.isArray(v)&&v.length>=min&&v.length<=max;
const size=(n:number)=>Number.isFinite(n)&&n>0&&n<=512;
const paint=(c:Paint)=>typeof c==='string'?/^[a-z][a-zA-Z0-9]{0,31}$/.test(c):Number.isInteger(c)&&c>=0&&c<=0xffffff;
const finishes=['conservatory','glass','steel','cafe','boutique','salon','books','galleryShop','crystal','balcony'];

// Half-open spans [first, count] can cross the seam. Check neighbouring
// jambs as well: two cuts may not silently merge into one wider opening.
function openings(gaps:number[][],count:number){
  check(Number.isInteger(count)&&count>=8&&count<=192&&list(gaps,0,16),'gaps');
  const open=new Set<number>();
  for(const [i,gap] of gaps.entries()){
    const path='gaps.'+i;
    check(list(gap,2,2)&&gap.every(Number.isInteger),path);
    const [start,n]=gap;
    check(start>=0&&start<count&&n>0&&n<count,path);
    for(let j=-1;j<=n;j++){
      const k=(start+j+count)%count;
      check(!open.has(k),path+': overlapping openings');
      if(j>=0&&j<n)open.add(k);
    }
  }
  return open;
}

export function readPerimeter(input:unknown,{count,width,depth,barrier}:Boundary){
  const p=input as Perimeter;
  check(p?.schema===1&&Object.keys(p).length===5&&list(p.rings,1,12)&&
    list(p.wall,1,16)&&list(p.upper,0,64)&&size(width)&&size(depth),'header');
  const open=openings(p.gaps,count);
  for(const [i,r] of p.rings.entries()){
    check(list(r,2,2)&&r.every(size)&&r[0]<width&&r[1]<depth,'rings.'+i);
    [width,depth]=r;
  }
  const outer=p.wall[0];
  check(outer?.[0]==='face'&&outer[1]===0&&outer[2]===0&&outer[3]>=2.4,'ground face');
  if(barrier){
    check(open.size===barrier.open.length&&barrier.open.every(i=>open.has(i)),'gaps: changed surveyed openings');
    check(p.rings[0][0]===barrier.width&&p.rings[0][1]===barrier.depth&&outer[3]===barrier.height,'barrier');
  }
  const ring=(i:number)=>Number.isInteger(i)&&i>=0&&i<=p.rings.length;
  let surfaces=0;
  for(const layer of ['wall','upper'] as const){
    const wall=layer==='wall',min=wall?0:2.4;
    const level=(y:number)=>Number.isFinite(y)&&y>=min&&y<=128;
    for(const [i,m] of p[layer].entries()){
      const path=layer+'.'+i;
      check(list(m,5,7)&&ring(m[1]),path);
      const [kind,a,b,c]=m;
      if(kind==='band'){
        check(!wall&&m.length===5&&ring(b)&&a<b&&level(c)&&paint(m[4]),path);
      }else if(kind==='face'){
        check(m.length===7&&level(b)&&level(c)&&c>b&&paint(m[4])&&list(m[5],1,32)&&
          m[5].every(f=>finishes.includes(f))&&Number.isInteger(m[6])&&m[6]>=1&&m[6]<=32,path);
      }else{
        check(m.length===6&&(kind==='brace'||kind==='post'||kind==='rim')&&level(b)&&level(c)&&
          (kind==='rim'?b===c&&b-m[4]>=min:b!==c)&&size(m[4])&&m[4]<=1&&paint(m[5]),path);
      }
      check(!wall||a<=1&&b<=outer[3]&&c<=outer[3],path+': outside wall');
      surfaces+=(wall?count-open.size:count)*(kind==='brace'||kind==='post'?2:1);
    }
  }
  check(surfaces<=8192,'surface budget');
  return {model:p,open};
}
