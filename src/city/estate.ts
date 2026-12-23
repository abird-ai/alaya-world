import {count,fields,range,tuple} from './design-checks.ts';

type Pair=[number,number];
type Triple=[number,number,number];
type Four=[number,number,number,number];
type Five=[number,number,number,number,number];
type Rail=[...Five,'trim'|'recess'|'plinth'];

export interface EstateDesign {
  exterior:{
    ground:{minimum:number;plinth:Pair;ledge:Triple;pier:Pair;panel:Four;glass:Five;rails:Rail[];marks:[...Five,number,number]};
    plate:{centre:number;frame:Triple;face:Pair;ink:Pair;digit:Five};
    upper:{minimum:number;accent:number;fin:Triple;light:Pair;slats:number[];blade:Triple;mullion:Triple;hood:Triple;ribbon:Pair};
    crown:{minimum:number;parapet:number;cap:Pair;course:Triple;posts:number[];pier:Four;crest:Five};
  };
  garden:{
    starts:number[];shadow:Pair;tile:number;path:number;pavers:Pair;
    bed:Pair;rim:Pair;mulch:Four;size:Pair;foliage:Triple;flowers:Triple;bloomEvery:number;
    contact:Pair;trunk:Pair;heights:number[];forms:number[];
  };
}
interface Family {baseHeight:number;pitch:number;parapet:number;bays:string[]}
interface Drawing {
  ledge:number;stripe:number;glazing:number;frame:number;sign:number;height:number;digit:number;
  sill:number;lintel:number;inlay:number;width:number;bed:number;cap:number;radius:number;leaf:number;plants:number;
}

function check(ok:unknown,part:string):asserts ok{
  if(!ok)throw Error('Invalid estate '+part);
}
const sizes=(v:number[],n:number,max:number)=>tuple(v,n)&&v.every(x=>x>0&&x<=max);
const cycle=(a:number[],max:number)=>Array.isArray(a)&&count(a.length,1,max)&&a.every(Number.isFinite);
const fractions=(a:number[],max:number)=>cycle(a,max)&&a.every((v,i)=>v<1&&v>(i?a[i-1]:0));

