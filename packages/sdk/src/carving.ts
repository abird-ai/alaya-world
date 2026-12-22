// Carving 1 · local metres along, across, up. Reflect the placement
// of a turned solid, not its winding. No nested groups or model lookups.
type Paint=string|number;
type XYZ=[number,number,number];
type Stroke={x:number;z:number;y:number;pitch:number};
type Part=
  | {kind:'oval';center:XYZ;radii:XYZ;color:Paint}
  | {kind:'swell';radius:number;inset:number;squeeze:number;base:number;rise:number;crest:number;
      lobes:number;phase:number;bands:Paint[]}
  | {kind:'spindle';radius:number;bulge:number;squeeze:number;lean:number;start:number;base:number;height:number;
      scales:{rows:number;columns:number;curve:number;overlap:number;lip:number;relief:number};
      color:Paint;tiles:Paint[]}
  | {kind:'vane';x:number;sweep:number;reach:number;taper:number;z:number;width:number;curl:number;fold:number;
      y:number;tilt:number;height:number;cut:number;sag:number;ribs:number;relief:number;rim:number;
      color:Paint;stripes:Paint[]}
  | {kind:'fringe';near:number;far:number;start:number;arc:number;curl:number;bow:number;radius:number;
      flare:number;tip:number;ridge:number;front:number;back:number;chin:number;lift:number;neck:number;
      slope:number;ends:number[];x:number;squeeze:number;top:number;power:number;skew:number;stripes:Paint[]}
  | {kind:'arch';x:number;sweep:number;bow:number;z:number;width:number;y:number;tilt:number;lift:number;arch:number;color:Paint}
  | {kind:'comb';count:number;root:Stroke;tip:Stroke;radius:number;color:Paint}
  | {kind:'pin';x:number;z:number;tip:number;root:number;low:number;high:number;color:Paint};
export interface Carving {
  schema:1;
  groups:{sides:(-1|1)[];parts:Part[]}[];
}
const list=(a:unknown[],n:number)=>Array.isArray(a)&&a.length>0&&a.length<=n;
const count=(x:number,n:number)=>Number.isInteger(x)&&x>=1&&x<=n;
const finite=(x:number)=>Number.isFinite(x)&&Math.abs(x)<=32;
const fields=(v:object,n:number)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===n;
function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error('Invalid carving: '+why);
}

