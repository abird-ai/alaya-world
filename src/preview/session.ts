import {timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import type {ServerWebSocket} from 'bun';
import {z} from 'zod';
import {CourtError, slug} from '../compiler.ts';
import {connector, script} from './connector.ts';
import type {workspace} from '../workspace.ts';

export function guestOrigin(value: string): string {
  const host = typeof value === 'string' ? URL.parse(value)?.hostname : undefined;
  if (!host || value !== `https://${host}` || host.length > 253 || isIP(host) ||
      !host.includes('.') || host.endsWith('.localhost') || host === 'alaya.town' ||
      !host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))
    throw new CourtError('Expected a dedicated canonical HTTPS guest origin');
  return value;
}

// Accept a build substitution only, never a runtime global.
declare const __ALAYA_GUEST_ORIGIN__: string;
export const pinnedGuestOrigin = typeof __ALAYA_GUEST_ORIGIN__ === 'undefined' || '__ALAYA_GUEST_ORIGIN__' in globalThis
  ? undefined : guestOrigin(__ALAYA_GUEST_ORIGIN__);

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const handle = {session: z.uuid()};
const selection = {...handle, root: digest, generation: z.int().positive()};
const draft = {district: slug, nextRoot: digest.describe('Root returned by world_build')};
const metres = z.number().min(-128).max(128);
export const previewTools = {
  status: {description: 'Check pairing. The operator opens the connector and grants one tab. Never request their code.',
    inputSchema: z.strictObject({})},
  open: {description: 'Prepare an unkept court. Observe until the actual root is ready or refused.',
    inputSchema: z.strictObject({...handle, ...draft})},
  update: {description: 'Prepare a compatible replacement while stationary. Retain the current draft on refusal.',
    inputSchema: z.strictObject({...selection, ...draft})},
  observe: {description: 'Read actual selection, worker generation, pending root, route state, pose, camera and seat.',
    inputSchema: z.strictObject(handle)},
  act: {description: 'Walk to x,z in metres, focus or meditate at the observed site ID, or center the view. Observe progress.',
    inputSchema: z.strictObject({...selection, action: z.discriminatedUnion('kind', [
      z.strictObject({kind: z.literal('walk'), x: metres, z: metres}),
      z.strictObject({kind: z.enum(['focus','meditate']), site: slug}),
      z.strictObject({kind: z.literal('center')}),
    ])})},
  capture: {description: 'Capture the next scene frame. Returns the latest JPEG resource handle and its actual selection.',
    inputSchema: z.strictObject(selection)},
  stop: {description: 'Cancel preparation, walking or meditation. Before first entry use null root and generation 0.',
    inputSchema: z.strictObject({...handle, root: digest.nullable(), generation: z.int().nonnegative()})},
  close: {description: 'Disconnect permanently, leaving the tab for manual use.', inputSchema: z.strictObject(handle)},
};
export type PreviewTool = keyof typeof previewTools;
const vector = z.tuple([z.number(), z.number(), z.number()]);
const state = z.object({...handle, release: digest.nullable(), reader: z.literal([1, 2, 3]), pending: digest.nullable(),
  phase: z.enum(['idle','preparing','ready','refused','walking','blocked','timed-out','stopped','arrived','meditating']),
  active: z.object({root: digest, generation: z.int().positive(), worker: z.int().positive(),
    scope: z.literal('local-court'), destination: slug, frame: slug,
    site: z.object({id: slug, kind: z.literal('meditate'), x: metres, z: metres}),
    visitor: z.object({x: metres, z: metres, yaw: z.number(), pose: z.enum(['stand','meditate']), moving: z.boolean()}),
    camera: z.object({eye: vector, target: vector, framing: z.number(), clear: z.boolean()}).nullable(),
  }).nullable(),
});
const reply = z.object({id: z.int().positive(), state: state.optional(), error: z.string().max(96).optional(),
  image: z.string().max(524288).regex(/^\/9j\/[A-Za-z0-9+/]+=*$/).optional(),
  width: z.int().min(1).max(960).optional(), height: z.int().min(1).max(640).optional(),
});
type Reply = z.output<typeof reply>;
export type PreviewState = z.output<typeof state>;
export type PreviewArgs<T extends PreviewTool> = z.input<(typeof previewTools)[T]['inputSchema']>;
type Status = {connected: true; session: string} | {connected: false; closed: true} |
  {connected: false; connector: string; expires: number};
type Frame = PreviewState & {capture: {uri: string; mimeType: string; width: number; height: number}};
type Peer = ServerWebSocket<undefined>;

