import type {localAgent} from './assist.ts';
import {prepareBrief, proposedColour, replyLimit, type Context} from './proposal.ts';
import {sceneImage} from './scene-image.ts';
import type {Scene} from './viewer.ts';

export function agentBrief(read: () => Context | undefined, propose: (colour: string) => void,
  agent?: ReturnType<typeof localAgent>, scene?: () => Scene | undefined) {
  const panel = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = agent ? 'Use my agent or copy a prompt' : 'Prepare a prompt for your own AI';
  const help = document.createElement('p');
  help.id = 'briefHelp';
  help.textContent = 'Preview sends nothing. Leave out secrets, local paths and file contents. Review the prompt before sharing.';
  const intent = document.createElement('textarea');
  const label = document.createElement('label');
  label.htmlFor = intent.id = 'briefIntent';
  intent.rows = 3;
  intent.required = true;
  intent.maxLength = 500;
  intent.setAttribute('aria-describedby', help.id);
  label.textContent = `Describe your change (required, up to ${intent.maxLength} characters)`;
  const preview = document.createElement('button');
  preview.textContent = 'Preview prompt';
  const review = document.createElement('div');
  const output = document.createElement('textarea');
  const title = document.createElement('label');
  title.htmlFor = output.id = 'briefPrompt';
  title.textContent = agent ? 'Manual prompt · includes the path and build digest' : 'Prompt to review';
  output.rows = 12;
  output.readOnly = true;
  output.translate = false;
  intent.autocomplete = output.autocomplete = 'off';
  intent.spellcheck = output.spellcheck = false;
  const copy = document.createElement('button');
  copy.textContent = 'Copy prompt';
  preview.type = copy.type = 'button';
  preview.className = copy.className = 'secondary';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');

  const handoff = document.createElement('div');
  const reply = document.createElement('textarea');
  const paste = document.createElement('label');
  paste.htmlFor = reply.id = 'briefReply';
  paste.textContent = `Paste your agent’s JSON reply (up to ${replyLimit} characters)`;
  reply.rows = 4;
  reply.maxLength = replyLimit + 1; // Never truncate an oversized paste to a valid reply.
  reply.autocomplete = 'off';
  reply.autocapitalize = 'none';
  reply.setAttribute('autocorrect', 'off');
  reply.spellcheck = reply.translate = false;
  const check = document.createElement('button');
  check.className = 'secondary';
  check.textContent = 'Review change';
  const change = document.createElement('p');
  change.id = 'briefChange';
  change.translate = false;
  change.setAttribute('data-value', '');
  change.setAttribute('role', 'status');
  const accept = document.createElement('button');
  accept.textContent = 'Accept and stage';
  accept.setAttribute('aria-describedby', change.id);
  const reject = document.createElement('button');
  reject.textContent = 'Reject and refine';
  reject.className = 'secondary';
  check.type = accept.type = reject.type = 'button';
  handoff.append(paste, reply, check, change, accept, reject);
  review.hidden = true;
  review.append(title, output, copy);
  panel.append(summary, help, label, intent, preview, review, status);

  let reviewed = '', requestId = '';
  let image: AbortController | undefined;
  function resetReply() {
    reject.hidden = accept.hidden = true;
    accept.onclick = null;
    change.textContent = '';
    reply.removeAttribute('aria-invalid');
    reply.removeAttribute('aria-describedby');
  }
  function clear(message = '') {
    if (review.contains(document.activeElement) || handoff.contains(document.activeElement)) preview.focus();
    image?.abort();
    image = undefined;
    agent?.reset();
    review.hidden = true;
    handoff.remove();
    resetReply();
    reply.value = output.value = reviewed = requestId = '';
    status.textContent = message;
  }
  intent.addEventListener('input', () => {
    intent.setCustomValidity('');
    intent.removeAttribute('aria-invalid');
    clear();
  });
  panel.addEventListener('toggle', () => { if (!panel.open) clear(); });

  function current() {
    try {
      const context = read();
      if (context && requestId) return prepareBrief(context, intent.value, requestId);
    } catch { /* A failed read must block both copy and staging. */ }
  }
  preview.addEventListener('click', () => {
    clear();
    const valid = intent.value.length <= intent.maxLength && intent.value.trim().length > 0;
    intent.setCustomValidity(valid ? '' : `Describe the change in 1–${intent.maxLength} characters.`);
    if (!valid) {
      intent.setAttribute('aria-invalid', 'true');
      intent.reportValidity();
      return;
    }
    requestId = crypto.randomUUID();
    const brief = current();
    if (!brief) return clear('Choose a source file from a successful build, then preview again.');
    const text = output.value = reviewed = brief.text;
    const {paint} = brief;
    if (paint) {
      const currentPaint = () => !!confirmed(text)?.paint;
      const view = scene?.();
      if (view) image = sceneImage(copy, view, currentPaint);
      if (agent) {
        // The transport sees only the reviewed request and named colour. Bind the
        // result back to the private path and exact revision in this document.
        const controls = agent.preview(requestId, intent.value, paint.selection, paint.before,
          currentPaint, after => {
            const raw = JSON.stringify({...paint, after});
            if (!proposedColour(raw, paint)) throw Error('Invalid proposal');
            resetReply();
            reply.value = raw;
            if (controls.contains(document.activeElement)) check.focus();
          });
        review.prepend(controls);
      }
      panel.append(handoff);
    }
    review.hidden = false;
    output.setSelectionRange(0, 0);
    if (agent && paint) agent.focus(); else output.focus();
  });

  // Recheck the entire prompt, including the paint target, before acting on it.
  function confirmed(text: string) {
    if (!text || reviewed !== text || !panel.isConnected || !panel.open) return;
    const brief = current();
    if (output.value === text && brief?.text === text) return brief;
    clear('The selection or request changed. Preview the prompt again.');
  }
  output.addEventListener('copy', event => {
    if (!confirmed(reviewed)) event.preventDefault();
  });
  copy.addEventListener('click', async () => {
    const text = reviewed;
    if (!confirmed(text)) return;
    try {
      await navigator.clipboard.writeText(text);
      if (confirmed(text)) status.textContent = 'Prompt copied.';
    } catch {
      if (!confirmed(text)) return;
      output.focus();
      output.select();
      status.textContent = 'Clipboard unavailable. Copy the selected text manually.';
    }
  });

  reject.onclick = () => {
    clear('Proposal rejected. Adjust your request and preview it again.');
    intent.focus();
  };
  reply.addEventListener('input', () => { agent?.reset(); resetReply(); });
  check.addEventListener('click', () => {
    resetReply();
    const text = reviewed;
    const paint = confirmed(text)?.paint;
    if (!paint) return;
    const raw = reply.value;
    const after = proposedColour(raw, paint);
    if (!after) {
      change.textContent = 'Invalid or stale reply. Paste only the JSON from this prompt with a new #rrggbb colour.';
      reply.setAttribute('aria-invalid', 'true');
      reply.setAttribute('aria-describedby', change.id);
      reply.focus();
      return;
    }
    change.textContent = `${paint.path}\n${paint.selection}: ${paint.before} → ${after}\nStaging changes the editor only. Nothing is built or saved.`;
    reject.hidden = accept.hidden = false;
    accept.onclick = () => {
      if (!confirmed(text)?.paint) return;
      if (reply.value !== raw) return clear('The reply changed. Preview the prompt again.');
      try { propose(after); } catch { return clear('Could not stage this colour. Check the selection and try again.'); }
      clear('Colour staged. Choose Apply colour to check it.');
    };
  });
  return {panel, clear};
}
