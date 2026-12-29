import {copyField} from './copy.ts';
import {boundedBytes} from './response.ts';

// The MCP client launches stdio. Only the browser talks to the companion port.
function agentSetup(origin: string) {
  const setup = document.createElement('details'), summary = document.createElement('summary');
  setup.id = 'agentSetup';
  summary.textContent = 'Set up my AI assistant (MCP)';
  setup.append(summary);
  function explain(text: string) {
    const p = document.createElement('p');
    p.textContent = text;
    setup.append(p);
  }
  explain('Get one paint or height suggestion at a time. You decide whether to apply it. No MCP client? Copy a prompt instead.');
  explain('In your local MCP client, add a stdio server. Replace the example path with your trusted World CLI. Refresh the template each time you start Build.');
  const field = document.createElement('textarea'), label = document.createElement('label');
  label.htmlFor = field.id = 'agentRecipe';
  label.textContent = 'Launch template for this workspace';
  field.readOnly = true;
  field.rows = 12;
  field.autocomplete = 'off';
  field.translate = field.spellcheck = false;
  const recipe = field.value = JSON.stringify({command: 'bun', args: [
    '--no-env-file', '--no-install', '/absolute/path/to/alaya-world/src/cli.ts',
    'mcp', '--assist', location.origin, new URL(origin).port,
  ]}, null, 2);
  const copy = document.createElement('button'), status = document.createElement('p');
  copy.type = 'button';
  copy.id = 'copyAgentRecipe';
  copy.className = 'secondary';
  copy.textContent = 'Copy launch template';
  status.setAttribute('role', 'status');
  setup.append(label, field, copy, status);
  explain('Choose “Create a world” or open a city project. In Edit, select a named paint, Barrage lamps or Canopy crown. Open “Use my agent or copy a prompt”, describe your change and choose “Preview prompt”.');
  explain('Start the companion outside your projects with a minimal environment. Set ALAYA_WORLD_PAIR only for that process: 16 random bytes as 32 lowercase hex digits. Never save the code or send it to your assistant.');
  explain('Within 3 minutes, enter the code here and choose “Pair agent”. To pair again, restart the companion with a fresh code.');
  explain('“Share this request” sends only the fields shown. Your assistant may forward them to a provider and incur charges.');
  const cancel = copyField(copy, field, status, text =>
    setup.open && field.checkVisibility() && field.value === recipe && text === recipe, 'Launch template copied.');
  function clear() { cancel(); status.textContent = ''; }
  setup.ontoggle = () => { if (!setup.open) clear(); };
  const home = document.querySelector<HTMLElement>('#play')!;
  function move(pairing?: HTMLElement) {
    if ((pairing ?? home) === setup.parentElement) return;
    clear();
    setup.open = false;
    if (pairing) pairing.prepend(setup); else home.append(setup);
  }
  move();
  return {move, summary};
}

type Suggestion = {requestId: string; intent: string; selection: string; before: string; alternative?: string};

