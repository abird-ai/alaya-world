#!/usr/bin/env bun
import {createHash} from 'node:crypto';
import {RigidPose} from '../packages/sdk/src/rigid.ts';
import {readActivities, routineBudget, type Activities, type Net, type Regular, type Routine} from '../packages/sdk/src/activities.ts';
import {sourceLimit} from '../src/source.ts';
import {sourcePatch} from '../workbench/patch.ts';

const usage = `bun tools/activities.ts discover
  compose <frame> <walk> [<x> <z> <angle>]
  validate|inspect <frame> <walk> < activities.json
  revise <frame> <walk> <sha256> <id> '<fields JSON>' [--patch <regional-path>] < activities.json
  remove <frame> <walk> <sha256> <site-id> [--patch <regional-path>] < activities.json
Source or patch to stdout only. Metres, radians. See docs/ACTIVITIES.md.`;

export const activityShapes = {
  schema: 1, sourceBytes: sourceLimit, required: ['schema','frame','walk','nets'], minimumSites: 1,
  site: {fields: ['id','name','x','z','angle'], axes: 'east, south (m); radians from +x towards +z',
    angle: [-Math.PI,Math.PI], bounds: [-40000,40000]},
  sand: {optional: true, rings: [1,4], vertices: [3,48], maxExtent: 180,
    finish: 'Disjoint simple outlines, absolute [x,z] metres on dry land; no repeated closing vertex or new walking support.'},
  nets: {max: 7, halfExtents: [8,11], height: [2.1,2.5], span: [9,10],
    program: {optional: true, kind: 'doubles', seed: [1,2147483647], players: 6}},
  people: {count: [1,32], fields: ['id','name','look','pace'], look: [0,5], pace: [.65,1.65],
    partner: 'optional: another person', usage: 'Only with routines. Reference each person in at least one cast.'},
  routines: {max: 8, halfExtents: [8,8], cast: '1–6 distinct people IDs', days: '0 Sun to 6 Sat, unique',
    description:'Optional plain text, 1–160 characters. No links or markup.',
    hours: '[start,end) local, whole hours 0–24', months: 'optional: 1–12, unique',
    spots: {count:[2,12], id:'site-local slug', u:[-4.8,4.8], v:[-6.5,6.5], capacity:[1,6], spacing:1.05},
    steps: {count:[2,24], maxExpanded:48, maxSeconds:300, seconds:[.5,30], repeat:[1,6],
      do:['meet','walk','wait','greet','wave','watch','clap','stretch','rest','leave'],
      line:'Optional plain text, 1–160 characters. Caption for do only, never otherwise. No links or markup.',
      endpoints:'Start with meet, end with leave. Once, unconditional, room for the full cast.',
      at:'Spot required for meet/walk/leave, optional for watch.', alternate:'Another spot for meet/walk/leave.',
      who:'Optional cast ID for stationary cues only.', when:['together','partner','rain','clear','visitor'],
      otherwise:['wait','wave','rest','leave'], fallback:'Only with when. Repeat and conditions on interior cues only.'}},
  regular: {fields: ['id','name','look','skill','stamina'], look: [0,5], skill: [.25,1], stamina: [.25,1],
    partner: 'optional: another ID in the same cast'},
  ids: 'unique across sites, players and people, [a-z][a-z0-9-]{0,47}', names: '1–42 characters, plain human text',
  review: 'Local data only. Check rights, city bounds, dry support, routes, contacts and clearance separately.',
} as const;

function local({x,z,angle}: Pick<Net,'x'|'z'|'angle'>) {
  const pose = new RigidPose({x,y:0,z}, {x:Math.cos(angle),y:0,z:Math.sin(angle)});
  return (u: number, v: number) => {
    const {x,z} = pose.toParent({x:u,y:0,z:v});
    return {x,z};
  };
}

function anchors(site: Net | Routine) {
  const at = local(site);
  const corners = (u: number, v: number) => [at(-u,-v),at(u,-v),at(u,v),at(-u,v)];
  if ('spots' in site) {
    const {halfExtents,spots:{spacing}} = activityShapes.routines;
    const spots = site.spots.map(({id,u,v,capacity}) => {
      const count = Math.min(capacity,site.cast.length);
      const slots = Array.from({length:count}, (_,i) => at(u + (i-(count-1)/2)*spacing,v));
      return [id,{center:at(u,v),fitsCast:capacity >= site.cast.length,slots}] as const;
    });
    return {footprint:corners(...halfExtents), spots:Object.fromEntries(spots)};
  }
  return {footprint: corners(...activityShapes.nets.halfExtents), sand: corners(7,10), court: corners(4,8),
    posts: [at(-site.span/2,0),at(site.span/2,0)], waiting: [at(5.9,-3.8),at(5.9,3.8)],
    approach: at(-7,2), exit: at(-7,-3)};
}

