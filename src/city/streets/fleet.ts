import {count,fields,range,tuple} from '../design-checks.ts';

type Point={x:number;z:number};
type Slots<K extends string>=Record<K,number>;
const launchColors=['cream','wood','brass','black','keel','stripe','green','light','window','red','tile','wake','foam','gable'] as const;
const shared=['navy','ivory','gold','red','foam','crest','wake'] as const;
const sailColors=[...shared,'deck','sailor'] as const;
const crewColors=[...shared,'timber','bronze','umber','ochre','copper','black','spray','sweep','oar','caller'] as const;

interface Lap {path:Point[];speed:number;range:number;level:number}
interface Wake {hull:number[][];wake:number;spread:number}
type Team=Lap&{colors:number[]};
export interface Launches extends Lap {
  center:Point;count:number;paint:Slots<typeof launchColors[number]>;
  drawing:Wake&{fenders:number[]}&Slots<'bays'|'cabin'|'pitch'|'halfWidth'|'opening'|'awning'|'rib'|'eave'|'ridge'>;
}
export interface Crews extends Team {
  paint:Slots<typeof crewColors[number]>;
  drawing:Wake&Slots<'rows'|'first'|'pitch'>;
}
export interface Dinghies extends Team {
  paint:Slots<typeof sailColors[number]>;
  drawing:Wake&Slots<'mast'|'jib'|'main'|'foreHeight'|'mainHeight'>;
}
export interface Fleet {schema:1;launches?:Launches;crews?:Crews;dinghies?:Dinghies}

const point=(p:Point)=>fields(p,2)&&range(p.x,-40000,40000)&&range(p.z,-40000,40000);
const positive=(n:number,max:number)=>range(n,0,max)&&n>0;
const color=(n:number)=>count(n,0,0xffffff);
function paint<K extends string>(slots:readonly K[],ink:Slots<K>){
  return fields(ink,slots.length)&&slots.every(k=>color(ink[k]));
}

// The last control point joins the first. Both ends of each leg matter.
export function validCircuit(path:Point[]){
  return Array.isArray(path)&&count(path.length,4,64)&&path.every(point)&&path.every((p,i)=>{
    const q=path[(i+1)%path.length];
    return range(Math.hypot(p.x-q.x,p.z-q.z),5,500);
  });
}

// Station, half-beam, height above water. Only tips may close.
export function validHull(h:number[][]){
  return Array.isArray(h)&&count(h.length,3,24)&&h.every((v,i)=>tuple(v,3)&&
    range(v[0],-9,9)&&(!i||v[0]>h[i-1][0])&&range(v[1],0,3)&&(v[1]>0||!i||i===h.length-1)&&positive(v[2],3));
}

function launch(d:Launches['drawing']){
  if(!fields(d,13)||!validHull(d.hull)||!count(d.bays,1,12)||!count(d.wake,1,16)||
     !positive(d.spread,.5)||!Array.isArray(d.fenders)||d.fenders.length>12||
     ![d.cabin,d.awning,d.ridge,d.eave,d.halfWidth,d.opening,d.pitch,d.rib].every(Number.isFinite))return false;
  const stern=d.hull[0][0],bow=d.hull.at(-1)![0];
  return stern<=d.awning&&d.awning<d.cabin&&d.cabin+d.pitch*d.bays<=d.awning+d.rib*d.bays&&
    d.awning+d.rib*d.bays<=bow&&d.fenders.every(z=>Number.isFinite(z)&&z>stern&&z<bow)&&d.opening>.14&&d.opening<d.pitch&&
    1.6<d.halfWidth&&d.halfWidth<d.eave&&d.eave<2.31&&2.68<d.ridge&&d.ridge<=4;
}

