// Runs only on the SDK's private loopback origin. No page injection, browser
// debugging, iframe permissions or application CSP exceptions are needed.
export function connector(app: string, port: number, guest: boolean) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ālaya · Connect a preview</title>
<style>body{background:#18332c;color:#f7eed8;font:16px/1.55 system-ui;margin:10vh auto;padding:1rem;max-width:26rem}h1{font:2rem Georgia}input,button{box-sizing:border-box;width:100%;padding:.8rem;margin:.5rem 0;font:inherit;border:0;border-radius:.6rem}button{background:#edcc95;color:#222;cursor:pointer}</style>
<h1>Connect a Solo preview</h1>
<p>Open ${app} in a new tab. Only allow control if you started these local tools yourself.</p>
<form data-url="${app}/sanctuary?solo=1&amp;${guest ? 'guest=1' : 'dev=court:1'}&amp;controller=${port}"><label>One-time pairing code<input type="password" required maxlength="64" autocomplete="off"></label><button>Open preview</button></form>
<p role="status">Leave this connector open. Closing either tab ends control.</p>
<script src="/connector.js"></script></html>`;
}

export const script = `
const form = document.querySelector('form'), statusLine = document.querySelector('[role=status]');
let tab, port, socket;
function end() {
  port?.postMessage({closed:true});
  port?.close(); socket?.close();
  statusLine.textContent = 'Disconnected. Start another session to pair again.';
}
form.onsubmit = e => {
  e.preventDefault();
  const url = new URL(form.dataset.url);
  tab = window.open(url, '_blank');
  if (!tab) { statusLine.textContent = 'Allow pop-ups for this connector, then try again.'; return; }
  form.hidden = true;
  statusLine.textContent = 'Confirm control in the new tab.';
  window.addEventListener('message', function accept(e) {
    if (e.source !== tab || e.origin !== url.origin || e.data?.type !== 'alaya-court-control/1' || e.ports.length !== 1) return;
    window.removeEventListener('message', accept);
    port = e.ports[0];
    socket = new WebSocket('ws://' + location.host + '/preview');
    socket.onopen = () => {
      const input = form.querySelector('input');
      socket.send(JSON.stringify({code:input.value, session:e.data.session}));
      input.value = '';
    };
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.ping && !statusLine.dataset.connected) {
        statusLine.dataset.connected = '1';
        statusLine.textContent = 'Connected. Close this tab to disconnect.';
      }
      port.postMessage(message);
    };
    port.onmessage = event => {
      if (event.data.closed) return end();
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event.data));
    };
    socket.onclose = end;
  });
};
window.addEventListener('pagehide', end);
`;