// One opt-in process, one trusted workspace and one tab. No arbitrary URLs,
// paths, script evaluation, reconnection or durable screenshot store.
export function createPreview(run: ReturnType<typeof workspace>, app: string, code: string) {
  const guest = pinnedGuestOrigin !== undefined && app === pinnedGuestOrigin;
  if (!guest && (!/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):[1-9]\d{0,4}$/.test(app) || URL.parse(app)?.origin !== app))
    throw new CourtError('Select a trusted HTTP loopback application origin with an explicit port' +
      (pinnedGuestOrigin ? ' or the pinned HTTPS guest origin' : ''));
  if (!/^[a-f0-9]{24,64}$/.test(code)) throw new CourtError('Set ALAYA_WORLD_PAIR to a fresh 24–64 character lower-case hex code');
  let peer: Peer | undefined, session = '', closed = false, serial = 0;
  let image: {uri: string; blob: string; mimeType: string} | undefined;
  let flight: {id: number; resolve: (value: Reply) => void; reject: (reason: Error) => void} | undefined;
  const expiry = Date.now() + 180000;
  let last = 0;
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    flight?.reject(new CourtError('Preview disconnected'));
    image = undefined; session = ''; code = '';
    peer?.close(); peer = undefined;
    void server.stop(true);
  }
  function ping() {
    if (!peer) { if (Date.now() >= expiry) close(); return; }
    if (Date.now() - last > 10000) return close();
    peer.send('{"ping":1}');
  }
  function receive(socket: Peer, message: string) {
    const data = JSON.parse(message);
    if (!peer) {
      if (closed || Date.now() >= expiry || !z.uuid().safeParse(data.session).success ||
        typeof data.code !== 'string' || data.code.length !== code.length || !/^[a-f0-9]+$/.test(data.code) ||
        !timingSafeEqual(Buffer.from(code), Buffer.from(data.code))) return socket.close();
      peer = socket; session = data.session; code = ''; last = Date.now(); ping();
      return;
    }
    if (socket !== peer) return socket.close();
    if (data.pong === 1) { last = Date.now(); return; }
    const answer = reply.parse(data);
    if (!flight || answer.id !== flight.id) return close();
    flight.resolve(answer);
  }
  const server = Bun.serve<undefined>({
    hostname: '127.0.0.1', port: 0, maxRequestBodySize: 0,
    fetch(req, srv) {
      const host = '127.0.0.1:' + srv.port, url = new URL(req.url);
      if (closed || req.method !== 'GET' || req.headers.get('host') !== host || url.host !== host || url.search || peer)
        return new Response(null, {status: 403});
      if (url.pathname === '/preview' && req.headers.get('origin') === 'http://' + host && srv.upgrade(req)) return;
      if (url.pathname === '/favicon.ico') return new Response(null, {status: 204});
      if (url.pathname !== '/' && url.pathname !== '/connector.js') return new Response(null, {status: 404});
      const html = url.pathname === '/';
      return new Response(html ? connector(app, srv.port!, guest) : script, {headers: {
        'Content-Type': (html ? 'text/html' : 'text/javascript') + '; charset=utf-8',
        'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src ws://" + host,
      }});
    },
    websocket: {
      maxPayloadLength: 540672, idleTimeout: 12, backpressureLimit: 131072, closeOnBackpressureLimit: true,
      message(ws, message) {
        try { if (typeof message !== 'string') return ws.close(); receive(ws, message); }
        catch { ws.close(); }
      },
      close(ws) { if (ws === peer) close(); },
    },
  });
  const timer = setInterval(ping, 2000);
  function call<T extends PreviewTool>(tool: T, input: PreviewArgs<T>, signal?: AbortSignal):
    Promise<T extends 'status' ? Status : T extends 'capture' ? Frame : PreviewState>;
  async function call(tool: PreviewTool, input: unknown, signal?: AbortSignal): Promise<Status | Frame | PreviewState> {
    if (!Object.hasOwn(previewTools, tool)) throw new CourtError('Unknown preview operation');
    if (tool === 'status') {
      if (!previewTools.status.inputSchema.safeParse(input).success) throw new CourtError('Invalid status arguments');
      return closed ? {connected:false, closed:true} : peer ? {connected:true, session} :
        {connected:false, connector:server.url.origin, expires:expiry};
    }
    const parsed = previewTools[tool].inputSchema.safeParse(input);
    if (!parsed.success) throw new CourtError('Invalid preview arguments');
    const args = parsed.data as PreviewArgs<typeof tool>;
    if (!peer || args.session !== session) throw new CourtError('No matching approved preview');
    if (flight) throw new CourtError('Preview busy; observe before retrying');
    if (signal?.aborted) throw new CourtError('Cancelled');
    const id = ++serial;
    let command: object = {...args, op:tool};
    if ('district' in args) {
      const court = run.compile(args.district);
      if (court.summary.root !== args.nextRoot) throw new CourtError('Source changed; rebuild and confirm the new root');
      command = {root:null, generation:0, ...command, bundle:court.bundle.toString('utf8')};
    } else if ('action' in args) {
      command = {...args, ...args.action, op:args.action.kind};
    }
    const pending = Promise.withResolvers<Reply>();
    flight = {id, ...pending};
    const timeout = setTimeout(close, 5000);
    signal?.addEventListener('abort', close, {once:true});
    try {
      peer.send(JSON.stringify({...command, id}));
      const result = await pending.promise;
      if (result.error) throw new CourtError(result.error);
      const report = result.state;
      if (!report || report.session !== session || report.active?.worker !== report.active?.generation ||
          ('root' in args && (args.root !== (report.active?.root ?? null) || args.generation !== (report.active?.generation ?? 0))))
        throw new CourtError('Unexpected preview selection');
      if ('nextRoot' in args && (report.phase !== 'preparing' || report.pending !== args.nextRoot ||
          (tool === 'open' && report.active !== null)))
        throw new CourtError('Unexpected draft confirmation; observe before retrying');
      if (tool === 'capture') {
        if (!result.image || !result.width || !result.height) throw new CourtError('Missing preview image');
        const uri = 'alaya-preview://capture/' + crypto.randomUUID();
        image = {uri, blob:result.image, mimeType:'image/jpeg'};
        return {...report, capture:{uri, mimeType:image.mimeType, width:result.width, height:result.height}};
      }
      if (tool === 'close') close();
      return report;
    } finally {
      flight = undefined; clearTimeout(timeout); signal?.removeEventListener('abort', close);
    }
  }
  function read(uri: string) {
    if (!image || uri !== image.uri) throw new CourtError('Capture unavailable');
    return {...image};
  }
  return {call, read, close};
}
