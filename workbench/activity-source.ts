import {readActivities, type Activities, type Doubles, type Net, type Regular, type Routine} from '../packages/sdk/src/activities.ts';
import {activityPartLimit, joinActivities} from '../packages/sdk/src/join-activities.ts';
import {sourceLimit} from '../src/source.ts';
import {sourcePath} from './folder.ts';
import {json} from './sources.ts';

export type Site = Net | Routine;
export type City = {district: string; read(path: string): File | string | undefined};
export const sites = (plan: Activities): Site[] => [...plan.nets, ...plan.routines ?? []];
export const people = (plan: Activities) => [...plan.people ?? [], ...plan.nets.flatMap(net => net.program?.players ?? [])];
export const empty = (frame = 'inlet-local-v1', walk = 'inlet/walk-v1'): Activities => ({schema: 1, frame, walk, nets: []});

async function input(file?: string | File) {
  if (!file) throw Error('Source unavailable in this build. Import the activity file directly.');
  if ((typeof file === 'string' ? new Blob([file]).size : file.size) > sourceLimit) throw Error('Choose a file up to 64 KiB.');
  try {
    if (typeof file === 'string') return JSON.parse(file.replace(/^\uFEFF/, ''));
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength === file.size) return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  } catch { /* Keep the previous draft. */ }
  throw Error('Choose a readable UTF-8 JSON file.');
}

export async function openActivities(source: City | File) {
  if (source instanceof File) {
    const plan = await input(source);
    return readActivities(plan, plan?.frame, plan?.walk);
  }
  const dir = 'districts/' + source.district + '/';
  const read = (name: string) => input(source.read(dir + name));
  const {grid, walkFrame, art} = await read('city.json');
  let plan = art?.activities;
  if (plan === undefined) return empty(grid.frame, walkFrame);
  // Copy one complete component. Never fan edits back out to the district files.
  if (Array.isArray(plan) || typeof plan === 'string') {
    const files = Array.isArray(plan) ? plan : [plan];
    if (!files.length || files.length > activityPartLimit ||
        files.some(file => typeof file !== 'string' || !file.endsWith('.json') || !sourcePath.test(dir + file)))
      throw Error(`Expected 1–${activityPartLimit} district activity files.`);
    plan = Array.isArray(plan) ? joinActivities(await Promise.all(files.map(read))) : await read(plan);
  }
  return readActivities(plan, grid.frame, walkFrame);
}

export function activityJSON(plan: Activities) {
  readActivities(plan, plan.frame, plan.walk);
  const formatted = json(plan);
  if (new Blob([formatted]).size <= sourceLimit) return formatted;
  const compact = JSON.stringify(plan);
  if (new Blob([compact]).size > sourceLimit) throw Error('The component exceeds 64 KiB. Remove a site or shorten the routine.');
  return compact;
}

export function nextId(list: {id: string}[], prefix: string) {
  let n = 1;
  while (list.some(item => item.id === prefix + '-' + n)) n++;
  return prefix + '-' + n;
}
const identities = (plan: Activities) => [...sites(plan), ...people(plan)];
export function doubles(plan: Activities): Doubles {
  const players: Regular[] = [];
  const names = plan.nets.length % 2 ? ['Eli', 'Maya', 'Kit', 'June', 'Sol', 'Ayu'] : ['Sora', 'Rin', 'Kai', 'Mina', 'Adi', 'Jo'];
  for (const [look, name] of names.entries()) {
    const id = nextId([...identities(plan), ...players], 'player');
    players.push({id, name, look, skill: (65 + (look % 3) * 10) / 100, stamina: .9});
  }
  return {kind: 'doubles', seed: 17 + plan.nets.length, players};
}
export function addFriend(plan: Activities) {
  const list = plan.people ??= [];
  const name = ['Luz', 'Ren', 'Ari', 'Noor', 'Mika', 'Jules'][list.length % 6];
  const id = nextId(identities(plan), 'friend');
  list.push({id, name, look: list.length % 6, pace: 1.2});
  return id;
}

// Starter positions are only for the sketch. Never move a neighbour to make room.
export function addSite(plan: Activities, kind: 'court' | 'group') {
  const others = sites(plan), id = nextId(identities(plan), kind);
  others.sort((a, b) => a.x - b.x);
  const west = (others.at(-1)?.x ?? 0) > 40000 - 24 - 8;
  const edge = west ? others[0] : others.at(-1);
  const base = {id, x: edge ? edge.x + (west ? -24 : 24) : 0, z: edge?.z ?? 0, angle: 0};
  if (kind === 'court') {
    const net: Net = {...base, name: 'Beach court ' + id.slice(6), height: 2.35, span: 9.5, program: doubles(plan)};
    plan.nets.push(net);
    return net;
  }
  const cast: string[] = [];
  while (cast.length < 2 && (plan.people?.length ?? 0) < 32) cast.push(addFriend(plan));
  if (!cast.length) cast.push(plan.people![0].id);
  const routine: Routine = {...base, name: 'Evening walk ' + id.slice(6), cast, days: [0, 6], hours: [17, 20],
    spots: [{id: 'gate', u: -2, v: 4, capacity: 6}, {id: 'lookout', u: 2, v: -4, capacity: 6}],
    steps: [{do: 'meet', at: 'gate', seconds: 5}, {do: 'greet', seconds: 3},
      {do: 'walk', at: 'lookout', seconds: 12}, {do: 'wave', seconds: 3, when: 'visitor', otherwise: 'rest'},
      {do: 'leave', at: 'gate', seconds: 12}]};
  (plan.routines ??= []).push(routine);
  return routine;
}

// Copy the routine, not the people. Check each nearby placement before editing the draft.
export function duplicateRoutine(plan: Activities, source: Routine) {
  readActivities(plan, plan.frame, plan.walk);
  if (!plan.routines?.includes(source) || plan.routines.length >= 8) throw Error('Choose a routine in a draft with fewer than eight groups.');
  const copy = structuredClone(source);
  copy.id = nextId(identities(plan), 'group');
  copy.name = 'Copy of ' + [...source.name].slice(0, 34).join('').trimEnd();
  const candidate = {...plan, routines: [...plan.routines, copy]};
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    copy.x = source.x + dx * 24;
    copy.z = source.z + dz * 24;
    try { readActivities(candidate, plan.frame, plan.walk); }
    catch { continue; }
    return copy;
  }
  throw Error('No room for a copy nearby. Move a site and try again.');
}

// A shared friend belongs to the plan until the last group lets them go.
export function trimRoster(plan: Activities) {
  if (!plan.routines?.length) {
    delete plan.routines;
    delete plan.people;
    return;
  }
  const used = new Set(plan.routines.flatMap(site => site.cast));
  plan.people = plan.people!.filter(person => used.has(person.id));
  for (const p of plan.people) if (p.partner && !used.has(p.partner)) delete p.partner;
}
