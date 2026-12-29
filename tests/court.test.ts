import {expect, test} from 'bun:test';
import {mkdirSync, mkdtempSync, readFileSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import registry from '../atlas/sources.json';
import {buildDraft} from '../src/browser.ts';
import {folderIndex} from '../workbench/folder.ts';
import {example, looseFiles, manifest, regions, targets} from '../workbench/sources.ts';
import {guestOrigin} from '../src/preview/session.ts';
import {compileCourt, compileResidential, compileWaterfront, compilerVersion, createPreview, svy21, workspace} from '../src/index.ts';

const region = {...registry.regions.find(r => r.id === 'earth/sg'), schema: 1,
  kind: 'region-source', stage: 'planned', coordinateSystem: 'WGS84'};
test('Singapore TM uses longitude first and metre offsets before local rounding', () => {
  const p = svy21([103.854548, 1.2821504]);
  expect(p.east).toBeCloseTo(30362.661, 3);
  expect(p.north).toBeCloseTo(29399.207, 3);
  const origin = svy21([103 + 50/60, 1 + 22/60]);
  expect(origin.east).toBeCloseTo(28001.642, 5);
  expect(origin.north).toBeCloseTo(38744.572, 5);
});

test('waterfront input binds the exact regional layer, rights and ordered node joins', () => {
  const layer = {type:'FeatureCollection', name:'earth/sg/quay', timestamp:'2026-12-09T00:00:00Z',
    attribution:'© OpenStreetMap contributors · https://www.openstreetmap.org/copyright',
    license:'https://opendatacommons.org/licenses/odbl/1-0/',
    features:[[1,2],[3,4]].map((nodes,i) => ({type:'Feature',id:'way/'+(i+1),
      properties:{version:1, nodes, highway:'pedestrian',surface:'paving_stones'},
      geometry:{type:'LineString',coordinates:[[103.854,1.282],[103.854,1.283]]}}))};
  const layout = {schema:1,kind:'waterfront-layout',region:'earth/sg',destination:'sg-quay',name:'Test',
    frame:{id:'quay',east:30320,north:29330},walk:['way/1','way/2'],viewpoint:2,width:3,paving:'#dabbaa',
    lawn:'way/3',shore:{way:'way/4',from:10,to:11},backland:[[0,0]],furniture:[],skyline:['way/5']};
  const verify = (value: unknown, pin?: string) => {
    const bytes = Buffer.from(JSON.stringify(value));
    const mapSha256 = pin ?? new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
    return compileWaterfront(region, 'quay', {...layout,mapSha256}, bytes);
  };
  expect(() => verify(layer,'0'.repeat(64))).toThrow(/source changed/);
  expect(() => verify({...layer,license:'MIT'})).toThrow(/rights/);
  expect(() => verify(layer)).toThrow(/shared OSM nodes/);
});

test('residential floors come from the layer, design height from the family, party walls from both ways', () => {
  const nodes = [[103.8545,1.2821],[103.8546,1.2821],[103.8546,1.2822],
    [103.8545,1.2822],[103.8547,1.2821],[103.8547,1.2822]];
  const layer = {type:'FeatureCollection', name:'earth/sg/twins', timestamp:'2026-12-09T00:00:00Z',
    attribution:'© OpenStreetMap contributors · https://www.openstreetmap.org/copyright',
    license:'https://opendatacommons.org/licenses/odbl/1-0/',
    features:[[1,2,3,4,1],[2,5,6,3,2]].map((ids,i)=>({type:'Feature',id:'way/'+(i+1),
      properties:{version:1,nodes:ids,building:'residential','building:levels':'36','addr:housenumber':String(101+i)},
      geometry:{type:'Polygon',coordinates:[ids.map(n=>nodes[n-1])]}}))};
  const bytes=Buffer.from(JSON.stringify(layer));
  const family={schema:1,kind:'residential-family',id:'test',credit:'Ālaya contributors',license:'MIT',
    baseHeight:4,pitch:3,bayWidth:3,parapet:1,ribbonEvery:4,bays:['shade'],
    palette:{plaster:'#ffeedd',trim:'#eeeeee',glass:'#225588',recess:'#21252b',plinth:'#996655',accents:['#119988']}};
  const source={schema:1,kind:'residential-layout',region:'earth/sg',destination:'sg-twins',name:'Twins',
    frame:{id:'twins',east:30360,north:29400},mapSha256:new Bun.CryptoHasher('sha256').update(bytes).digest('hex'),
    blocks:[{way:'way/1',number:'101',accent:0,signEdge:[1,2]},{way:'way/2',number:'102',accent:0,signEdge:[2,5]}],
    family:'test',joins:[[2,3]],court:[-40,40,-40,40],walk:[[-20,20],[20,20]],beds:[]};
  const build=(layout=source,model=family)=>compileResidential(region,'twins',layout,bytes,model);
  const {summary,inspection}=build();
  expect(inspection.shared.map(s=>s.nodes)).toEqual([[3,2]]);
  expect(inspection.buildings.map(b=>[b.levels,b.designHeight])).toEqual([[36,110],[36,110]]);
  expect(build().summary.root).toBe(summary.root);
  expect(build(source,{...family,pitch:2.8}).summary.root).not.toBe(summary.root);
  expect(()=>build({...source,joins:[]})).toThrow(/shared wall/);
  expect(()=>build(source,{...family,id:'other'})).toThrow(/family/);
});

const screen = {id: 'rail', rect: [-1, 1, 2, 2.5], height: 1.25, color: '#b7a352'};
const court = {
  schema: 1, kind: 'court-layout', region: 'earth/sg', destination: 'sg-sample',
  frame: {id: 'sample', kind: 'local', axes: 'east-up-south', units: 'metres'},
  provenance: {origin: 'original', representation: 'fictional', license: 'MIT', credit: 'Example'},
  bounds: [-6, 6, -4, 4], level: 0, seam: 0, paving: ['#ffeedd', '#97ba48'],
  arrival: {x: -4, z: 0}, seat: {id: 'quiet', point: {x: 4, z: 0}},
  screens: [{...screen, repeat: {count: 2, step: {x: 0, z: 1}}}],
};

test('folder drafts ignore repository code and bind only one root and one district', async () => {
  const files = ['region.json', 'districts/pond/court.json', '.git/config', 'districts/pond/build.js',
    'districts/pond/../court.json', 'districts/other/notes.json'].map(path => ({webkitRelativePath: 'fork/' + path}));
  const {index, districts} = folderIndex(files);
  expect(districts).toEqual([{district: 'pond', kind: 'court'}]);
  expect([...index.keys()]).toEqual(['region.json', 'districts/pond/court.json', 'districts/other/notes.json']);
  const read = (path: string) => {
    const file = index.get(path);
    if (file !== files[0] && file !== files[1]) throw Error('Unexpected read');
    return Buffer.from(JSON.stringify(file === files[0] ? region : court));
  };
  const draft = await buildDraft(read, 'pond', 'court');
  expect(Buffer.from(draft.data)).toEqual(compileCourt(region, court).bundle);
  expect(() => folderIndex([...files, files[0]])).toThrow(/Duplicate/);
  expect(() => folderIndex([...files, {webkitRelativePath: 'elsewhere/region.json'}])).toThrow(/one regional/);
  await expect(buildDraft(read, '../other', 'court')).rejects.toThrow(/slug/);
});

test('the country picker uses registered sources; independent layouts and manifests agree', async () => {
  const gb = regions.find(r => r.id === 'earth/gb')!;
  expect(gb.repository).toEndWith('/alaya-world-uk');
  expect(targets(gb)).toContain('london');
  const metadata = manifest(gb), layout = example(gb);
  const file = (value: unknown, name: string) => new File([JSON.stringify(value)], name);
  const entry = file(layout, 'my courtyard.json');
  const solo = await looseFiles([entry]);
  const us = regions.find(r => r.id === 'earth/us')!, orchard = example(us);
  const starter = file(orchard, 'court.json');
  expect((await looseFiles([starter])).orchard).toBe(true);
  expect((await looseFiles([starter], file(manifest(us), 'region.json'))).orchard).toBe(false);
  expect((await looseFiles([file({...orchard, frame: {...orchard.frame, id: 'other'}}, 'court.json')])).orchard).toBe(false);
  expect(solo.orchard).toBe(false);
  const selected = await looseFiles([file(metadata, 'region.json')]);
  expect(selected.districts).toEqual([]);
  const paired = await looseFiles([entry], selected.index.get('region.json'));
  for (const draft of [solo, paired]) {
    expect(draft.districts).toEqual([{kind: 'court', district: 'orchard'}]);
    const bytes = new Map(await Promise.all([...draft.index].map(async ([path, source]) => [path, await source.bytes()] as const)));
    const built = await buildDraft(path => bytes.get(path)!, 'orchard', 'court');
    expect(Buffer.from(built.data)).toEqual(compileCourt(metadata, layout).bundle);
  }
  await expect(looseFiles([entry, file(region, 'region.json')])).rejects.toThrow(/same registered region/);
  await expect(looseFiles([file({...metadata, repository: 'https://github.com/example/fork'}, 'region.json')])).rejects.toThrow(/registry/);
  await expect(looseFiles([entry, entry])).rejects.toThrow(/Duplicate/);
});

test('one feature repeats and splits exactly at the seam, independent of author key order', () => {
  const {inspection, bundle} = compileCourt(region, court);
  expect(inspection.parts).toEqual([2, 2]);
  const [prefix, root, text] = bundle.toString().split('\n');
  expect(prefix).toBe('alaya-court/1 application/json');
  expect(root).toBe(new Bun.CryptoHasher('sha256').update(text).digest('hex'));
  const {tiles} = JSON.parse(text);
  expect(tiles[0].walls[1].rect).toEqual([-1, 0, 3, 3.5]);
  expect(tiles[1].walls[1].rect).toEqual([0, 1, 3, 3.5]);
  expect(compileCourt(region, {...court, arrival: {z: 0, x: -4}}).bundle).toEqual(bundle);
  expect(compileCourt(region, {...court, level: 2}).summary.root).not.toBe(root);
});

test('refuse incompatible claims, unsafe geometry and expanded tile overflow', () => {
  for (const change of [
    {region: 'earth/gb'}, {destination: 'gb-example'}, {level: 1.01}, {seam: 6}, {arrivalEnabled: true},
    {provenance: {...court.provenance, representation: 'observed'}}, {screens: [screen, screen]},
    {arrival: {x: -6, z: 0}}, {screens: [{...screen, rect: [-1, 1, 0.375, 1]}]},
    {screens: [{...screen, repeat: {count: 3, step: {x: 0, z: 1}}}]},
    {screens: Array.from({length: 25}, (_, i) => ({...screen, id: 'rail-' + i}))},
  ]) expect(() => compileCourt(region, {...court, ...change})).toThrow();
});

test('a guest kit pins one dedicated HTTPS origin, not an application link', () => {
  expect(guestOrigin('https://preview.test')).toBe('https://preview.test');
  for (const url of ['https://alaya.town', 'http://preview.test', 'https://preview.test/', 'https://preview.test:443',
    'https://guest.localhost', 'https://127.0.0.1', 'https://*.test', 'https://preview.test@other.test'])
    expect(() => guestOrigin(url)).toThrow();
});

test('preview needs an explicit loopback origin, a private code and a live tab', async () => {
  const run = workspace('.'), app = 'http://127.0.0.1:5173';
  const code = crypto.randomUUID().replaceAll('-', '');
  for (const origin of ['https://example.org', app + '/path', app + '@example.org', 'http://0.0.0.0:5173'])
    expect(() => createPreview(run, origin, code)).toThrow();
  expect(() => createPreview(run, app, '')).toThrow();
  const preview = createPreview(run, app, code);
  try {
    const status = await preview.call('status', {});
    if (!('connector' in status)) throw Error('Expected unpaired connector');
    const {connector} = status;
    expect(JSON.stringify(status)).not.toContain(code);
    const page = await (await fetch(connector)).text();
    expect(page).not.toContain(code);
    // The application root now opens Singapore, not the Solo preview.
    expect(page).toContain(`data-url="${app}/sanctuary?solo=1&amp;dev=court:1&amp;controller=${new URL(connector).port}"`);
    expect((await fetch(connector + '/exports/draft.court')).status).toBe(404);
    const session = crypto.randomUUID();
    const ws = new WebSocket(connector.replace('http:', 'ws:') + '/preview', {headers:{Origin:connector}});
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => ws.send(JSON.stringify({session, code:'0'.repeat(32)}));
      ws.onmessage = () => reject(Error('Wrong code admitted'));
      ws.onerror = () => reject(Error('WebSocket unavailable'));
      ws.onclose = () => resolve();
    });
    await expect(preview.call('observe', {session})).rejects.toThrow(/approved/);
  } finally { preview.close(); }
  expect(await preview.call('status', {})).toEqual({connected:false, closed:true});
});

