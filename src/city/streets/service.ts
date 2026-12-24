import {count,fields,range} from '../design-checks.ts';

type Slots<K extends string>=Record<K,number>;
export interface CoachArt {
  paint:Slots<typeof coachColors[number]>;
  drawing:Slots<'vents'|'spacing'|'slit'|'width'|'stripe'|'rail'|'windows'|'first'|'pitch'|'glass'|
    'height'|'post'|'sill'|'louvers'|'step'|'slat'|'headlight'|'lamp'|'tail'|'plate'|'grille'|'gap'|
    'grilleWidth'>;
}

export interface Service extends CoachArt {schema:1;runs:number[][]}
export interface BusTiming {dwell:number;headway:number;cruise:number}

export const coachColors=[
  'body','dark','rubber','silver','roof','unit','vent','stripe','rail','glass','sky',
  'post','sill','seat','rest','marker','louver','tyre','spoke','hub','lamp','rear','turn','stop',
  'door','pane','kick','handle','entry','step','slider','bar','windscreen','bumper','plate','back',
  'shadow','panel','led',
] as const;

export function validCoachDrawing(d:CoachArt['drawing']){
  return fields(d,23)&&count(d.vents,1,16)&&count(d.windows,5,10)&&count(d.louvers,1,12)&&count(d.grille,1,10)&&
    [d.spacing,d.slit,d.stripe,d.rail,d.step,d.slat,d.lamp,d.gap].every(n=>range(n,0,.5)&&n>0)&&
    [d.width,d.first,d.pitch,d.glass,d.height,d.post,d.sill,d.headlight,d.tail,d.plate,d.grilleWidth].every(n=>range(n,0,32)&&n>0)&&
    d.slit<d.spacing&&d.spacing*(d.vents-1)<4&&d.width<1.89&&d.stripe<.1&&d.rail<.08&&
    d.first+d.glass/2<5.56&&d.first-(d.windows-1)*d.pitch-d.glass/2>-5.56&&d.glass<d.pitch&&
    d.height>1.11&&d.height<1.5&&d.post+.02<d.glass/2&&d.sill<=d.glass&&d.slat<d.step&&
    (d.louvers-1)*d.step<.5&&d.headlight>.6&&d.headlight<.98&&d.lamp<.42&&d.tail>.7&&d.tail<1.08&&
    d.plate<1&&d.gap>.025&&(d.grille-1)*d.gap<.33&&d.grilleWidth<2.3;
}

export function checkTiming(t:BusTiming|undefined):asserts t is BusTiming{
  if(!t||!fields(t,3)||!count(t.dwell,5,60)||!count(t.headway,30,3600)||
    t.headway<=t.dwell||!range(t.cruise,3,25))throw Error('Bus timetable');
}

function checkCoach({paint,drawing}:CoachArt){
  if(!fields(paint,coachColors.length)||!coachColors.every(k=>count(paint[k],0,0xffffff))||
    !validCoachDrawing(drawing))throw Error('Invalid service vehicle');
}

// Original full networks carry their coach in the city art. A local
// selection owns its own livery. Never infer full coverage from a pack.
export function networkCoach(art:object,pack:boolean,bus:BusTiming|undefined,service?:Service){
  const {palettes,drawings}=art as {palettes?:{coach?:CoachArt['paint']};drawings?:{coach?:CoachArt['drawing']}};
  const paint=palettes?.coach,drawing=drawings?.coach;
  if(pack!==(bus!==undefined)||!pack&&service)throw Error('Incompatible service selection');
  if(pack)checkTiming(bus);
  if(!pack||service){
    if(paint!==undefined||drawing!==undefined)throw Error('Unexpected network coach');
    return service;
  }
  if(!paint||!drawing)throw Error('Missing network coach');
  checkCoach({paint,drawing});
  return {paint,drawing};
}

export function readService(value:unknown){
  const s=value as Service;
  if(!fields(s,4)||s.schema!==1)throw Error('Invalid street service');
  checkCoach(s);
  if(!Array.isArray(s.runs)||!count(s.runs.length,1,4)||!s.runs.every(run=>
    Array.isArray(run)&&count(run.length,3,6)&&run.every(n=>count(n,1,Number.MAX_SAFE_INTEGER)))||
    new Set(s.runs.map(r=>r[0])).size!==s.runs.length)throw Error('Invalid service runs');
  return s;
}

type Run=[number,string,number[]];
interface Network {format:string;digest:string;paths:number[][];services:Run[]}

// Select consecutive platforms on a single fitted section. Never splice
// two sections of one relation, follow a label or create a missing leg.
export function readNetwork(bytes:Uint8Array|ArrayBuffer,runs?:Service['runs']){
  const data:Network=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(data?.format!=='SGB1'||!Array.isArray(data.paths)||data.paths.length>10000||
    !Array.isArray(data.services)||data.services.length>10000)throw Error('Bus network selection');
  return runs?{digest:data.digest,...selectRuns(data,runs)}:data;
}

export function selectRuns(data:Pick<Network,'paths'|'services'>,runs:Service['runs']){
  const paths:number[][]=[],services:Run[]=[];
  for(const [relation,...stops] of runs){
    let found=false;
    for(const row of data.services){
      if(!Array.isArray(row)||row[0]!==relation)continue;
      const [,ref,ids]=row;
      if(row.length!==3||!Array.isArray(ids)||ids.length>150)throw Error('Bus service');
      for(let i=0;i+stops.length-1<=ids.length;i++){
        const first=ids[i];
        if(!count(first,0,data.paths.length-1)||data.paths[first]?.[0]!==stops[0])continue;
        const legs=ids.slice(i,i+stops.length-1);
        if(!legs.every((id,j)=>count(id,0,data.paths.length-1)&&Array.isArray(data.paths[id])&&
          data.paths[id][0]===stops[j]&&data.paths[id][1]===stops[j+1]))continue;
        if(found)throw Error('Ambiguous service run');
        services.push([relation,ref,legs.map(id=>paths.push(data.paths[id])-1)]);
        found=true;
      }
    }
    if(!found)throw Error('Missing service run');
  }
  return {paths,services};
}