function team({drawing:d,colors}:Crews|Dinghies){
  return Array.isArray(colors)&&count(colors.length,1,16)&&colors.every(color)&&d&&validHull(d.hull)&&
    count(d.wake,1,24)&&positive(d.spread,5);
}
function crew(d:Crews['drawing']){
  return fields(d,6)&&d.hull[0][0]<=-5&&d.hull.at(-1)![0]>=5.24&&count(d.rows,1,12)&&
    positive(d.first,32)&&d.first<4.3&&range(d.pitch,.6,32)&&d.first-(d.rows-1)*d.pitch>-4.5;
}
function sail(d:Dinghies['drawing']){
  return fields(d,8)&&d.hull[0][0]<=-1.96&&d.hull.at(-1)![0]>=2.28&&positive(d.mast,8)&&
    positive(d.jib,32)&&d.jib<1.74&&positive(d.main,32)&&d.main<2.5&&
    positive(d.foreHeight,32)&&d.foreHeight+.61<d.mast&&positive(d.mainHeight,32)&&d.mainHeight+1.22<d.mast;
}

export function readFleet(value:unknown){
  const f=value as Fleet;
  if(!f||f.schema!==1)throw Error('Invalid fleet');
  const {launches:l,crews:c,dinghies:s}=f;
  const laps=[l,c,s].filter(r=>r!==undefined);
  if(!laps.length||!fields(f,1+laps.length)||!laps.every(r=>r&&validCircuit(r.path)&&positive(r.speed,12)&&
     positive(r.range,5000)&&range(r.level,-500,500)))throw Error('Invalid boat circuit');
  if(l&&(!fields(l,8)||!point(l.center)||!count(l.count,1,16)||!paint(launchColors,l.paint)||!launch(l.drawing)))
    throw Error('Invalid launch fleet');
  if(c&&(!fields(c,7)||!team(c)||!crew(c.drawing)||!paint(crewColors,c.paint)))throw Error('Invalid paddling fleet');
  if(s&&(!fields(s,7)||!team(s)||!sail(s.drawing)||!paint(sailColors,s.paint)))throw Error('Invalid sailing fleet');
  return f;
}

// Original estuaries split one selection across the water, drawings and palettes.
type Race=Pick<Team,'speed'|'colors'|'path'>;
interface Legacy {
  launches?:Pick<Launches,'path'|'speed'|'center'|'range'|'count'>;crews?:Race;dinghies?:Race;
}
interface Art {
  fleet?:unknown;
  palettes?:{launch?:Launches['paint'];regatta?:Crews['paint']&Dinghies['paint']};
  drawings?:{launch?:Launches['drawing'];regatta?:Omit<Crews['drawing']&Dinghies['drawing'],'hull'>&
    {dragon:number[][];dinghy:number[][]}};
}
export function selectedFleet(art:object,water?:object,basin=false){
  const {launches,crews,dinghies}=(water??{}) as Legacy;
  const {fleet,palettes,drawings}=art as Art;
  const l=palettes?.launch,p=palettes?.regatta,launch=drawings?.launch,r=drawings?.regatta;
  if([launches,crews,dinghies,l,p,launch,r].every(v=>v===undefined))return fleet===undefined?undefined:readFleet(fleet);
  if(fleet!==undefined||!launches||!crews||!dinghies||!l||!p||!launch||!r||!fields(r,12))
    throw Error('Incompatible basin fleet');
  const {dragon,dinghy,rows,first,pitch,mast,jib,main,foreHeight,mainHeight,wake,spread}=r;
  const {deck,sailor,...paddles}=p;
  const {navy,ivory,gold,red,foam,crest}=p;
  const original=readFleet({schema:1,launches:{...launches,level:0,paint:l,drawing:launch},
    crews:{...crews,range:1050,level:0,paint:paddles,drawing:{hull:dragon,rows,first,pitch,wake,spread}},
    dinghies:{...dinghies,range:1050,level:0,paint:{deck,sailor,navy,ivory,gold,red,foam,crest,wake:p.wake},
      drawing:{hull:dinghy,mast,jib,main,foreHeight,mainHeight,wake,spread}},
  });
  return basin?original:undefined;
}