// Bound both densities before sampling. The host owns the plinth and
// visitor clearance, never inferred from the tessellated surface.
export function readCarving(input:unknown,palette:Record<string,number>,radius:number,height:number){
  const model=input as Carving;
  const paint=(c:Paint)=>typeof c==='string'?Object.hasOwn(palette,c):
    Number.isInteger(c)&&c>=0&&c<=0xffffff;
  const stripe=(a:Paint[])=>list(a,16)&&a.every(paint);
  const stroke=(r:Stroke)=>fields(r,4)&&[r.x,r.z,r.y,r.pitch].every(finite);
  check(fields(model,2)&&model.schema===1&&list(model.groups,16),'groups');
  check(finite(radius)&&radius>0&&finite(height)&&height>0,'bounds');
  function fit(r:number,lo:number,hi:number){
    check(r<=radius&&lo>=0&&lo<=hi&&hi<=height,'outside mount');
  }
  let quads=0;
  for(const g of model.groups){
    check(fields(g,2)&&list(g.sides,2)&&g.sides.every(s=>s===1||s===-1)&&
      g.sides[0]!==g.sides[1]&&list(g.parts,32),'group');
    const add=(n:number)=>{quads+=n*g.sides.length;};
    for(const p of g.parts){
      check(p&&typeof p==='object'&&(p.kind==='swell'||p.kind==='fringe'||paint(p.color)),'paint');
      switch(p.kind){
        case 'oval':
          check(fields(p,4)&&list(p.center,3)&&p.center.length===3&&p.center.every(finite)&&
            list(p.radii,3)&&p.radii.length===3&&p.radii.every(v=>finite(v)&&v>0),'oval');
          fit(Math.hypot(p.center[0],p.center[1])+Math.max(p.radii[0],p.radii[1]),
            p.center[2]-p.radii[2],p.center[2]+p.radii[2]);
          add(98);break;
        case 'swell':
          check(fields(p,10)&&[p.radius,p.inset,p.squeeze,p.base,p.rise,p.crest,p.phase].every(finite)&&
            count(p.lobes,24)&&stripe(p.bands)&&p.rise>=0&&p.inset>=0&&p.radius>p.inset*p.bands.length&&p.squeeze>0,'swell');
          fit(p.radius*Math.max(1,p.squeeze),p.base-Math.abs(p.crest),p.base+p.rise*p.bands.length+Math.abs(p.crest));
          add(36*p.bands.length);break;
        case 'spindle':{
          const s=p.scales;
          check(fields(p,11)&&[p.radius,p.bulge,p.squeeze,p.lean,p.start,p.base,p.height].every(finite)&&
            p.radius>0&&p.height>0&&p.squeeze>0&&stripe(p.tiles)&&fields(s,6)&&
            count(s.rows,24)&&count(s.columns,24)&&s.columns>=4&&
            [s.curve,s.overlap,s.lip,s.relief].every(finite)&&s.overlap>0,'spindle');
          const end=(s.rows-1+s.curve+s.overlap)/s.rows;
          check(s.curve>=0&&s.lip>=0&&s.relief>=0&&end>=1,'tile');
          fit(Math.abs(p.start)+Math.abs(p.lean)*end+(p.radius+Math.abs(p.bulge)+s.lip+s.relief)*Math.max(1,p.squeeze),
            p.base,p.base+p.height*end);
          add(100+8*s.rows*s.columns);break;
        }
        case 'vane':
          check(fields(p,19)&&[p.x,p.sweep,p.reach,p.taper,p.z,p.width,p.curl,p.fold,p.y,p.tilt,
            p.height,p.cut,p.sag,p.relief,p.rim].every(finite)&&p.cut<p.height&&p.taper<p.reach&&
            count(p.ribs,8)&&stripe(p.stripes),'vane');
          check(Math.min(p.taper,p.cut,p.width,p.curl,p.fold,p.sag,p.rim,p.relief,p.tilt)>=0,'vane profile');
          fit(Math.hypot(Math.max(Math.abs(p.x),Math.abs(p.x+p.sweep))+p.reach,
            Math.abs(p.z)+p.width+p.curl+p.fold+p.rim+p.relief),p.y-p.sag,p.y+p.tilt+p.height);
          add(96+18*p.ribs);break;
        case 'fringe':
          check(fields(p,24)&&[p.start,p.arc,p.curl,p.bow,p.radius,p.flare,p.tip,p.ridge,p.front,p.back,p.chin,
            p.lift,p.neck,p.slope,p.x,p.squeeze,p.top,p.power,p.skew].every(finite)&&
            count(p.near,24)&&count(p.far,p.near)&&p.power>0&&p.front<p.back&&stripe(p.stripes)&&
            list(p.ends,16)&&p.ends.every(y=>finite(y)&&y<p.top),'fringe');
          check(p.skew>=0&&p.squeeze>0&&p.radius>0&&Math.min(p.flare,p.tip,p.ridge)>=0,'fringe profile');
          const ends=[p.chin,p.chin+p.lift,p.neck,p.neck+p.slope,...p.ends];
          fit(Math.abs(p.x)+(p.radius+p.flare+p.tip+p.ridge)*Math.max(1,p.squeeze),
            Math.min(...ends)-p.skew,Math.max(p.top,...ends));
          add(p.near*50);break;
        case 'arch':
          check(fields(p,11)&&[p.x,p.sweep,p.bow,p.z,p.width,p.y,p.tilt,p.lift,p.arch].every(finite),'arch');
          fit(Math.hypot(Math.abs(p.x)+Math.abs(p.sweep)+Math.abs(p.bow),Math.abs(p.z)+Math.abs(p.width)),
            p.y+Math.min(0,p.tilt)+Math.min(0,p.lift)-Math.abs(p.arch),p.y+Math.max(0,p.tilt)+Math.max(0,p.lift)+Math.abs(p.arch));
          add(24);break;
        case 'comb':
          check(fields(p,6)&&count(p.count,16)&&stroke(p.root)&&stroke(p.tip)&&finite(p.radius)&&p.radius>0&&
            (p.root.x!==p.tip.x||p.root.z!==p.tip.z),'comb');
          for(const q of [p.root,p.tip]){
            const y=q.y+q.pitch*(p.count-1);
            fit(Math.hypot(q.x,q.z)+p.radius,Math.min(q.y,y)-p.radius,Math.max(q.y,y)+p.radius);
          }
          add(2*p.count);break;
        case 'pin':
          check(fields(p,8)&&[p.x,p.z,p.tip,p.root,p.low,p.high].every(finite)&&p.low<p.high&&p.tip>0&&p.root>0,'pin');
          fit(Math.hypot(p.x,p.z)+Math.max(p.tip,p.root),p.low,p.high);
          add(7);break;
        default:throw Error('Invalid carving part');
      }
      check(quads<=8192,'surface budget');
    }
  }
  return model;
}
