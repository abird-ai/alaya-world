import {type Branch, type Pull, checkBranch, checkPull} from './github.ts';

export function revisionStatus(source: Pull | Branch, signal: AbortSignal): HTMLElement {
  const pr = 'number' in source;
  const panel = document.createElement('section');
  panel.id = pr ? 'pullProject' : 'branchProject';
  const title = document.createElement('h3'), link = document.createElement('a');
  link.href = pr ? source.url : `${source.repository}/commit/${source.revision}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = pr ? `PR #${source.number} on GitHub ↗` : 'Pinned commit on GitHub ↗';
  title.append(link);

  const refs = document.createElement('p'), site = 'https://github.com/';
  refs.setAttribute('data-value', '');
  refs.translate = false;
  const branch = `${source.repository.slice(site.length)}:${source.branch}`;
  refs.textContent = pr ? `Head: ${branch} @ ${source.head}\nBase: ${source.upstream.slice(site.length)}:main @ ${source.base}` :
    `Source branch: ${branch} @ ${source.revision}`;
  const help = document.createElement('p');
  help.id = pr ? 'pullHelp' : 'sourceBranchHelp';
  help.textContent = pr ?
    'You opened the proposed commit (PR head). That doesn’t mean it was merged or approved. Checks never change your draft.' :
    'Check whether the branch still points to this commit. Checking never changes your draft.';
  help.append(' The preview shows only the selected layout.');

  const buttons = document.createElement('div');
  buttons.className = 'pickers';
  const check = document.createElement('button'), cancel = document.createElement('button');
  check.type = cancel.type = 'button';
  check.className = cancel.className = 'secondary';
  check.id = pr ? 'checkPull' : 'checkSourceBranch';
  check.textContent = pr ? 'Check PR status' : 'Check source branch';
  check.setAttribute('aria-describedby', help.id);
  cancel.id = pr ? 'cancelPull' : 'cancelSourceBranch';
  cancel.textContent = 'Cancel check';
  cancel.hidden = true;
  buttons.append(check, cancel);
  const status = document.createElement('p');
  status.id = pr ? 'pullStatus' : 'sourceBranchStatus';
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
    status.textContent = pr ? 'Checking the PR on GitHub…' : 'Checking the source branch on GitHub…';
    let message: string;
    try {
      const result = pr ? await checkPull(source, request) : await checkBranch(source, request);
      const reopen = ' Save your edits, then reopen the PR link here. This does not rebase your draft.';
      message = {
        unchanged: pr ? 'Head and base unchanged.' : 'Source branch unchanged.',
        amended: pr ? 'Head changed.' + reopen : 'Source branch changed. Save your edits, then reopen the branch to use the new commit.',
        'base-moved': 'Base changed.' + reopen,
        'both-moved': 'Head changed. Base changed.' + reopen,
        closed: 'PR closed. Check GitHub for details.',
        retargeted: 'PR retargeted. Check the source and target on GitHub before sharing your edits.',
      }[result];
    } catch {
      message = `${pr ? 'PR' : 'Source branch'} status unknown. Try again later.`;
    }
    if (!request.aborted && panel.isConnected) finish(message);
  }, {signal});
  return panel;
}
