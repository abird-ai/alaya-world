import type {localAgent} from './assist.ts';
import {copyField} from './copy.ts';
import {intentLimit, paintScope, prepareBrief, proposedColour, proposedHeight, replyLimit, type Context} from './proposal.ts';
import {sceneImage} from './scene-image.ts';
import type {Scene} from './viewer.ts';

export function agentBrief(read: () => Context | undefined, ready: (receiving?: boolean) => boolean, propose: (colour: string) => void,
  stageHeight: (path: string, selection: string, before: string, after: string) => boolean,
  agent?: ReturnType<typeof localAgent>, scene?: () => Scene | undefined) {
  const panel = document.createElement('details');
  panel.id = 'brief';
  const summary = document.createElement('summary');
  summary.textContent = agent ? 'Use my agent or copy a prompt' : 'Prepare a prompt for your own AI';
  const help = document.createElement('p');
  help.id = 'briefHelp';
  help.textContent = 'Preview sends nothing. Leave out secrets, local paths and file contents. Review the prompt before sharing.';
  const effects = document.createElement('p'), option = document.createElement('label');
  effects.id = 'briefScope';
  const include = document.createElement('input');
  include.type = 'checkbox';
  include.autocomplete = 'off';
  option.htmlFor = include.id = 'includeScope';
  option.className = 'check';
  include.setAttribute('aria-describedby', effects.id);
  option.append(include, 'Include these effects in the request');
  const intent = document.createElement('textarea');
  const label = document.createElement('label');
  label.htmlFor = intent.id = 'briefIntent';
  intent.rows = 3;
  intent.required = true;
  intent.maxLength = intentLimit(); // Don't truncate the author's text when opting in.
  intent.setAttribute('aria-describedby', help.id);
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
  panel.append(summary, help, effects, option, label, intent, preview, review, status);

  let reviewed = '', requestId = '', resetOnRetire = false;
  let selection: string | undefined, scope: string | undefined;
  let image: AbortController | undefined;
  const limit = () => intentLimit(include.checked ? scope : undefined);
  function labelIntent() {
    label.textContent = `Describe your change (required, up to ${limit()} characters)`;
  }
  function resetReply() {
    reject.hidden = accept.hidden = true;
    accept.onclick = null;
    change.textContent = '';
    reply.removeAttribute('aria-invalid');
    reply.removeAttribute('aria-describedby');
  }
  function retire(message = '') {
    cancelCopy();
    if (resetOnRetire) {
      include.checked = resetOnRetire = false;
      labelIntent();
    }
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
  function invalidate() {
    intent.setCustomValidity('');
    intent.removeAttribute('aria-invalid');
    retire();
  }
  function clear() {
    include.checked = false;
    labelIntent();
    invalidate();
  }
  function disconnected() {
    // A copied prompt still needs its original ID for a manual reply.
    if (include.checked && reviewed) resetOnRetire = true;
    else if (include.checked) clear();
  }
  function sync() {
    const context = read();
    const next = context && paintScope(context);
    if (context?.selection !== selection || next !== scope) {
      selection = context?.selection;
      scope = next;
      clear();
    }
    option.hidden = effects.hidden = !scope;
    effects.textContent = scope ? 'What this changes: ' + scope : '';
    return scope;
  }
  labelIntent();
  intent.addEventListener('input', invalidate);
  include.addEventListener('change', () => { labelIntent(); invalidate(); });
  panel.addEventListener('toggle', () => { if (panel.isConnected && !panel.open) clear(); });

  function current(receiving = false) {
    try {
      if (!requestId || !ready(receiving)) return;
      const context = read();
      if (!context || context.selection !== selection) return;
      const brief = prepareBrief(context, intent.value, requestId, include.checked);
      if (brief?.scope === scope) return brief;
    } catch { /* A failed read must block both copy and staging. */ }
  }
  preview.addEventListener('click', () => {
    retire();
    if (!intent.value.trim() || intent.value.length > limit()) {
      const error = intent.value.trim() ? `Shorten your request to ${limit()} characters` +
        (include.checked ? ' or leave out the paint effects.' : '.') : 'Describe the change first.';
      intent.setCustomValidity(error);
      intent.setAttribute('aria-invalid', 'true');
      status.textContent = error;
      intent.reportValidity();
      return;
    }
    requestId = crypto.randomUUID();
    const brief = current();
    if (!brief) return retire(ready() ? 'Choose a source file from a successful build, then preview again.' :
      'Finish building your edit, then preview the prompt again.');
    const text = output.value = reviewed = brief.text;
    const {paint, shape, intent: request} = brief;
    const target = shape?.target ?? paint;
    if (target) {
      const currentTarget = (receiving = false) => !!confirmed(text, receiving);
      const view = paint && scene?.();
      if (view) image = sceneImage(copy, view, currentTarget);
      if (agent) {
        // Bind the response to the private path and root only in this tab.
        const {selection, before} = target;
        const controls = agent.preview({requestId, intent: request, selection, before, alternative: shape?.alternative},
          currentTarget, after => {
            const raw = JSON.stringify({...target, after});
            if (!(shape ? proposedHeight(raw, shape) : proposedColour(raw, target))) throw Error('Invalid proposal');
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
    if (agent && target) agent.focus(); else output.focus();
  });

  // Recheck the entire prompt and its selected source before acting on it.
  function confirmed(text: string, receiving = false) {
    if (!text || reviewed !== text || !panel.isConnected || !panel.open) return;
    const brief = current(receiving);
    if (output.value === text && brief?.text === text) return brief;
    retire('The selection or request changed. Preview the prompt again.');
  }
  const cancelCopy = copyField(copy, output, status, text => !!confirmed(text), 'Prompt copied.');

  reject.onclick = () => {
    retire('Proposal rejected. Adjust your request and preview it again.');
    intent.focus();
  };
  reply.addEventListener('input', () => { agent?.reset(); resetReply(); });
  check.addEventListener('click', () => {
    resetReply();
    const text = reviewed;
    const brief = confirmed(text);
    if (!brief) return;
    const {paint, shape} = brief;
    const target = shape?.target ?? paint, scope = shape?.scope ?? brief.scope;
    if (!target || !scope) return;
    const raw = reply.value;
    const after = shape ? proposedHeight(raw, shape) : proposedColour(raw, target);
    if (!after) {
      change.textContent = shape ? 'Invalid or stale reply. Use only the JSON from this prompt with the offered height.' :
        'Invalid or stale reply. Paste only the JSON from this prompt with a new #rrggbb colour.';
      reply.setAttribute('aria-invalid', 'true');
      reply.setAttribute('aria-describedby', change.id);
      reply.focus();
      return;
    }
    const effect = document.createElement('span');
    effect.id = 'proposalScope';
    effect.translate = true;
    effect.textContent = scope;
    change.append(`${target.path}\n${target.selection}: ${target.before} → ${after}\n`, effect,
      '\nStaging changes the editor only. Nothing is built or saved.');
    reject.hidden = accept.hidden = false;
    accept.onclick = () => {
      if (!confirmed(text)) return;
      if (reply.value !== raw) return retire('The reply changed. Preview the prompt again.');
      if (shape) {
        if (!stageHeight(target.path, target.selection, target.before, after))
          return retire('Could not stage this height. Check the selection and try again.');
      } else {
        try { propose(after); } catch { return retire('Could not stage this colour. Check the selection and try again.'); }
      }
      retire((shape ? 'Height' : 'Colour') + ' staged. Choose ' + brief.apply + ' to check it.');
    };
  });
  return {panel, clear, sync, disconnected};
}
