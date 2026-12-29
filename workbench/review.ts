import {copyField} from './copy.ts';
import {directorySupported, pickOriginal} from './directory.ts';
import {repository as readFolder} from './sources.ts';
import {formatNote, type LayoutNote} from './note.ts';
import {githubHead, reviewLink, verifyBranch, type Branch, type Pull} from './github.ts';
import {reproduce, type BuiltProject} from './replay.ts';
import {editLimit, type ReviewInputs} from './review-source.ts';

let nextReview = 0;

function disclosure(title: string) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = title;
  details.append(summary);
  return details;
}

export function prepareReview(help: HTMLElement, review: HTMLElement) {
  const instructions = disclosure('Apply the patch in a clean checkout');
  instructions.append(help.querySelector('p')!, help.querySelector('code')!);
  help.append(review, instructions);
}

function field(panel: HTMLElement, hint: HTMLElement, name: string, control: HTMLInputElement | HTMLTextAreaElement) {
  const label = document.createElement('label');
  label.htmlFor = control.id;
  label.textContent = name;
  control.setAttribute('aria-describedby', hint.id);
  control.autocomplete = 'off';
  control.spellcheck = control.translate = false;
  const wrapper = document.createElement('div');
  wrapper.className = 'pickers';
  wrapper.append(control);
  panel.append(label, wrapper);
}

// Only public revision metadata and build expectations. Never derive the
// handoff from the editable PR description, patch text or displayed walk.
export function reviewerHandoff(layout: LayoutNote, current: () => boolean) {
  const {original} = layout;
  const prefix = original ? 'incoming' : 'branch';
  const panel = disclosure('Share with a reviewer');
  panel.id = prefix + 'Handoff';
  const hint = document.createElement('p');
  hint.id = prefix + 'Hint';
  hint.textContent = 'Check the note before copying. It includes no source text or private notes. Nothing is posted.';
  panel.append(hint);
  const note = document.createElement('textarea');
  note.id = prefix + 'Note';
  note.rows = 10;
  note.readOnly = true;
  const text = note.value = formatNote(layout);
  field(panel, hint, 'Reviewer note', note);
  const copy = document.createElement('button'), status = document.createElement('p');
  copy.id = original ? 'copyIncomingNote' : 'copyBranchNote';
  copy.type = 'button';
  copy.className = 'secondary';
  copy.textContent = 'Copy for reviewer';
  status.setAttribute('role', 'status');
  panel.append(copy, status);
  copyField(copy, note, status, value => panel.isConnected && panel.open && current() &&
    value === text && note.value === text, 'Reviewer note copied.');
  return panel;
}

interface Review extends BuiltProject, ReviewInputs {
  patch: Blob;
  highlights: string[];
  heightPath?: string;
  paintPath?: string;
  repository?: string; revision?: string; tree?: string; source?: Pull | Branch; signal: AbortSignal;
}

// One input per attempt. A late picker result cannot satisfy a new review
// or reach the project-opening handler.
async function chooseOriginal(parent: HTMLElement, signal: AbortSignal) {
  const picker = document.createElement('input');
  picker.id = 'originalFolder';
  picker.type = 'file';
  picker.webkitdirectory = picker.multiple = picker.hidden = true;
  parent.append(picker);
  try {
    await new Promise<void>((resolve, reject) => {
      picker.onchange = () => resolve();
      picker.oncancel = () => reject(new DOMException('Folder selection cancelled.', 'AbortError'));
      signal.addEventListener('abort', () => reject(signal.reason), {once: true});
      picker.click();
    });
    signal.throwIfAborted();
    // Index synchronously; release the FileList before the manifest read settles.
    return readFolder(picker.files!);
  } finally {
    picker.onchange = picker.oncancel = null;
    picker.value = '';
    picker.remove();
  }
}

