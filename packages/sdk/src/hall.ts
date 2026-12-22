import {readAssembly,readPlanting,checkPassage,type Assembly,type Planting} from './assembly.ts';
import {readLatticeSection,type LatticeFrame,type LatticeSection} from './lattice-section.ts';
import {readDetailMounts,type DetailMounts} from './detail.ts';
import {readPerimeter,type Perimeter} from './perimeter.ts';
import {readBasin,type Basin} from './basin.ts';
import {readPlantedStrip,type PlantedStrip} from './planted-strip.ts';
import {readTrestle,type Trestle} from './trestle.ts';

// Hall 1. A floor and roof in one local frame. Parts own both their
// contacts and finish; source order is also draw order. No nested halls.
export type HallPart=
  | {kind:'passage';z:number;model:Assembly}
  | {kind:'plaza';model:Assembly;beds:Planting[]}
  | {kind:'aisle';half:number;length:number;clear:number;model:Assembly;beds:Planting[]}
  | {kind:'perimeter';model:Perimeter}
  | {kind:'signs';rows:['atrium'|'garden',number,number,number,number,number][];paint:string}
  | {kind:'detail';id:string;mounts:DetailMounts}
  | {kind:'basin';radius:number;water:number;seat:number;model:Basin}
  | {kind:'strip';model:PlantedStrip;turf:number;stone:number;ends:number;edge:number;foliage:number[];blooms:number[]}
  | {kind:'trestle';id:string;concrete:number;soffit:number;stripe:number;model:Trestle};

export interface Hall {
  schema:1;at:[number,number];axis:number;count:number;
  roof:number[][];shell:LatticeFrame&{schema:1};section:LatticeSection;
  level:number;floor:number;parts:HallPart[];
}

const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
const rgb=(x:number)=>Number.isInteger(x)&&range(x,0,0xffffff);
const list=(v:unknown[],min:number,max=min)=>Array.isArray(v)&&range(v.length,min,max);
const tag=(s:string)=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s);
function check(ok:unknown,why:string):asserts ok {
  if(!ok)throw Error('Invalid hall: '+why);
}

export function readHall(input:unknown,slots:string[]){
  const h=input as Hall;
  check(h?.schema===1&&Object.keys(h).length===10&&list(h.at,2)&&h.at.every(v=>range(v,-512,512))&&
    range(h.axis,-512,512)&&Number.isInteger(h.count)&&range(h.count,8,192)&&h.shell?.schema===1&&
    range(h.level,-.05,.05)&&rgb(h.floor)&&list(h.parts,1,9),'header');
  const {roof,shell,count}=h;
  const {spring}=readLatticeSection(h.section,roof,shell,slots);
  const [width,depth,,height]=roof.at(-1)!,[w,d]=roof[spring];
  check(roof.every(row=>row[3]>=height),'eave');
  const seen=new Set<string>();
  let open:Set<number>|undefined;
  for(const [i,p] of h.parts.entries()){
    const name='parts.'+i;
    check(p&&typeof p==='object'&&!seen.has(p.kind),name+': duplicate or missing part');
    seen.add(p.kind);
    const fields=(n:number)=>check(Object.keys(p).length===n,name+': fields');
    try{
      switch(p.kind){
        case 'passage':case 'plaza':case 'aisle':{
          const model=readAssembly(p.model);
          for(const {parts,id} of model.groups)for(const {color} of parts)
            check(typeof color!=='string'||slots.includes(color),id+': paint');
          if(p.kind==='passage'){
            fields(3);check(range(p.z,-512,0),'passage');
          }else{
            readPlanting(p.beds,model);
            if(p.kind==='plaza')fields(3);
            else{
              fields(6);
              check(Math.hypot(p.half/w,p.length/(2*d))<Math.cos(Math.PI/count),'aisle outside wall');
              checkPassage(model,{half:p.half,length:p.length,clear:p.clear,height});
            }
          }
          break;
        }
        case 'perimeter':{
          fields(2);
          const wall=readPerimeter(p.model,{count,width,depth});
          const first=wall.model.rings[0];
          check(first[0]===w&&first[1]===d&&wall.model.wall[0][3]===height,'wall join');
          for(const m of [...wall.model.wall,...wall.model.upper]){
            const paint=m[0]==='face'||m[0]==='band'?m[4]:m[5];
            check(typeof paint!=='string'||slots.includes(paint),'wall paint');
          }
          open=wall.open;
          break;
        }
        case 'signs':
          fields(3);
          check(slots.includes(p.paint)&&list(p.rows,1,12)&&p.rows.every(row=>list(row,6)&&
            (row[0]==='atrium'||row[0]==='garden')&&row[1]!==row[2]&&
            range(row[1],-512,512)&&range(row[2],-512,512)&&range(row[3],-512,512)&&
            range(row[4],2.4,128)&&range(row[5],2.4,128)&&row[4]<row[5]),'sign');
          break;
        case 'detail':
          fields(3);check(tag(p.id),'detail');
          readDetailMounts(p.mounts,[0,2.4,-256,256,128,256]);break;
        case 'basin':{
          fields(5);
          const [r,b,,y]=roof[0];
          check(r===b&&r<p.radius&&rgb(p.seat)&&rgb(p.water),'basin');
          readBasin(p.model,{radius:p.radius,extent:Math.min(w,d),paints:[...slots,'water','seat'],
            opening:{radius:r,height:y,sections:shell.sections.far}});
          break;
        }
        case 'strip':
          fields(8);
          check([p.turf,p.stone,p.ends,p.edge].every(rgb)&&list(p.foliage,1,6)&&p.foliage.every(rgb)&&
            list(p.blooms,2)&&p.blooms.every(rgb),'plant paint');
          readPlantedStrip(p.model,p.foliage.length);break;
        case 'trestle':
          fields(6);check(tag(p.id)&&[p.concrete,p.soffit,p.stripe].every(rgb),'trestle');
          readTrestle(p.model,[...slots,'concrete','soffit']);break;
        default:throw Error('Unknown part');
      }
    }catch(e){throw Error(name+' ('+p.kind+'): '+(e as Error).message);}
  }
  check(open&&open.size,'missing perimeter or opening');
  return {hall:h,open};
}
export type CheckedHall=ReturnType<typeof readHall>;
