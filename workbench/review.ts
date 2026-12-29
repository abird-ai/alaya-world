import {githubHead} from './github.ts';

let nextReview = 0;

function disclosure(title: string) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = title;
  details.append(summary);
  return details;
}

interface Review {
  region: string; district: string; root: string; paths: string[]; patch: Blob;
  repository?: string; revision?: string; upstream: string; branch: string; signal: AbortSignal;
}

function updateCheck({repository, revision, upstream, branch, signal}: Review, id: string) {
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

export function reviewChanges(input: Review): HTMLElement {
  const {region, district, paths, patch, repository, revision, root, upstream, branch, signal} = input;
  const id = 'review-' + ++nextReview;
  const panel = document.createElement('div');
  const warning = document.createElement('p');
  warning.textContent = 'The patch includes nearby source lines. Check for private material before sharing it.';
  const view = disclosure('View exact source patch');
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
  const provenance = `Started from: ${base}\nProposed destination: ${upstream} @ ${branch}`;
  const origin = document.createElement('p');
  origin.setAttribute('data-value', '');
  origin.textContent = provenance;

  const prepare = disclosure('Prepare a pull request description');
  const hint = document.createElement('p');
  hint.id = id + '-hint';
  hint.textContent = 'Edit and copy the title and description before rebuilding or clearing the draft. Nothing is posted here.';
  prepare.append(hint);
  function field(name: string, control: HTMLInputElement | HTMLTextAreaElement) {
    const label = document.createElement('label');
    label.htmlFor = control.id;
    label.textContent = name;
    control.setAttribute('aria-describedby', hint.id);
    control.autocomplete = 'off';
    control.spellcheck = control.translate = false;
    const wrapper = document.createElement('div');
    wrapper.className = 'pickers';
    wrapper.append(control);
    prepare.append(label, wrapper);
  }
  const title = document.createElement('input');
  title.type = 'text';
  title.id = id + '-title';
  title.name = 'title';
  title.value = `Update ${district} in ${region}`;
  const draft = document.createElement('textarea');
  draft.id = id;
  draft.name = 'description';
  draft.rows = 12;
  draft.value = `Place: ${region} / ${district}
Change: [describe what changed]
Motivation: [why this change matters]

${provenance}
Compiled draft root: ${root}
Source files:
- ${paths.join('\n- ')}

- [ ] Credit: [authors and original sources]
- [ ] Licence: [terms and permission to redistribute]
- [ ] Testing: [what you checked, results and what remains unverified]`;
  field('Pull request title', title);
  field('Pull request description', draft);
  panel.append(warning, view, origin, ...updateCheck(input, id), prepare);
  return panel;
}