// Stable references follow fictional people, not their coordinates or the order of edits.
function cast(site: string, names: string[]): Regular[] {
  const ids = names.map(name => site + '-' + name.toLowerCase());
  return names.map((name, i) => ({id:ids[i], name, look:i, skill:(9+i)/16, stamina:(15-i)/16, partner:ids[i^1]}));
}

export function composeActivities(frame: string, walk: string, x=0, z=0, angle=0): Activities {
  const at = local({x,z,angle});
  const tilt = angle + .1;
  return readActivities({schema:1, frame, walk, nets:[
    {id:'dune', name:'Dune', x,z,angle, height:2.35, span:9.5,
      program:{kind:'doubles', seed:17, players:cast('dune', ['Lin','Kit','Jo','Niko','Mali','Remy'])}},
    {id:'reef', name:'Reef', ...at(21,0), angle:tilt > Math.PI ? tilt-2*Math.PI : tilt, height:2.43, span:9.8,
      program:{kind:'doubles', seed:31, players:cast('reef', ['Eli','Ada','Tan','Ines','Rae','Noor'])}},
  ], people:[
    {id:'uma', name:'Uma', look:2, pace:1.25, partner:'bo'},
    {id:'bo', name:'Bo', look:4, pace:1.3, partner:'uma'},
  ], routines:[
    {id:'promenade', name:'Evening walk', ...at(0,-22), angle, cast:['uma','bo'], hours:[16,20], days:[6,0],
      description:'Uma and Bo meet at the gate to watch the evening games.',
      spots:[{id:'gate',u:0,v:-4,capacity:2}, {id:'rail',u:0,v:3,capacity:2},
        {id:'alcove',u:-2,v:3,capacity:2}, {id:'flag',u:0,v:6,capacity:1}],
      steps:[{do:'meet',at:'gate',seconds:5}, {do:'greet',when:'partner',otherwise:'wave',seconds:3},
        {do:'walk',at:'rail',alternate:'alcove',seconds:10}, {do:'watch',at:'flag',seconds:6},
        {do:'wave',who:'bo',when:'visitor',otherwise:'wait',seconds:2,line:'There is room here by the rail.'},
        {do:'clap',seconds:2,repeat:2},
        {do:'leave',at:'gate',seconds:10}]},
    {id:'dawn', name:'Morning stretches', ...at(21,-22), angle, cast:['uma'], hours:[6,9], days:[2,4], months:[4,5,6],
      spots:[{id:'mat',u:1,v:-2,capacity:1}, {id:'gate',u:1,v:4,capacity:1}],
      steps:[{do:'meet',at:'mat',seconds:4}, {do:'stretch',seconds:5,repeat:3},
        {do:'rest',seconds:3}, {do:'leave',at:'gate',seconds:8}]},
  ]}, frame, walk);
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
function bounded(text: string) {
  if (!text.isWellFormed() || Buffer.byteLength(text) > sourceLimit) throw Error('Expected at most 64 KiB of UTF-8 activity source');
  return text;
}
function parse(text: string): unknown {
  const json = bounded(text).replace(/^\uFEFF/, '');
  try { return JSON.parse(json); } catch { throw Error('Expected JSON'); }
}

export function inspectActivities(source: string, frame: string, walk: string) {
  const plan = readActivities(parse(source), frame, walk);
  const {nets,routines=[],people=[]} = plan;
  const doubles = nets.filter(net => net.program).length;
  const byRoutine = routines.map(({id,steps,cast}) => {
    return {id, cast:cast.length, steps:steps.length, ...routineBudget(steps)};
  });
  const bytes = Buffer.byteLength(source);
  const budget = {bytes, remaining:sourceLimit-bytes, compactBytes:Buffer.byteLength(JSON.stringify(plan)),
    nets:nets.length, remainingNets:activityShapes.nets.max-nets.length,
    routines:routines.length, remainingRoutines:activityShapes.routines.max-routines.length,
    people:people.length, remainingPeople:activityShapes.people.count[1]-people.length,
    cast:doubles*6+people.length, playing:doubles*4, waiting:doubles*2,
    expanded:byRoutine.reduce((n,r) => n + r.expanded, 0), seconds:byRoutine.reduce((n,r) => n + r.seconds, 0), byRoutine};
  return {sha256:sha256(source), budget, plan, review:activityShapes.review,
    anchors:Object.fromEntries([...nets,...routines].map(site => [site.id, anchors(site)]))};
}

export type ActivityEdit = {base: string; id: string; fields: unknown} | {base: string; remove: string};

// Edit one exact component, never infer the target frame or walk from a proposal.
export function reviseActivities(source: string, frame: string, walk: string, edit: ActivityEdit, path?: string) {
  if (sha256(bounded(source)) !== edit.base) throw Error('Changed activity source; inspect the current file again');
  const plan = readActivities(parse(source), frame, walk);
  const sites = [...plan.nets,...plan.routines ?? []];
  const remove = 'remove' in edit;
  if (Object.keys(edit).length !== (remove ? 2 : 3)) throw Error('Expected a single activity edit');
  let physical = remove;
  if (remove) {
    if (!sites.some(s => s.id === edit.remove)) throw Error('Expected an existing activity site');
    if (sites.length === 1) throw Error('Last site: remove art.activities from the city instead');
    if (plan.routines?.some(r => r.id === edit.remove)) {
      plan.routines = plan.routines.filter(r => r.id !== edit.remove);
      const used = new Set(plan.routines.flatMap(r => r.cast));
      if (!used.size) {
        delete plan.routines;
        delete plan.people;
      } else {
        plan.people = plan.people!.filter(p => used.has(p.id));
        for (const p of plan.people) if (p.partner && !used.has(p.partner)) delete p.partner;
      }
    } else plan.nets = plan.nets.filter(n => n.id !== edit.remove);
  } else {
    const {id,fields} = edit;
    const players = plan.nets.flatMap(n => n.program?.players ?? []);
    const target = sites.find(s => s.id === id) ?? plan.people?.find(p => p.id === id) ?? players.find(p => p.id === id);
    if (!target) throw Error('Unknown activity site or person');
    if (!fields || typeof fields !== 'object' || Array.isArray(fields) || !Object.keys(fields).length)
      throw Error('Expected fields to revise');
    for (const [key,value] of Object.entries(fields)) {
      if (['x','z','angle','height','span','spots'].includes(key)) physical = true;
      const optional = key === 'partner' && 'look' in target || key === 'program' && 'span' in target ||
        (key === 'months' || key === 'description') && 'cast' in target;
      if (optional && value === null) Reflect.deleteProperty(target, key);
      else if (optional || key !== 'id' && Object.hasOwn(target,key)) Reflect.set(target,key,value);
      else throw Error('Unknown or fixed field on ' + id + ': ' + key);
    }
  }
  readActivities(plan, frame, walk);
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const json = JSON.stringify(plan,null,source.trim().includes('\n') ? 2 : 0);
  const next = bounded((source.startsWith('\uFEFF') ? '\uFEFF' : '') + json.replaceAll('\n',eol) +
    (source.endsWith('\n') ? eol : ''));
  if (path !== undefined && (!path.startsWith('districts/') || !path.endsWith('.json'))) throw Error('Expected district JSON path');
  return {source:next, sha256:sha256(next), review:physical ? 'physical' : 'programme or text',
    patch:path === undefined ? undefined : sourcePatch(path,source,next)};
}

const pretty = (data: unknown) => JSON.stringify(data,null,2) + '\n';
export function activityCommand(args: string[], source='') {
  const [command,frame,walk,...rest] = args;
  if (!args.length || command === '--help') return usage + '\n';
  if (command === 'discover' && args.length === 1) return pretty(activityShapes);
  if (!frame || !walk) throw Error(usage);
  if (command === 'compose' && (!rest.length || rest.length === 3 && rest.every(n => n.trim())))
    return pretty(composeActivities(frame,walk,...rest.map(Number)));
  if ((command === 'validate' || command === 'inspect') && !rest.length) {
    const report = inspectActivities(source,frame,walk);
    return pretty(command === 'inspect' ? report : {sha256:report.sha256,budget:report.budget});
  }
  const patch = rest.at(-2) === '--patch' ? rest.splice(-2)[1] : undefined;
  const [base,id,fields] = rest;
  if (command === 'revise' && rest.length === 3 || command === 'remove' && rest.length === 2) {
    const edit = command === 'remove' ? {base,remove:id} : {base,id,fields:parse(fields)};
    const result = reviseActivities(source,frame,walk,edit,patch);
    return result.patch ?? result.source;
  }
  throw Error(usage);
}

async function input() {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of process.stdin) {
    if ((bytes += chunk.length) > sourceLimit) throw Error('Expected at most 64 KiB of activity source');
    chunks.push(chunk);
  }
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks));
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    const read = args.length >= 3 && ['inspect','validate','revise','remove'].includes(args[0]);
    if (read && process.stdin.isTTY) throw Error(usage);
    process.stdout.write(activityCommand(args, read ? await input() : ''));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Activity operation failed');
    process.exitCode = 1;
  }
}
