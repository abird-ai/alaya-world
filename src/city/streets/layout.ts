import {count,fields,range} from '../design-checks.ts';
import {baselineFrame} from '../../../packages/sdk/src/rigid.ts';
import {readLanding,type Landing} from './landing.ts';
import {readElevation,spacing,type Elevation} from './survey.ts';
import {checkTiming,readService,type BusTiming} from './service.ts';
import {readParkland} from './parkland.ts';
import {readBorders} from './borders.ts';

interface Walk {
  center:{x:number;z:number};range:number;closed:false;
  paths:number[][];ends:{from:number;to:number};offsets:[];
}

// The open, unshifted subset of mapped trails. No deck or access overrides.
export function readStreetWalk(input:unknown){
  const trails=input as {walk:Walk},walk=trails?.walk;
  if(!fields(trails,1)||!fields(walk,6))throw Error('Invalid street trail');
  const {center,paths,ends,offsets}=walk;
  if(!fields(center,2)||!range(center.x,-40000,40000)||!range(center.z,-40000,40000)||
    !range(walk.range,1,1000)||walk.closed!==false||!Array.isArray(offsets)||offsets.length||
    !fields(ends,2)||!count(ends.from,0,0xffffffff)||!count(ends.to,0,0xffffffff)||ends.from===ends.to||
    !Array.isArray(paths)||paths.length!==1||!Array.isArray(paths[0])||!count(paths[0].length,1,16)||
    !paths[0].every(id=>count(id,1,0xffffffff))||new Set(paths[0]).size!==paths[0].length)
    throw Error('Invalid street trail');
  return walk;
}

// The same clear lot must fit a level pad, including banks, shaft and approach.
// Survey edits are unique grid nodes. Never infer a floor from one sample.
function landingLot(source:Landing,survey?:Elevation){
  const {start,end,depth,lift,banks}=source,frame=baselineFrame(start,end);
  const center=frame.point(0,depth/2),half=Math.hypot(end.x-start.x,end.z-start.z)/2;
  const radius=2+Math.max(Math.hypot(half,depth/2+4),Math.hypot(Math.abs(lift)+1,depth/2+16),
    ...banks.map(([x,z,r])=>Math.hypot(Math.abs(x)+r,Math.abs(z-depth/2)+r)));
  let base=0;
  if(survey){
    const low=(v:number)=>Math.floor((v-radius)/spacing)*spacing;
    const high=(v:number)=>Math.ceil((v+radius)/spacing)*spacing;
    const west=low(center.x),east=high(center.x),north=low(center.z),south=high(center.z);
    const nodes=survey.grade.filter(([x,z])=>x>=west&&x<=east&&z>=north&&z<=south);
    if(nodes.length!==((east-west)/spacing+1)*((south-north)/spacing+1)||
      nodes[0][2]<8||nodes.some(n=>n[2]!==nodes[0][2]))throw Error('Landing requires a level grade');
    base=nodes[0][2]/10;
  }
  return {source,frame,center,half,radius,base};
}

export function readStreetLayout(source:unknown,frame:string){
  const {schema,frame:key,ways,groups,landing,elevation,trails,parkland,borders,bus,service,...extra}=source as {
    schema:number;frame:string;ways:object;groups:object;bus?:BusTiming;service?:unknown;landing?:unknown;elevation?:unknown;parkland?:unknown;borders?:unknown;trails?:unknown;
  };
  if(schema!==1||key!==frame||!fields(ways,0)||!fields(groups,0)||Object.keys(extra).length||
    (bus===undefined)!==(service===undefined)||service!==undefined&&elevation!==undefined||
    landing===undefined&&elevation===undefined&&trails===undefined&&parkland===undefined&&borders===undefined&&service===undefined)
    throw Error('Incompatible street layout');
  if(service!==undefined)checkTiming(bus);
  const site=landing===undefined?undefined:readLanding(landing);
  const survey=elevation===undefined?undefined:readElevation(elevation);
  return {landing:site,elevation:survey,lot:site&&landingLot(site,survey),
    service:service===undefined?undefined:readService(service),
    parkland:parkland===undefined?undefined:readParkland(parkland),
    borders:borders===undefined?undefined:readBorders(borders),
    walk:trails===undefined?undefined:readStreetWalk(trails)};
}