function rebuildCheck(input: Review, id: string) {
  const {repository, revision, tree, root, paths, signal} = input;
  const remote = repository?.startsWith('https://github.com/') && revision && tree ? {repository, revision, tree} : undefined;
  if (!remote && (repository || revision || tree)) return [];
  const direct = !remote && directorySupported();
  if (!remote && !direct && !('webkitdirectory' in document.createElement('input'))) return [];

  const help = document.createElement('p');
  help.id = id + '-rebuild';
  if (paths.length > editLimit) {
    help.textContent = 'More than 32 changed files. Check the patch in a clean regional checkout instead.';
    return [help];
  }
  help.textContent = (remote ? 'Read the pinned revision from GitHub again. ' :
    'Choose a clean copy of the original folder containing region.json, before your edits. ' +
    (direct ? 'Only the files used by this build are read. ' : 'Your browser may say “upload”. Files stay on this device. ') +
    'No files are written and your project stays open. ') +
    'Check the last successful build, not pending edits. Up to 32 changed files. No edits are sent.';
  const buttons = document.createElement('div');
  buttons.className = 'pickers';
  const rebuild = document.createElement('button'), cancel = document.createElement('button');
  rebuild.id = 'rebuildReview';
  rebuild.textContent = remote ? 'Rebuild from clean sources' : 'Rebuild from original folder';
  rebuild.setAttribute('aria-describedby', help.id);
  cancel.id = 'cancelRebuild';
  cancel.textContent = 'Cancel rebuild';
  cancel.hidden = true;
  rebuild.type = cancel.type = 'button';
  rebuild.className = cancel.className = 'secondary';
  buttons.append(rebuild, cancel);
  const status = document.createElement('p');
  status.id = 'rebuildStatus';
  status.setAttribute('role', 'status');
  status.setAttribute('data-value', '');

  let active: AbortController | undefined;
  function finish(message: string) {
    active = undefined;
    rebuild.removeAttribute('aria-disabled');
    if (!signal.aborted && document.activeElement === cancel) rebuild.focus();
    cancel.hidden = true;
    status.textContent = message;
  }
  function stop() {
    if (!active) return;
    active.abort();
    finish(signal.aborted ? '' : 'Rebuild cancelled.');
  }
  signal.addEventListener('abort', stop, {once: true});
  cancel.addEventListener('click', stop, {signal});
  rebuild.addEventListener('click', async event => {
    if (active || !rebuild.isConnected || (!remote && !event.isTrusted)) return;
    const request = active = new AbortController();
    rebuild.setAttribute('aria-disabled', 'true');
    cancel.hidden = false;
    status.textContent = remote ? 'Rebuilding locally from the pinned GitHub revision…' : 'Choose the original regional folder…';
    let message: string;
    try {
      if (remote) await reproduce({...input, ...remote}, request.signal);
      else {
        const original = await (direct ? pickOriginal(input.inputs.keys(), request.signal) : chooseOriginal(buttons, request.signal));
        request.signal.throwIfAborted();
        status.textContent = 'Checking the selected files and rebuilding locally…';
        await reproduce({...input, original}, request.signal);
      }
      message = (remote ? 'Reproduced the last successful build.' : 'Reproduced from selected files.') +
        ' Patch and package match byte for byte.\n' + (remote ? `Pinned revision: ${revision}` : 'Git revision unknown.') +
        `\nCompiled root: ${root}\nChanged paths: ${paths.join(', ')}\n` +
        'Not a freshness check. Nothing was submitted or approved.';
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Could not reproduce the build.';
      message = error instanceof DOMException && error.name === 'AbortError' ? 'Rebuild cancelled.' :
        reason + ' Choose ' + rebuild.textContent + ' to retry.';
    }
    if (active === request && rebuild.isConnected) finish(message);
  }, {signal});
  return [help, buttons, status];
}

