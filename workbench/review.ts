let nextReview = 0;

function disclosure(title: string) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = title;
  details.append(summary);
  return details;
}

export function reviewChanges(input: {
  region: string; district: string; root: string; paths: string[]; patch: Blob;
  repository?: string; revision?: string;
}): HTMLElement {
  const {region, district, paths, patch, repository, revision, root} = input;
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
      if (view.open) code.textContent = text;
    } catch {
      status.textContent = 'Could not display the patch. Inspect the saved file before sharing it.';
    }
  });

  const prepare = disclosure('Prepare a pull request description');
  const hint = document.createElement('p');
  hint.id = id + '-hint';
  hint.textContent = 'Edit and copy this text yourself before rebuilding or clearing the draft. Nothing is posted here.';
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = 'Pull request description';
  const draft = document.createElement('textarea');
  draft.id = id;
  draft.setAttribute('aria-describedby', hint.id);
  draft.rows = 12;
  draft.autocomplete = 'off';
  draft.spellcheck = draft.translate = false;
  const base = repository && revision ? `${repository} @ ${revision}` : '[confirm the original repository and revision]';
  draft.value = `Place: ${region} / ${district}
What changed and why: [describe the change]

Source base revision: ${base}
Compiled draft root: ${root}
Source files:
- ${paths.join('\n- ')}

- [ ] Credit the authors and list the original sources.
- [ ] State the licence and permission to redistribute.
- [ ] Describe tests, results and what remains unverified.`;
  const field = document.createElement('div');
  field.className = 'pickers';
  field.append(draft);
  prepare.append(hint, label, field);
  panel.append(warning, view, prepare);
  return panel;
}
