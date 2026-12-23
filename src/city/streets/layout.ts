import {count,fields,range} from '../design-checks.ts';
import {readLanding} from './landing.ts';
import {readElevation} from './survey.ts';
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

export function readStreetLayout(source:unknown,frame:string){
  const {schema,frame:key,ways,groups,landing,elevation,trails,parkland,borders,...extra}=source as {
    schema:number;frame:string;ways:object;groups:object;landing?:unknown;elevation?:unknown;parkland?:unknown;borders?:unknown;trails?:unknown;
  };
  if(schema!==1||key!==frame||!fields(ways,0)||!fields(groups,0)||Object.keys(extra).length||
    landing!==undefined&&elevation!==undefined||
    landing===undefined&&elevation===undefined&&trails===undefined&&parkland===undefined&&borders===undefined)
    throw Error('Incompatible street layout');
  return {landing:landing===undefined?undefined:readLanding(landing),
    elevation:elevation===undefined?undefined:readElevation(elevation),
    parkland:parkland===undefined?undefined:readParkland(parkland),
    borders:borders===undefined?undefined:readBorders(borders),
    walk:trails===undefined?undefined:readStreetWalk(trails)};
}
