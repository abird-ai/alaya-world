import {expect, test} from 'bun:test';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import registry from '../atlas/sources.json';
import type {PreviewState} from '../src/preview/session.ts';

test('paired MCP keeps the draft through stale edits and a mismatched confirmation, then accepts a retry', async () => {
  mkdirSync('.cache', {recursive:true});
  const root = mkdtempSync(resolve('.cache/companion-')), district = 'sample';
  const file = join(root, 'districts', district, 'court.json');
  const layout = {
    schema:1, kind:'court-layout', region:'earth/sg', destination:'sg-sample',
    frame:{id:'sample', kind:'local', axes:'east-up-south', units:'metres'},
    provenance:{origin:'original', representation:'fictional', license:'MIT', credit:'Example'},
    bounds:[-6,6,-4,4], level:0, seam:0, paving:['#ffeedd','#97ba48'], screens:[],
    arrival:{x:-4,z:0}, seat:{id:'quiet',point:{x:4,z:0}},
  };
  const client = new Client({name:'companion-test', version:'1.0.0'});
  const call = (name:string, args:Record<string,unknown>) => client.callTool({name, arguments:args});
  async function result(name:string, args:Record<string,unknown>) {
    const {isError, structuredContent} = await call(name, args);
    if (isError || !structuredContent) throw Error(name + ' failed');
    return structuredContent as Record<string,unknown>;
  }
  const code = crypto.randomUUID().replaceAll('-', ''), session = crypto.randomUUID();
  const tool = resolve(process.env.ALAYA_WORLD_CLI ?? 'src/cli.ts');
  const args = ['--no-env-file','--no-install',tool,'--workspace',root];
  try {
    mkdirSync(join(root,'districts',district), {recursive:true});
    writeFileSync(join(root,'region.json'), JSON.stringify({...registry.regions.find(r => r.id === layout.region),
      schema:1, kind:'region-source', stage:'planned', coordinateSystem:'WGS84'}));
    writeFileSync(file, JSON.stringify(layout));
    const build = Bun.spawnSync([process.execPath, ...args, 'build', district]);
    expect(build.exitCode).toBe(0);
    const {root:first} = JSON.parse(build.stdout.toString()) as {root:string};
    await client.connect(new StdioClientTransport({command:process.execPath, env:{ALAYA_WORLD_PAIR:code},
      args:[...args, 'mcp', '--preview', 'http://127.0.0.1:5173']}));
    const {connector} = await result('preview_status', {});
    if (typeof connector !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(connector)) throw Error('Expected loopback');

    // Only the tab is a stand-in: acknowledge preparation, report selection on the next observation.
    const sent: string[] = [];
    let active: PreviewState['active'] = null, staleAck = false;
    const peer = new WebSocket(connector.replace('http:', 'ws:') + '/preview', {headers:{Origin:connector}});
    await new Promise<void>((ready, reject) => {
      peer.onopen = () => peer.send(JSON.stringify({session, code}));
      peer.onclose = peer.onerror = () => reject(Error('Connector unavailable'));
      peer.onmessage = ({data}) => {
        const {ping, id, nextRoot, bundle} = JSON.parse(String(data));
        if (ping) { peer.send('{"pong":1}'); ready(); return; }
        const pending = staleAck ? active?.root : nextRoot;
        peer.send(JSON.stringify({id, state:{session, release:null, reader:1, active,
          pending:pending ?? null, phase:nextRoot ? 'preparing' : 'ready'}}));
        if (!nextRoot) return;
        sent.push(bundle);
        if (pending !== nextRoot) return;
        active = {root:nextRoot, generation:sent.length, worker:sent.length, scope:'local-court',
          destination:layout.destination, frame:layout.frame.id, camera:null,
          site:{id:layout.seat.id, kind:'meditate', ...layout.seat.point},
          visitor:{...layout.arrival, yaw:0, pose:'stand', moving:false}};
      };
    });
    const observe = async () => (await result('preview_observe', {session})).active;
    const draft = {session, district, nextRoot:first};
    expect((await result('preview_open', draft)).pending).toBe(first);
    const original = await observe();
    expect(original).toMatchObject({root:first, generation:1, worker:1});
    const stale = {...draft, root:first, generation:1};
    writeFileSync(file, '{');
    expect((await call('world_build', {district})).isError).toBe(true);
    expect((await call('preview_update', stale)).isError).toBe(true);
    writeFileSync(file, JSON.stringify({...layout, paving:['#abcdef','#97ba48']}));
    expect((await call('preview_update', stale)).isError).toBe(true);
    expect(await observe()).toEqual(original);
    const {root:nextRoot} = await result('world_build', {district});
    if (typeof nextRoot !== 'string') throw Error('Missing rebuilt root');
    expect(nextRoot).not.toBe(first);
    const update = {...stale, nextRoot};
    staleAck = true;
    expect((await call('preview_update', update)).isError).toBe(true);
    staleAck = false;
    expect(await observe()).toEqual(original);
    expect(await result('preview_update', update)).toMatchObject({pending:nextRoot, active:original});
    expect(await observe()).toMatchObject({root:nextRoot, generation:3, worker:3});
    expect(sent).toEqual([first, nextRoot, nextRoot].map(id => readFileSync(join(root,'exports',id + '.court'),'utf8')));
  } finally {
    await client.close();
    rmSync(root, {recursive:true, force:true});
  }
}, 10000);
