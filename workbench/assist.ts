import {boundedBytes} from './response.ts';

// Only the workspace built with --assist can reach this one companion.
// The session stays in this tab; the agent receives no project identifier.
export function localAgent(origin: string, report: (message: string) => void) {
  let session = '', expiry: number;
  let pending: AbortController | undefined;
  let requestId = '';
  const panel = document.createElement('section');
  const help = document.createElement('p');
  help.textContent = `Use your own MCP agent at ${origin}. Only share the request below. Your agent’s provider and charges still apply. Never enter an API key.`;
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
    return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  }
  function sync(message: string) {
    pairing.hidden = !!session;
    pair.disabled = code.disabled = !!pending;
    disconnect.hidden = !session;
    stop.textContent = session ? 'Stop request' : 'Cancel pairing';
    stop.hidden = !pending;
    send.hidden = !session || !!pending || !requestId;
    status.textContent = message;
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
  }
  function close() {
    window.clearTimeout(expiry);
    if (session) void post('disconnect', {session}).catch(() => {});
    session = '';
    reset();
  }
  function end(message: string) {
    // A pasted reply or a staged colour belongs to the contributor, not the connection.
    close();
    report(message + ' Pair again with a fresh code to share another request.');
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
      const result = await post('pair', {protocol, code: value}, task.signal);
      if (task !== pending) return;
      task.signal.throwIfAborted();
      const remaining = result.expires - Date.now();
      if (result.protocol !== protocol || Object.keys(result).length !== 3 ||
          typeof result.session !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(result.session) ||
          !Number.isSafeInteger(result.expires) || remaining <= 0 || remaining > 900000) throw Error();
      session = result.session;
      expiry = window.setTimeout(() => end('Agent pairing expired.'), remaining);
      pending = undefined;
      sync('Paired. No request shared yet.');
      send.focus();
    } catch {
      if (pending !== task) return;
      pending = undefined;
      sync('Could not pair. Check your local companion and use a fresh code, or copy the prompt instead.');
      code.focus();
    } finally { clearTimeout(timer); }
  };
  function preview(id: string, intent: string, selection: string, before: string,
    current: () => boolean, receive: (after: string) => void) {
    reset();
    requestId = id;
    const brief = {requestId: id, intent, selection, before};
    const text = payload.textContent = JSON.stringify(brief, null, 2);
    sync(session ? 'Paired. Check this request before sharing.' : 'Pairing alone does not share the request.');
    stop.onclick = () => {
      if (!session) {
        pending?.abort();
        pending = undefined;
        sync('Pairing cancelled. Try a fresh code.');
        code.focus();
        return;
      }
      cancel();
      sync('Stopped. Preview again to send a new request. An agent may already have read this one.');
      status.tabIndex = -1;
      status.focus();
    };
    send.onclick = async () => {
      if (pending || !session || id !== requestId || payload.textContent !== text || !current()) return;
      const task = pending = new AbortController();
      sync('Waiting for your agent. Ask it to read the brief and propose one colour.');
      stop.focus();
      const timer = window.setTimeout(() => task.abort(), 95000);
      try {
        const result = await post('colour', {session, ...brief}, task.signal);
        if (task !== pending || id !== requestId || !current()) return;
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
  function focus() { (session ? send : code).focus(); }
  return {preview, focus, reset, close, disconnect};
}