function updateCheck({repository, revision, upstream, branch, signal}: Review, id: string, invalidate?: () => void) {
  if (!repository || !revision) return [];
  const targets: {label: string; repository: string; branch?: string}[] = [
    {label: `Current destination (${branch})`, repository: upstream, branch},
  ];
  if (repository.toLowerCase() !== upstream.toLowerCase())
    targets.unshift({label: 'Current source (default branch)', repository});

  const help = document.createElement('p');
  help.id = id + '-check';
  help.textContent = 'Compare your starting revision with current public commit IDs on GitHub. No files are sent.';
  const check = document.createElement('button');
  check.type = 'button';
  check.className = 'secondary';
  check.textContent = 'Check for updates';
  check.setAttribute('aria-describedby', help.id);
  const current = document.createElement('p');
  current.setAttribute('role', 'status');
  current.setAttribute('data-value', '');
  current.textContent = targets.map(({label}) => `${label}: unknown (not checked)`).join('\n');
  check.addEventListener('click', async () => {
    if (check.hasAttribute('aria-disabled') || !check.isConnected) return;
    invalidate?.();
    check.setAttribute('aria-disabled', 'true'); // Keep keyboard focus for retry.
    current.textContent = 'Checking current revisions on GitHub…';
    const results = await Promise.allSettled(targets.map(target => githubHead(target.repository, target.branch, signal)));
    if (signal.aborted || !check.isConnected) return;
    const lines = results.map((result, i) => {
      const state = result.status === 'rejected' ? 'unknown' :
        `${result.value === revision ? 'match' : 'different'} · ${result.value}`;
      return `${targets[i].label}: ${state}`;
    });
    if (results.some(result => result.status === 'rejected'))
      lines.push('Could not read a revision. Choose Check for updates to retry.');
    if (results.some(result => result.status === 'fulfilled' && result.value !== revision))
      lines.push('Compare the changes before sharing your patch.');
    current.textContent = lines.join('\n');
    check.removeAttribute('aria-disabled');
  }, {signal});
  return [help, check, current];
}