test('bounded workspace, CLI and both stdio eras build the same immutable draft', async () => {
  mkdirSync('.cache', {recursive: true});
  const root = mkdtempSync(resolve('.cache/court-')), dir = join(root, 'districts/sample');
  const entry = resolve('src/cli.ts');
  const args = ['--no-env-file', '--no-install', entry];
  const {summary, bundle} = compileCourt(region, court);
  const name = 'exports/' + summary.root + '.court', file = join(root, name);
  const write = (value: unknown) => writeFileSync(join(dir, 'court.json'), JSON.stringify(value));
  mkdirSync(dir, {recursive: true});
  writeFileSync(join(root, 'region.json'), JSON.stringify(region));
  write(court);
  const run = workspace(root);
  try {
    expect(() => run('inspect', '../other')).toThrow();
    const cli = Bun.spawnSync([process.execPath, ...args, 'validate', 'sample'], {cwd: root});
    expect(cli.exitCode).toBe(0);
    expect(JSON.parse(cli.stdout.toString())).toEqual(summary);
    expect(await Bun.file(file).exists()).toBe(false);
    for (const version of ['2025-11-25', '2026-07-28']) {
      const client = new Client({name: 'court-test', version: '1.0.0'},
        {versionNegotiation: {mode: version === '2025-11-25' ? 'legacy' : {pin: version}}});
      try {
        await client.connect(new StdioClientTransport({command: process.execPath, args: [...args, '--workspace', root, 'mcp']}));
        expect(client.getNegotiatedProtocolVersion()).toBe(version);
        expect((await client.listTools()).tools.map(t => t.name).sort()).toEqual(['world_build','world_inspect','world_validate']);
        const call = (name: string) => client.callTool({name, arguments: {district: 'sample'}});
        expect((await call('world_inspect')).structuredContent).toEqual(run('inspect', 'sample'));
        expect((await call('world_build')).structuredContent).toEqual({...summary, artifact: name});
        expect(readFileSync(file)).toEqual(bundle);
        write({...court, seam: 10});
        const error = await call('world_validate');
        expect(error.isError).toBe(true);
        expect(JSON.stringify(error.content)).not.toContain(root);
        write(court);
      } finally { await client.close(); }
    }
    expect(summary.compiler).toBe(compilerVersion);
    writeFileSync(file, 'different');
    expect(() => run('build', 'sample')).toThrow(/differs/);
    expect(readFileSync(file, 'utf8')).toBe('different');
    writeFileSync(join(dir, 'court.json'), ' '.repeat(65537));
    expect(() => run('inspect', 'sample')).toThrow(/64 KiB/);
    unlinkSync(join(dir, 'court.json'));
    symlinkSync('../../region.json', join(dir, 'court.json'));
    expect(() => run('build', 'sample')).toThrow(/local UTF-8 JSON/);
  } finally {
    for (const path of [file, join(dir, 'court.json'), join(root, 'region.json')]) {
      try { unlinkSync(path); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    }
    for (const path of [dir, join(root, 'districts'), join(root, 'exports'), root]) {
      try { rmdirSync(path); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    }
  }
}, 15000);