// Only the workspace built with --assist can reach this one companion.
// The session stays in this tab; the agent receives no project identifier.
export function localAgent(origin: string, report: (message: string) => void, changed: () => void) {
  let session = '', expiry: number;
  let pending: AbortController | undefined;
  let requestId = '', shape = false, supportsShape = false;
  const paintOnly = () => !!session && shape && !supportsShape;
  const setup = agentSetup(origin);
  const panel = document.createElement('section');
  const help = document.createElement('p');
  help.textContent = `Local companion: ${origin}. Check the request below. Your agent’s provider and charges still apply. Never enter an API key.`;
  const pairing = document.createElement('div');
  const label = document.createElement('label');
  const code = document.createElement('input');
  label.htmlFor = code.id = 'agentCode';
  label.textContent = 'One-time local pairing code';
  code.type = 'password';
  code.autocomplete = 'off';
  code.maxLength = 65;
  const payload = document.createElement('pre');
  payload.id = 'agentContext';
  payload.translate = false;
  const status = document.createElement('p');
  status.id = 'agentStatus';
  status.tabIndex = -1;
  status.setAttribute('role', 'status');
  function button(id: string, caption: string) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.textContent = caption;
    b.className = 'secondary';
    return b;
  }
  const pair = button('pairAgent', 'Pair agent'), send = button('sendBrief', 'Share this request');
  const stop = button('stopAgent', 'Stop request'), disconnect = button('disconnectAgent', 'Disconnect agent');
  pairing.append(label, code, pair);
  panel.append(help, payload, pairing, send, stop, status);
  disconnect.hidden = true;

  async function post(path: string, body: object, signal?: AbortSignal) {
    const active = signal ?? AbortSignal.timeout(5000);
    const response = await fetch(origin + '/' + path, {method: 'POST', mode: 'cors', credentials: 'omit',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal: active,
      redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', keepalive: !signal});
    if (response.status !== 200 || !response.body || response.redirected ||
        response.url !== origin + '/' + path) throw Error();
    const bytes = await boundedBytes(response.body, 512, active, 'Unexpected companion response');
    const result = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    return {result, headers: response.headers};
  }
  function sync(message: string) {
    pairing.hidden = !!session;
    pair.disabled = code.disabled = !!pending;
    disconnect.hidden = !session;
    stop.textContent = session ? 'Stop request' : 'Cancel pairing';
    stop.hidden = !pending;
    send.hidden = !session || !!pending || !requestId || paintOnly();
    status.textContent = requestId && paintOnly() ?
      'Paired for paint only. To ask about height, copy the prompt and paste the reply below.' : message;
    changed();
  }
  function cancel() {
    if (pending && session && requestId) void post('cancel', {session, requestId}).catch(() => {});
    pending?.abort();
    pending = undefined;
    requestId = code.value = '';
    code.removeAttribute('aria-invalid');
    code.removeAttribute('aria-describedby');
    send.onclick = stop.onclick = null;
    sync('');
  }
  function reset() {
    cancel();
    payload.textContent = '';
    panel.remove();
    setup.move();
  }
  function close() {
    window.clearTimeout(expiry);
    if (session) void post('disconnect', {session}).catch(() => {});
    session = '';
    supportsShape = false;
    reset();
  }
  function end(message: string) {
    // A pasted reply or a staged change belongs to the contributor, not the connection.
    close();
    report(message + ' Restart the companion with a fresh code to pair again.');
  }
  disconnect.onclick = () => end('Agent disconnected.');
  window.addEventListener('pagehide', close);
  code.oninput = () => {
    code.removeAttribute('aria-invalid');
    code.removeAttribute('aria-describedby');
    status.textContent = '';
  };
  pair.onclick = async () => {
    if (pending || session) return;
    if (!/^[a-f0-9]{24,64}$/.test(code.value)) {
      status.textContent = 'Enter the fresh 24–64 digit lowercase hexadecimal pairing code.';
      code.setAttribute('aria-invalid', 'true');
      code.setAttribute('aria-describedby', status.id);
      code.focus();
      return;
    }
    const value = code.value;
    code.value = '';
    const task = pending = new AbortController();
    sync('Pairing with the local companion…');
    const timer = window.setTimeout(() => task.abort(), 6000);
    try {
      const protocol = 'build-paint:1';
      const {result, headers} = await post('pair', {protocol, code: value}, task.signal);
      if (task !== pending) return;
      task.signal.throwIfAborted();
      const remaining = result.expires - Date.now();
      if (result.protocol !== protocol || Object.keys(result).length !== 3 ||
          typeof result.session !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(result.session) ||
          !Number.isSafeInteger(result.expires) || remaining <= 0 || remaining > 900000) throw Error();
      session = result.session;
      supportsShape = headers.get('Build-Shape') === '1';
      expiry = window.setTimeout(() => end('Agent pairing expired.'), remaining);
      pending = undefined;
      sync('Paired. No request shared yet.');
      focus();
    } catch {
      if (pending !== task) return;
      pending = undefined;
      sync('Could not pair. Check the editor address and port. Restart the companion with a fresh code or copy the prompt instead.');
      code.focus();
    } finally { clearTimeout(timer); }
  };
  function preview({requestId: id, intent, selection, before, alternative}: Suggestion,
    current: (receiving?: boolean) => boolean, receive: (after: string) => void) {
    reset();
    if (!session) setup.move(pairing);
    requestId = id;
    shape = alternative !== undefined;
    const brief = {requestId: id, intent, selection, before, alternative};
    const text = payload.textContent = JSON.stringify(brief, null, 2);
    sync(session ? 'Paired. Check this request before sharing.' : 'Pairing alone does not share the request.');
    stop.onclick = () => {
      if (!session) {
        pending?.abort();
        pending = undefined;
        sync('Pairing cancelled. Restart the companion with a fresh code to try again.');
        code.focus();
        return;
      }
      cancel();
      sync('Stopped. Preview again to send a new request. An agent may already have read this one.');
      status.focus();
    };
    send.onclick = async () => {
      if (pending || !session || paintOnly() || id !== requestId || payload.textContent !== text || !current()) return;
      const task = pending = new AbortController();
      sync(shape ? 'Waiting for your agent. Ask it to read the brief and propose the listed height if it fits.' :
        'Waiting for your agent. Ask it to read the brief and propose one colour.');
      stop.focus();
      const timer = window.setTimeout(() => task.abort(), 95000);
      try {
        const {result} = await post(shape ? 'shape' : 'colour', {session, ...brief}, task.signal);
        if (task !== pending || id !== requestId || !current(true)) return;
        task.signal.throwIfAborted();
        if (result.requestId !== id || typeof result.after !== 'string' || Object.keys(result).length !== 2) throw Error();
        receive(result.after);
        pending = undefined;
        requestId = '';
        sync('Proposal received. Review it below before staging.');
      } catch {
        if (task !== pending) return;
        cancel();
        sync('No usable reply. Preview again to retry, or copy the prompt.');
      } finally { clearTimeout(timer); }
    };
    return panel;
  }
  function focus() { (!session ? setup.summary : paintOnly() ? status : send).focus(); }
  return {preview, focus, reset, close, disconnect, get busy() { return !!pending; }};
}