function branchCheck(input: Review, id: string) {
  const {repository, revision, upstream, branch, patch, changes, signal} = input;
  const site = 'https://github.com/';
  if (!repository?.startsWith(site) || !upstream.startsWith(site) || branch !== 'main' ||
      !revision || !/^[a-f0-9]{40}$/.test(revision) || !patch.size || !changes.size) return;

  const panel = disclosure('Verify a pushed branch');
  const help = document.createElement('p');
  help.id = id + '-branch';
  const destination = upstream.slice(site.length);
  help.textContent = `Use a branch already pushed to ${destination} or a direct public fork with the same repository name. ` +
    'It must be one commit ahead of the pinned main revision and match this patch exactly.';
  panel.append(help);
  const repo = document.createElement('input'), topic = document.createElement('input');
  repo.id = 'branchRepo';
  repo.value = repository.slice(site.length);
  repo.pattern = String.raw`[A-Za-z0-9\-]+/[A-Za-z0-9_.\-]+`;
  topic.id = 'branchName';
  for (const input of [repo, topic]) {
    input.required = true;
    input.autocapitalize = 'none';
    input.setAttribute('autocorrect', 'off');
  }
  field(panel, help, 'Public repository (owner/repo)', repo);
  field(panel, help, 'Topic branch', topic);
  const scope = document.createElement('p');
  scope.id = id + '-scope';
  const buttons = document.createElement('div');
  buttons.className = 'pickers';
  const verify = document.createElement('button'), cancel = document.createElement('button');
  verify.id = 'verifyBranch';
  verify.setAttribute('aria-describedby', scope.id);
  cancel.id = 'cancelBranch';
  cancel.textContent = 'Cancel verification';
  verify.type = cancel.type = 'button';
  verify.className = cancel.className = 'secondary';
  buttons.append(verify, cancel);
  const status = document.createElement('p');
  status.id = 'branchStatus';
  status.setAttribute('role', 'status');
  status.setAttribute('data-value', '');
  const link = document.createElement('a');
  link.id = 'openComparison';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Open comparison on GitHub ↗';
  panel.append(scope, buttons, status, link);

  let active: AbortController | undefined, timer: number | undefined;
  let handoff: HTMLDetailsElement | undefined, address: string | undefined;
  function idle() {
    verify.textContent = 'Verify branch';
    if (!signal.aborted && (document.activeElement === cancel || document.activeElement === link ||
        handoff?.contains(document.activeElement))) verify.focus();
    cancel.hidden = true;
  }
  function invalidate(message = '') {
    active?.abort();
    active = undefined;
    window.clearTimeout(timer);
    idle();
    handoff?.remove();
    handoff = address = undefined;
    link.hidden = true;
    link.removeAttribute('href');
    status.textContent = message;
  }
  function selection() {
    invalidate();
    scope.textContent = `${repo.value || 'owner/repo'}:${topic.value || 'branch'} → ${destination}:main. ` +
      'Verification reads public metadata and changed files from GitHub. No uploads, writes or authentication.';
  }
  selection();
  for (const input of [repo, topic]) {
    input.addEventListener('input', selection, {signal});
    input.addEventListener('change', selection, {signal});
  }
  signal.addEventListener('abort', () => invalidate(), {once: true});
  cancel.addEventListener('click', () => invalidate('Verification cancelled.'), {signal});
  verify.addEventListener('click', async () => {
    if (!panel.isConnected) return;
    selection();
    if (!repo.reportValidity() || !topic.reportValidity()) {
      status.textContent = 'Enter a public owner/repo and a topic branch.';
      return;
    }
    const ownerRepo = repo.value, branch = topic.value;
    const url = address = reviewLink({repository: site + ownerRepo, branch});
    const request = active = new AbortController();
    function current() {
      if (active !== request || !panel.isConnected) return false;
      if (repo.value === ownerRepo && topic.value === branch) return true;
      selection(); // Values can change without an input event.
      return false;
    }
    verify.textContent = 'Restart verification';
    cancel.hidden = false;
    status.textContent = 'Checking the pushed branch on GitHub…';
    try {
      const {head, compare} = await verifyBranch({
        upstream, revision, repository: site + ownerRepo, branch, changes,
      }, request.signal);
      if (!current()) return;
      if (!compare.startsWith(upstream + '/compare/') || new URL(compare).search !== '?expand=1' || compare.includes('#'))
        throw Error('Unexpected GitHub comparison link.');
      idle();
      status.textContent = 'Verified: the commit matches this patch.\n' +
        `Base: ${destination}:main @ ${revision}\nHead: ${ownerRepo}:${branch} @ ${head}\n` +
        'Branches can move. Check both commits and the diff on GitHub. Paste your title and description there. ' +
        'Nothing is submitted or approved. This link expires in 60 seconds.';
      const expires = Date.now() + 60000;
      const expire = () => {
        if (active === request) invalidate('Comparison expired. Verify the branch again.');
      };
      timer = window.setTimeout(expire, 60000);
      // Background tabs can delay the expiry timer.
      const fresh = () => {
        if (current() && Date.now() < expires) return true;
        expire();
        return false;
      };
      const guard = (event: Event) => { if (!fresh()) event.preventDefault(); };
      for (const type of ['click', 'auxclick', 'contextmenu']) link.addEventListener(type, guard, {signal: request.signal});
      link.href = compare;
      link.hidden = false;
      // Only the successful compiler can identify both sides of a paired edit.
      const {paintPath, heightPath} = input;
      const path = paintPath ?? heightPath ?? `districts/${input.district}/${input.kind}.json`;
      const drawing = paintPath ? heightPath : undefined;
      if (url && changes.has(path) && (drawing ? changes.size === 2 && changes.has(drawing) : changes.size === 1)) {
        handoff = reviewerHandoff({url, path, drawing, upstream, base: revision, head, root: input.root}, fresh);
        panel.append(handoff);
      }
    } catch (error) {
      if (!current()) return;
      const reason = error instanceof Error ? error.message : 'Could not verify the branch.';
      invalidate(reason + ' Choose Verify branch to retry.');
    }
  }, {signal});
  function invalidateLink(url: string) {
    if (url === address) invalidate('Could not recheck this branch. Verify it again before sharing.');
  }
  return {panel, invalidate, invalidateLink};
}

