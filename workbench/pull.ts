import {type Pull, checkPull} from './github.ts';

export function pullStatus(pull: Pull, signal: AbortSignal): HTMLElement {
  const panel = document.createElement('section');
  panel.id = 'pullProject';
  const title = document.createElement('h3'), link = document.createElement('a');
  link.href = pull.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = `PR #${pull.number} on GitHub ↗`;
  title.append(link);

  const refs = document.createElement('p'), site = 'https://github.com/';
  refs.setAttribute('data-value', '');
  refs.translate = false;
  refs.textContent = `Head: ${pull.repository.slice(site.length)}:${pull.branch} @ ${pull.head}\n` +
    `Base: ${pull.upstream.slice(site.length)}:main @ ${pull.base}`;
  const help = document.createElement('p');
  help.id = 'pullHelp';
  help.textContent = 'You opened the proposed commit (PR head). That doesn’t mean it was merged or approved. Checks never change your draft.';

  const buttons = document.createElement('div');
  buttons.className = 'pickers';
  const check = document.createElement('button'), cancel = document.createElement('button');
  check.type = cancel.type = 'button';
  check.className = cancel.className = 'secondary';
  check.id = 'checkPull';
  check.textContent = 'Check PR status';
  check.setAttribute('aria-describedby', help.id);
  cancel.id = 'cancelPull';
  cancel.textContent = 'Cancel check';
  cancel.hidden = true;
  buttons.append(check, cancel);
  const status = document.createElement('p');
  status.id = 'pullStatus';
  status.setAttribute('role', 'status');
  panel.append(title, refs, help, buttons, status);

  let active: AbortController | undefined;
  function finish(message: string) {
    active = undefined;
    check.removeAttribute('aria-disabled');
    if (document.activeElement === cancel) check.focus();
    cancel.hidden = true;
    status.textContent = message;
  }
  cancel.addEventListener('click', () => {
    if (!active) return;
    active.abort();
    finish('Check cancelled.');
  }, {signal});
  check.addEventListener('click', async () => {
    if (active || !panel.isConnected) return;
    active = new AbortController();
    const request = AbortSignal.any([signal, active.signal]);
    check.setAttribute('aria-disabled', 'true');
    cancel.hidden = false;
    status.textContent = 'Checking the PR on GitHub…';
    let message: string;
    try {
      const result = await checkPull(pull, request);
      const reopen = ' Save your edits, then reopen the PR link here. This does not rebase your draft.';
      message = {
        unchanged: 'Head and base unchanged.',
        amended: 'Head changed.' + reopen,
        'base-moved': 'Base changed.' + reopen,
        'both-moved': 'Head changed. Base changed.' + reopen,
        closed: 'PR closed. Check GitHub for details.',
        retargeted: 'PR retargeted. Check the source and target on GitHub before sharing your edits.',
      }[result];
    } catch {
      message = 'PR status unknown. Try again later.';
    }
    if (!request.aborted && panel.isConnected) finish(message);
  }, {signal});
  return panel;
}
