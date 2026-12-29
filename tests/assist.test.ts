import {expect, test} from 'bun:test';
import {mkdirSync, mkdtempSync, readdirSync, rmdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {z} from 'zod';

test('Build assist shares only the approved paint, once per request, until the editor takes over', async () => {
  const editor = 'http://127.0.0.1:4290', other = 'http://127.0.0.1:4291';
  const probe = Bun.serve({hostname:'127.0.0.1', port:0, fetch:() => new Response(null, {status:404})});
  const {origin, port} = probe.url;
  await probe.stop(true);
  const tool = resolve(process.env.ALAYA_WORLD_CLI ?? 'src/cli.ts');
  const args = ['--no-env-file', '--no-install', tool, 'mcp', '--assist'];
  const freshCode = () => crypto.randomUUID().replaceAll('-', '');
  const code = freshCode(), client = new Client({name:'assist-test', version:'1.0.0'});
  let session = '';
  const post = (path:string, body:object, from = editor, signal = AbortSignal.timeout(3000)) =>
    fetch(origin + path, {method:'POST', credentials:'omit', redirect:'error', proxy:false, signal,
      headers:{Origin:from, 'Content-Type':'application/json'}, body:JSON.stringify(body)});
  async function ok(request:Promise<Response>) {
    const response = await request;
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(editor);
    return response.json();
  }
  async function refused(request:Promise<Response>) {
    const response = await request;
    expect(response.status).not.toBe(200);
    await response.body?.cancel();
  }
  async function call(name:string, args:Record<string,unknown>) {
    const result = await client.callTool({name, arguments:args});
    const wire = JSON.stringify(result);
    expect(wire).not.toContain(code);
    if (session) expect(wire).not.toContain(session);
    if (result.isError) expect(result.structuredContent).toBeUndefined();
    else expect(result.content).toEqual([{type:'text', text:JSON.stringify(result.structuredContent)}]);
    return result;
  }
  const waiting = {state:'waiting'};
  async function see(expected:object, previous?:object) {
    // Only the start/abort of a long POST races observation on the separate stdio pipe.
    for (let n = 0; ; n++) {
      const {structuredContent} = await call('build_brief', {});
      if (previous && n < 24 && Bun.deepEquals(structuredContent, previous)) continue;
      expect(structuredContent).toEqual(expected);
      return;
    }
  }
  const paint = (intent:string) => ({requestId:crypto.randomUUID(), intent, selection:'promontoryWalk.teak', before:'#825640'});
  const colour = (brief:object, signal?:AbortSignal) => post('/colour', {session, ...brief}, editor, signal);
  const propose = (requestId:string, after = '#b97448') => call('build_propose_colour', {requestId, after});

  mkdirSync('.cache', {recursive:true});
  const cwd = mkdtempSync(resolve('.cache/assist-'));
  try {
    const wrong = Bun.spawnSync([process.execPath, ...args, 'http://localhost:4290', port],
      {cwd, env:{ALAYA_WORLD_PAIR:freshCode()}, stdin:'ignore', timeout:3000});
    expect(wrong.exitCode).toBe(1);
    await client.connect(new StdioClientTransport({command:process.execPath, cwd, env:{ALAYA_WORLD_PAIR:code},
      args:[...args, editor, port]}));
    expect((await client.listTools()).tools.map(t => t.name).sort()).toEqual(['build_brief', 'build_propose_colour']);
    expect(client.getServerCapabilities()?.resources).toBeUndefined();
    await see(waiting);
    const protocol = 'build-paint:1';
    await refused(post('/pair', {protocol, code}, other));
    await refused(post('/pair', {protocol, code:freshCode()}));
    await refused(post('/pair', {protocol:'build-paint:2', code}));
    const pair = z.strictObject({protocol:z.literal(protocol), session:z.uuidv4(), expires:z.int()})
      .parse(await ok(post('/pair', {protocol, code})));
    session = pair.session;
    expect(pair.expires).toBeGreaterThan(Date.now());
    expect(pair.expires).toBeLessThanOrEqual(Date.now() + 900_000);
    await see(waiting);
    await refused(post('/pair', {protocol, code}));

    const first = paint('Warm the bench slats.'), stranger = crypto.randomUUID();
    await refused(post('/colour', {session, ...first}, other));
    for (const change of [{session:stranger}, {intent:''}, {intent:'x'.repeat(501)}, {requestId:Bun.randomUUIDv7()},
      {selection:''}, {before:'#abc'}, {path:'city.json'}]) await refused(colour({...first, ...change}));
    await see(waiting);
    expect((await propose(first.requestId)).isError).toBe(true);

    const stopped = paint('Try a darker teak.'), pending = colour(stopped);
    await see(stopped, waiting);
    expect(await ok(post('/cancel', {session, requestId:stopped.requestId}))).toEqual({ok:true});
    await refused(pending);
    await see(waiting);
    expect((await propose(stopped.requestId)).isError).toBe(true);

    // Reject the first suggestion locally. Refinement needs fresh consent for the unchanged paint.
    let stale = stopped.requestId;
    for (const [brief, after] of [[first, '#b97448'], [paint('Less orange, please.'), '#a3785e']] as const) {
      const {requestId} = brief, reply = colour(brief);
      await see(brief, waiting);
      await refused(post('/cancel', {session, requestId:stale}));
      expect((await propose(stale)).isError).toBe(true);
      expect((await propose(requestId, brief.before)).isError).toBe(true);
      expect((await propose(requestId, '#abc')).isError).toBe(true);
      await see(brief);
      expect((await propose(requestId, after)).structuredContent).toEqual({proposed:true});
      expect(await ok(reply)).toEqual({requestId, after});
      await see(waiting);
      expect((await propose(requestId, after)).isError).toBe(true);
      await refused(colour(brief));
      stale = requestId;
    }

    const controller = new AbortController(), lost = paint('Try a lighter teak.');
    const abandoned = colour(lost, controller.signal);
    await see(lost, waiting);
    controller.abort();
    await expect(abandoned).rejects.toMatchObject({name:'AbortError'});
    await see(waiting, lost);
    await ok(post('/cancel', {session, requestId:lost.requestId}));
    await refused(colour(lost));
    expect((await propose(lost.requestId)).isError).toBe(true);

    const last = paint('Make it cooler.'), outstanding = colour(last);
    await see(last, waiting);
    await refused(post('/disconnect', {session:stranger}));
    expect(await ok(post('/disconnect', {session}))).toEqual({ok:true});
    await refused(outstanding);
    await see({state:'closed'});
    expect((await propose(last.requestId)).isError).toBe(true);
    await refused(colour(paint('One more.')));
    await refused(post('/pair', {protocol, code}));
  } finally {
    try { await client.close(); expect(readdirSync(cwd)).toEqual([]); }
    finally { rmdirSync(cwd); }
  }
}, 10000);