export function reviewChanges(input: Review) {
  const {region, district, paths, patch, repository, revision, root, upstream, branch, source, signal} = input;
  const id = 'review-' + ++nextReview;
  const panel = document.createElement('div');
  const summary = document.createElement('section');
  summary.id = 'editSummary';
  const heading = document.createElement('h3');
  heading.textContent = 'Last successful build';
  summary.append(heading);
  const {highlights} = input;
  const partial = highlights.length < paths.length;
  for (const line of highlights) {
    const item = document.createElement('p');
    item.textContent = line;
    summary.append(item);
  }
  if (partial) {
    const more = document.createElement('p');
    more.textContent = highlights.length ? 'Partial summary. Review the other changes in the patch.' :
      'Review the exact changes in the patch. This edit has no automatic summary.';
    summary.append(more);
  }
  const warning = document.createElement('p');
  warning.textContent = 'Check the patch for private material, including nearby source lines. Nothing has been submitted.';
  if (!repository) warning.prepend('The patch starts from the files you opened, even after Save to folder. ');
  const view = disclosure(source ? 'View follow-up patch' : 'View exact source patch');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const pre = document.createElement('pre');
  pre.tabIndex = 0;
  pre.setAttribute('role', 'region');
  pre.setAttribute('aria-label', 'Source patch');
  pre.translate = false;
  const code = document.createElement('code');
  pre.append(code);
  view.append(status, pre);
  view.addEventListener('toggle', async () => {
    code.textContent = status.textContent = '';
    if (!view.open) return;
    try {
      const text = await patch.text();
      if (!signal.aborted && view.isConnected && view.open) code.textContent = text;
    } catch {
      if (!signal.aborted && view.isConnected && view.open)
        status.textContent = 'Could not display the patch. Inspect the saved file before sharing it.';
    }
  }, {signal});

  const base = repository && revision ? `${repository} @ ${revision}` : 'local folder (base revision unknown)';
  const provenance = !source ? `Started from: ${base}\nProposed destination: ${upstream} @ ${branch}` :
    'number' in source ? `Follow-up to: ${source.url}\nBase at opening: main @ ${source.base}\nApply only to the pinned PR head: ${base}` :
    `Follow-up to branch: ${source.branch}\nApply only to the pinned branch head: ${base}`;
  const origin = document.createElement('p');
  origin.setAttribute('data-value', '');
  origin.textContent = provenance;

  const prepare = disclosure(source ? 'Prepare follow-up notes' : 'Prepare a pull request description');
  const hint = document.createElement('p');
  hint.id = id + '-hint';
  hint.textContent = 'Edit and copy this text before another build, Undo or clearing the draft. Nothing is posted here.';
  prepare.append(hint);
  const title = document.createElement('input');
  title.type = 'text';
  title.id = id + '-title';
  title.name = 'title';
  title.value = source && 'number' in source ? `Follow up on PR #${source.number}: ${district}` : `Update ${district} in ${region}`;
  const draft = document.createElement('textarea');
  draft.id = id;
  draft.name = 'description';
  draft.rows = 12;
  const lines = [...highlights];
  if (partial) lines.push(highlights.length ? '[describe the other changes]' : '[describe what changed]');
  draft.value = `Place: ${region} / ${district}
Changes:
- ${lines.join('\n- ')}
Motivation: [why this change matters]

${provenance}
Compiled draft root: ${root}
Source files:
- ${paths.join('\n- ')}

- [ ] Credit: [authors and original sources]
- [ ] Licence: [terms and permission to redistribute]
- [ ] Testing: [what you checked, results and what remains unverified]`;
  const submit = document.querySelector<HTMLDetailsElement>('#submit')!;
  for (const [name, control] of [['Title', title], ['Description', draft]] as const) {
    const label = name.toLowerCase();
    field(prepare, hint, (source ? 'Follow-up ' : 'Pull request ') + label, control);
    const copy = document.createElement('button'), feedback = document.createElement('p');
    copy.type = 'button';
    copy.className = 'secondary';
    copy.id = 'copy' + name;
    copy.textContent = 'Copy ' + label;
    feedback.setAttribute('role', 'status');
    prepare.append(copy, feedback);
    const reset = copyField(copy, control, feedback, text => !signal.aborted && prepare.isConnected &&
      submit.open && prepare.open && control.value === text, name + ' copied.');
    function retire() { reset(); feedback.textContent = ''; }
    control.addEventListener('input', retire);
    prepare.addEventListener('copy', retire);
    copy.addEventListener('blur', reset);
    for (const panel of [prepare, submit]) panel.addEventListener('toggle', () => {
      if (!panel.open) retire();
    }, {signal});
  }
  panel.append(summary, warning, view, origin, ...rebuildCheck(input, id));
  const pushed = source ? undefined : branchCheck(input, id);
  if (!source) panel.append(...updateCheck(input, id, pushed?.invalidate));
  panel.append(prepare);
  if (pushed) panel.append(pushed.panel);
  return {panel, invalidateLink: pushed?.invalidateLink};
}