// Reader 3 owns the survey, family and walk. The city supplies only
// construction and planting for that exact, independently selected body.
export function readEstate(input:unknown,root:string,kit:Family,blocks:number,d:Drawing){
  const design=input as EstateDesign&{schema:1;root:string};
  check(d&&fields(design,4)&&design.schema===1&&design.root===root&&/^[a-f0-9]{64}$/.test(root)&&
    fields(design.exterior,4)&&fields(design.garden,16),'selection');
  const {ground:g,plate:p,upper:u,crown:c}=design.exterior;
  const {baseHeight:base,pitch,parapet}=kit;
  // Low relief never projects through the 12 cm contact skin.
  const relief=(offset:number,depth:number)=>offset>=0&&depth>0&&offset+depth/2<=.12;
  const fits=(y:number,h:number)=>h>0&&y>=h/2&&y+h/2<=base;
  check(fields(g,8)&&range(g.minimum,1.4,3)&&sizes(g.plinth,2,1)&&relief(0,g.plinth[1])&&
    sizes(g.ledge,3,1)&&g.ledge[1]+1e-9>=g.ledge[0]+d.stripe/2&&sizes(g.pier,2,.45)&&relief(0,g.pier[1])&&
    sizes(g.panel,4,base)&&fits(g.panel[0],g.panel[2])&&relief(g.panel[1],g.panel[3])&&
    sizes(g.glass,5,base)&&fits(g.glass[0],d.glazing)&&relief(g.glass[1],g.glass[2])&&
    g.glass[1]-g.glass[2]/2>g.panel[1]+g.panel[3]/2&&g.glass[3]+g.glass[4]<=1.4,'ground storey');
  check(Array.isArray(g.rails)&&count(g.rails.length,1,6)&&g.rails.every(v=>Array.isArray(v)&&v.length===6&&
    v.every((x,i)=>i===5||Number.isFinite(x))&&fits(v[0],v[3])&&relief(v[1],v[4])&&range(v[2],.3,1)&&
    ['trim','recess','plinth'].includes(v[5]))&&sizes(g.marks,7,6),'ground rails');
  const [n,y,step,offset,width,height,depth]=g.marks;
  check(count(n,1,6)&&fits(y,height)&&fits(y+step*(n-1),height)&&step>height&&width<=.5&&relief(offset,depth),'pier marks');
  check(fields(p,5)&&sizes(p.frame,3,3)&&sizes(p.face,2,.2)&&sizes(p.ink,2,.2)&&sizes(p.digit,5,1)&&
    range(p.centre,g.plinth[0]+p.frame[1]/2,base-g.ledge[0]-p.frame[1]/2)&&p.frame[1]>d.height&&
    p.frame[0]>g.glass[1]+g.glass[2]/2&&relief(p.frame[0],p.frame[2])&&relief(...p.face)&&relief(...p.ink)&&
    p.frame[0]+p.frame[2]/2<p.face[0]&&p.face[0]+p.face[1]/2<p.ink[0],'number plate');
  const [dx,dy,stroke,w,h]=p.digit;
  check(stroke<Math.min(dx,dy)&&Math.max(dx+stroke/2,w/2)<d.digit/2&&
    d.digit+Math.max(dx+stroke/2,w/2)<d.sign/2&&Math.max(2*dy+stroke/2,dy+h/2)<d.height/2,'digits');
  check(fields(u,9)&&range(u.minimum,g.minimum,4)&&range(u.accent,.5,u.minimum)&&sizes(u.fin,3,.4)&&
    sizes(u.light,2,1.5)&&u.light[0]+u.light[1]<=1.5&&fractions(u.slats,6)&&sizes(u.blade,3,.3)&&
    sizes(u.mullion,3,.25)&&sizes(u.hood,3,.6)&&sizes(u.ribbon,2,.65)&&u.ribbon[0]<pitch*d.sill,'upper bays');
  const opening=pitch*(1-d.sill)-d.lintel;
  check(u.slats.every((v,i)=>(v-(i?u.slats[i-1]:0))*opening>=u.blade[1])&&
    (1-u.slats.at(-1)!)*opening>=u.blade[1]/2&&u.hood[1]/2<=d.lintel,'screen spacing');
  check(fields(c,7)&&range(c.minimum,4,10)&&range(c.parapet,.1,.5)&&sizes(c.cap,2,.6)&&c.cap[0]<parapet&&
    sizes(c.course,3,.7)&&c.course[1]/2<=c.course[0]+parapet&&fractions(c.posts,6)&&sizes(c.pier,4,1)&&
    sizes(c.crest,5,.8)&&c.crest[0]>=c.crest[3]/2&&c.crest[0]+c.crest[3]/2<=parapet,'parapet');
  const a=design.garden;
  check(tuple(a.starts,blocks)&&a.starts.every(i=>count(i,0,kit.bays.length-1))&&
    tuple(a.shadow,2)&&a.shadow.every(x=>Math.abs(x)<=8)&&range(a.path,d.width,4)&&
    range(a.tile,a.path/2,2)&&a.tile>d.inlay&&sizes(a.pavers,2,1.2)&&a.pavers[0]+a.pavers[1]<=1.3,'paving');
  // Shrink within the reader's reserved square, never widen into the walk.
  check(sizes(a.bed,2,1)&&sizes(a.rim,2,1)&&a.bed[0]<=a.bed[1]/2&&a.bed[0]+a.bed[1]/2>=a.rim[0]-a.rim[1]/2&&
    tuple(a.contact,2)&&range(a.contact[0],d.cap/2,1.55)&&range(a.contact[1],a.rim[0]+a.rim[1]/2,1.4)&&
    sizes(a.trunk,2,10)&&a.trunk[0]>=.2&&a.trunk[0]<=.4&&a.trunk[1]>=3,'planter contact');
  check(tuple(a.mulch,4)&&range(a.mulch[0],0,2)&&range(a.mulch[1],-Math.PI,Math.PI)&&
    range(a.mulch[2],1,5)&&range(a.mulch[3],1,5)&&sizes(a.size,2,1.5)&&a.size[0]+a.size[1]<=1.6&&
    sizes(a.foliage,3,1)&&sizes(a.flowers,3,1.5)&&a.foliage[0]<a.flowers[0]&&a.flowers[0]<=a.contact[1]&&
    d.radius+Math.max(a.foliage[2],a.flowers[2])<=a.contact[0]&&count(a.bloomEvery,1,d.plants)&&
    cycle(a.heights,16)&&a.heights.every(v=>range(v,a.trunk[1],20))&&
    cycle(a.forms,16)&&a.forms.every(v=>count(v,0,2)),'planting');
  return design;
}
