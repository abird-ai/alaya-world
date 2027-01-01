#!/usr/bin/env bun
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {cityPackage} from '../src/city/compile.ts';
import {digest} from '../src/court/compile.ts';
import {checkActivityBounds} from '../packages/sdk/src/activities.ts';
import {activityShapes, inspectActivities} from './activities.ts';

// Use the World street encoders directly: no map reader, regional workspace or source code input.
const half = 80, scale = 100000;
function fieldPacks(dir: string, frame: string) {
  execFileSync('python3', ['-BES', '-c', `
import sys, os
from hashlib import sha256
from world_streets import context, encode, transport
os.umask(0o077)
r = int(sys.argv[3])
land = [('land', 0, [(-r,-r), (r,-r), (r,r), (-r,r)], {})]
notice = dict(frame=sys.argv[2], origin=[0,0], axes='east,south', units='cm',
              sha256=sha256(encode(land)).hexdigest(), credit='Original fictional rehearsal field')
roads, detail = transport(notice, [], {}, [])
for name, data in [('roads', roads), ('detail', detail), ('context', context(notice, land, []))]:
    with open(os.path.join(sys.argv[1], name + '.bin'), 'xb') as out:
        out.write(data)
`, dir, frame, String(half * 100)], {cwd: import.meta.dir});
  function pack(name: string) {
    const data = readFileSync(join(dir, name + '.bin'));
    return {bytes:data.length, sha256:digest(data)};
  }
  return {roads:pack('roads'), context:pack('context'), detail:pack('detail')};
}

async function main() {
  const [frame, walk, ...extra] = Bun.argv.slice(2);
  if (!walk || extra.length || process.stdin.isTTY) throw Error('bun tools/activity-field.ts <frame> <walk> < activities.json');
  const key = walk.split('/')[0];
  if (!/^(inlet|fio-de-nevoa|field-[a-z0-9][a-z0-9-]{0,31})\/[a-z][a-z0-9-]{0,47}$/.test(walk) || frame !== key+'-local-v1')
    throw Error('Expected a fictional field walk and matching local frame; see docs/ACTIVITIES.md');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    if ((size += chunk.length) > activityShapes.sourceBytes) throw Error('Expected at most 64 KiB of activity JSON');
    chunks.push(chunk);
  }
  const text = new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
  const {plan, anchors} = inspectActivities(text, frame, walk);
  checkActivityBounds(plan, ({x,z}) => Math.max(Math.abs(x), Math.abs(z)) <= half-5);
  const first = plan.nets.at(0) ?? plan.routines![0];
  const site = anchors[first.id];
  const {x,z} = site.approach ?? first;
  const aim = 'steps' in first ? site.spots![first.steps[0].at!].center : first;
  const view = {lat:-z/scale, lon:x/scale};
  const heading = (Math.atan2(aim.x-x, z-aim.z) * 180/Math.PI + 360) % 360;

  const cache = resolve('.cache');
  mkdirSync(cache, {recursive:true, mode:0o700});
  if (realpathSync(cache) !== cache) throw Error('Expected a real .cache directory');
  const root = mkdtempSync(join(cache, 'activity-field-')), dir = join(root, 'assets', key);
  mkdirSync(dir, {recursive:true, mode:0o700});
  // compileCity requires a registered Earth owner. Package only this fixed local scene.
  const canonical = '/'+key, edge = half/scale;
  const city = cityPackage({schema:1, id:key, key, canonical, scene:'streets', region:'local', walkFrame:walk,
    grid:{frame, projection:'tangent', x:0, z:0, east:scale, south:scale}, center:{lat:0,lon:0}, timeZone:'UTC',
    bounds:{north:edge, south:-edge, west:-edge, east:edge}, chart:{x:0,z:0,width:2*half,height:2*half},
    arrival:key, places:[{id:key, name:'Fictional rehearsal field', icon:'leaf', canonical, short:canonical,
      center:view, start:{view,heading}}], traffic:'right', speed:'km/h', packs:fieldPacks(dir,frame),
    walks:[], highlights:[], prominent:[], featured:[], roadLabels:[], labelScale:1, layout:undefined,
    art:{facades:[], activities:plan, drawings:undefined, cover:undefined, waterscape:undefined,
      fleet:undefined, skypark:undefined, suspension:undefined, structures:undefined}});
  const pin = {key, sha256:digest(city), contacts:1, live:false};
  writeFileSync(join(dir,'city.json'), city, {flag:'wx',mode:0o600});
  writeFileSync(join(root,'selection.json'), JSON.stringify({schema:1,cities:[pin]}), {flag:'wx',mode:0o600});
  console.log(root);
}

if (import.meta.main) main().catch(error => { console.error(error.message); process.exitCode = 1; });
