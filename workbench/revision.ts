import {type Branch, type Pull, checkBranch, checkPull} from './github.ts';
import {compareLayout, showLayout, type Comparison} from './incoming.ts';
import type {LayoutNote} from './note.ts';
import type {Snapshot} from './sources.ts';

export function revisionStatus(source: Pull | Branch, snapshot: Snapshot, tree: string, signal: AbortSignal,
  refreshBase: () => void, stopLaunch: (opener: HTMLElement) => void, note?: LayoutNote, initial?: Comparison) {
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

  panel.append(title, refs, help);
  function controls(buttonId: string, cancelId: string, statusId: string, label: string, hint: HTMLElement) {
    const buttons = document.createElement('div');
    buttons.className = 'pickers';
    const button = document.createElement('button'), cancel = document.createElement('button');
    button.type = cancel.type = 'button';
    button.className = cancel.className = 'secondary';
    button.id = buttonId;
    button.textContent = label;
    button.setAttribute('aria-describedby', hint.id);
    cancel.id = cancelId;
    cancel.textContent = 'Cancel check';
    cancel.hidden = true;
    buttons.append(button, cancel);
    const status = document.createElement('p');
    status.id = statusId;
    status.setAttribute('role', 'status');
    panel.append(buttons, status);
    return {button, cancel, status};
  }
  const check = pr ? controls('checkPull', 'cancelPull', 'pullStatus', 'Check PR status', help) :
    controls('checkSourceBranch', 'cancelSourceBranch', 'sourceBranchStatus', 'Check source branch', help);
  const hint = document.createElement('p');
  hint.id = 'incomingHelp';
  hint.textContent = 'Compare one city or court layout, or a lamp or canopy height with an optional paint change. ' +
    'Use one commit based on upstream main. Reads GitHub and builds both versions here, without your edits.';
  panel.append(hint);
  const compare = controls('findLayout', 'cancelLayout', 'incomingStatus', 'Compare proposed layout', hint);
  const result = document.createElement('div');
  result.id = 'incomingResult';
  result.hidden = true;
  panel.append(result);
  compare.status.tabIndex = -1;
  let comparison: ReturnType<typeof showLayout>;
  function display(layout: Comparison) {
    comparison = showLayout(result, layout);
    result.hidden = false;
    return note ?
      'The public change matched the shared note at comparison. This is not approval.' :
      'Compared both pinned versions. Your draft is unchanged.';
  }
  if (initial) compare.status.textContent = display(initial);
  function clearResult() {
    if (comparison) stopLaunch(comparison.button);
    if (!signal.aborted && result.contains(document.activeElement)) check.button.focus();
    for (const link of result.querySelectorAll<HTMLAnchorElement>('a[download]')) URL.revokeObjectURL(link.href);
    if (comparison) {
      comparison.button.onclick = null;
      for (const visit of comparison.visits) visit.onclick = null;
    }
    comparison = undefined;
    result.replaceChildren();
    result.hidden = true;
    compare.status.textContent = '';
  }
  signal.addEventListener('abort', clearResult, {once: true});

  async function inspect(request: AbortSignal) {
    const state = pr ? await checkPull(source, request) : await checkBranch(source, request);
    request.throwIfAborted();
    if (state !== 'unchanged') clearResult();
    const reopen = ' Save your edits, then reopen the PR link here. This does not rebase your draft.';
    return {
      unchanged: pr ? 'Head and base unchanged.' : 'Source branch unchanged.',
      amended: pr ? 'Head changed.' + reopen : 'Source branch changed. Save your edits, then reopen the branch to use the new commit.',
      'base-moved': 'Base changed.' + reopen,
      'both-moved': 'Head changed. Base changed.' + reopen,
      closed: 'PR closed. Check GitHub for details.',
      retargeted: 'PR retargeted. Check the source and target on GitHub before sharing your edits.',
    }[state];
  }

  // Only one GitHub check per project. Local edits don't replace the opened revision.
  let active: AbortController | undefined;
  const actions = [check, compare];
  for (const action of actions) {
    const {button, cancel, status} = action;
    function finish(message: string) {
      active = undefined;
      for (const item of actions) item.button.removeAttribute('aria-disabled');
      if (document.activeElement === cancel) button.focus();
      cancel.hidden = true;
      status.textContent = message;
      refreshBase();
    }
    cancel.addEventListener('click', () => {
      if (!active || cancel.hidden) return;
      active.abort();
      finish('Check cancelled.');
    }, {signal});
    button.addEventListener('click', async () => {
      if (active || !panel.isConnected) return;
      // Rechecking supersedes Play proposal, not a separately started walk.
      if (action === check && comparison) stopLaunch(comparison.button);
      active = new AbortController();
      const request = AbortSignal.any([signal, active.signal]);
      for (const item of actions) item.button.setAttribute('aria-disabled', 'true');
      cancel.hidden = false;
      refreshBase();
      try {
        if (action === check) {
          status.textContent = pr ? 'Checking the PR on GitHub…' : 'Checking the source branch on GitHub…';
          const message = await inspect(request);
          if (!request.aborted) finish(message);
        } else {
          clearResult();
          check.status.textContent = '';
          status.textContent = 'Finding the changed layout and building both versions…';
          const layout = await compareLayout(source, snapshot, tree, request, note);
          request.throwIfAborted();
          finish(display(layout));
          if (document.activeElement === button) status.scrollIntoView({block: 'nearest'});
        }
      } catch (error) {
        if (request.aborted) return;
        clearResult();
        finish(action === check ? `${pr ? 'PR' : 'Source branch'} status unknown. Try again later.` :
          error instanceof Error ? error.message : 'Could not compare this layout. Try again.');
      }
    }, {signal});
  }
  // A failed reopen of this same link supersedes even a previously matched note.
  function invalidate() {
    active?.abort();
    active = undefined;
    for (const {button, cancel, status} of actions) {
      button.removeAttribute('aria-disabled');
      cancel.hidden = true;
      status.textContent = '';
    }
    clearResult();
  }
  return {panel, invalidate, get comparison() { return comparison; }, get busy() { return !!active; }};
}
