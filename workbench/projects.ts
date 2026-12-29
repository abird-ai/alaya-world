import {agentBrief} from './brief.ts';
import {directorySupported, pickDirectory, type LocalProject} from './directory.ts';
import {openGitHub} from './github.ts';
import {reviewChanges} from './review.ts';
import {soloViewer} from './viewer.ts';
import type {Snapshot} from './sources.ts';

interface Project {snapshot: Snapshot; repository?: string; revision?: string}

export function projects(viewer: string, walks: {link: string; city: string}[], actions: {
  open: (snapshot: Snapshot, connect: () => void) => void;
  edit: (city: string, slot?: string) => boolean;
  dirty: () => boolean;
  busy: () => boolean;
}) {
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>('#' + id)!;
  const folder = el<HTMLButtonElement>('openDirectory'), remote = el<HTMLDetailsElement>('remote');
  const github = el<HTMLInputElement>('github'), fetchButton = el<HTMLButtonElement>('openGithub');
  const cancel = el<HTMLButtonElement>('cancelGithub'), name = el('projectName'), status = el('status');
  const play = el<HTMLButtonElement>('playDraft'), saves = el('saveSource'), review = el('reviewChanges');
  const panel = el('projects');
  const main = document.querySelector('main')!;
  const preview = soloViewer(viewer, (city, slot) => {
    if (actions.edit(city, slot)) return;
    if (city === 'zurich') {
      name.textContent = 'Use a local Swiss project to edit this private edition.';
      if (!folder.hidden) folder.focus(); else el('folder').focus();
      return;
    }
    remote.open = true;
    github.value = city === 'singapore' ? 'abird-ai/alaya-world-sg' : 'abird-ai/alaya-world-us';
    github.focus();
  });
  const palette = el<HTMLSelectElement>('palette'), slot = el<HTMLSelectElement>('slot');
  const colour = el<HTMLInputElement>('colour'), title = el('paintTitle'), help = el('paintHelp');
  const source = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Edit JSON';
  el('sourceText').before(source);
  source.append(summary, el('sourceText'));
  const replace = el('replace');
  replace.querySelector('summary')!.textContent = 'Edit project';
  replace.querySelector('summary')!.after(el('editor'), el('history'));
  // Keep the selected object ahead of the advanced file controls.
  const advanced = document.createElement('details');
  const more = document.createElement('summary');
  more.textContent = 'Other files and replacement options';
  const input = el('patch'), replacementLabel = input.nextElementSibling!;
  advanced.append(more, el('combineLabel'), el('part').previousElementSibling!, el('part'), el('edit'),
    input, replacementLabel, el('undoFile'), el('temporary'));
  replace.append(advanced);
  el('choices').parentElement!.prepend(el('choices'), status, saves, play, el('result'));
  const sync = () => {
    const paint = !el('paints').hidden;
    const lake = !el('lakeControls').hidden;
    if (!paint && !lake) source.open = true;
    title.hidden = help.hidden = !paint;
    const bay = palette.value === 'promontoryWalk', plaza = palette.value === 'gatePlaza';
    title.textContent = bay ? slot.value === 'tile' ? 'Promontory paving' : ['teak', 'cedar', 'back'].includes(slot.value) ?
      'Promontory benches' : 'Promontory walk' : plaza ? 'Golden Gate toll plaza' : 'Shared paint';
    help.textContent = (bay && slot.value === 'teak' ? 'Two alternating seat slats on every Promontory bench.' :
      bay ? 'All matching finishes on the waterfront.' : plaza && slot.value === 'red' ?
      'Also changes booths, columns, guardrails, landing posts and Round House trim. Not the suspension cables.' :
      'Changes every use of this paint.') + (bay || plaza ? ' Choose a colour and apply it to see the change.' : ' Open a new preview for this colour.');
    el('apply').textContent = paint || lake ? 'Apply colour' : 'Build edit';
  };
  palette.addEventListener('change', sync);
  slot.addEventListener('change', sync);
  el('source').addEventListener('input', sync);
  new MutationObserver(() => {
    if (el('editor').hidden) { source.open = false; advanced.open = true; }
    else { advanced.open = false; sync(); }
  }).observe(el('editor'), {attributes: true, attributeFilter: ['hidden']});
  advanced.open = true;
  document.body.classList.add('workspace');
  document.querySelector('h1')!.textContent = 'Walk in. Make a change.';
  document.querySelector('.heading p:not(.kicker)')!.textContent = 'Explore in Solo, or open the source to try an edit before you share it.';
  el('title').textContent = 'Other ways to open';
  el('playHelp').textContent = 'No files needed. Choose Edit on the walk to open the matching project.';
  for (const {link, city} of walks) {
    const old = document.querySelector(link)!, button = document.createElement('button');
    button.id = old.id;
    button.type = 'button';
    button.className = 'action';
    button.append(...old.childNodes);
    button.firstChild!.textContent = button.firstChild!.textContent!.replace(' ↗', '');
    button.onclick = () => preview.open(city);
    old.replaceWith(button);
  }
  panel.hidden = false;
  folder.hidden = !directorySupported();
  if (folder.hidden) el('access').textContent = 'Direct folder access isn’t available here. Use the local file controls below or open a public repository.';
  else el('folder').nextElementSibling!.textContent = 'Read-only folder';
  el('temporary').textContent = 'Edits are in memory. Only Save to folder writes a file. Undo changes the draft, not the disk.';

  let local: LocalProject | undefined, project: Project | undefined, pending: AbortController | undefined;
  const label = () => project?.repository ? project.repository + ' @ ' + project.revision : project ? 'Local folder · ' + project.snapshot.region.name : '';
  function stop() {
    pending?.abort();
    pending = undefined;
    folder.disabled = fetchButton.disabled = false;
    cancel.hidden = true;
    name.textContent = label();
  }
  function clear() {
    stop();
    project = local = undefined;
    github.value = name.textContent = '';
    preview.close();
  }
  async function open(disk: boolean) {
    if (pending || actions.busy()) return;
    const request = pending = new AbortController();
    cancel.hidden = disk;
    folder.disabled = fetchButton.disabled = true;
    name.textContent = disk ? 'Reading the folder…' : 'Opening public source from GitHub…';
    try {
      const next = disk ? await pickDirectory() : await openGitHub(github.value, request.signal);
      if (pending !== request) return;
      stop();
      actions.open(next.snapshot, () => {
        project = next;
        local = 'save' in next ? next : undefined;
        name.textContent = label();
        remote.open = false;
      });
    } catch (error) {
      if (pending !== request) return;
      stop();
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        name.textContent = (error instanceof Error ? error.message : 'Could not open this project.') + ' ' + label();
    }
  }
  folder.onclick = () => void open(true);
  fetchButton.onclick = () => void open(false);
  github.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) fetchButton.click(); };
  cancel.onclick = stop;

  function retire() {
    saves.replaceChildren();
    review.replaceChildren();
    el('editor').querySelector('#briefIntent')?.closest('details')?.remove();
    play.hidden = true;
    play.onclick = null;
    preview.comparison();
    preview.stop();
  }
  function show(context: {region: string; district: string; root: string}, patch: Blob,
    originals: Map<string, string>, edits: Map<string, File>, city?: Blob) {
    const {district, root} = context;
    if (city) {
      play.hidden = false;
      play.onclick = () => preview.open(district, root, city);
      el('next').textContent = 'Play this draft without saving a package. Other paints and drawings need a new visit.';
    }
    el('editor').append(agentBrief(() => {
      const path = el<HTMLSelectElement>('part').value;
      if (!originals.has(path)) return;
      const value = (id: string) => el<HTMLSelectElement>(id).value;
      const selection = !el('paints').hidden ? value('palette') + '.' + value('slot') :
        !el('drawings').hidden ? value('drawing') : undefined;
      if (actions.dirty() || actions.busy()) return;
      return {...context, path, selection, colour: el('paints').hidden ? undefined : colour.value};
    }, next => {
      colour.value = next;
      colour.dispatchEvent(new Event('input', {bubbles: true}));
      colour.focus();
    }));
    if (!patch.size) return;
    review.append(reviewChanges({...context, patch, paths: [...edits.keys()],
      repository: project?.repository, revision: project?.revision}));
    const disk = local;
    if (!disk) return;
    for (const [path, file] of edits) {
      const before = originals.get(path);
      if (before === undefined) continue;
      const button = document.createElement('button');
      button.className = 'secondary';
      button.type = 'button';
      button.textContent = 'Save to folder · ' + path;
      button.onclick = async () => {
        if (!button.isConnected || disk !== local || actions.busy()) return;
        stop(); // A late project read must not switch the editor during permission or write.
        if (actions.dirty()) { status.textContent = 'Build your latest changes before saving.'; return; }
        saving = true;
        main.inert = true;
        button.disabled = true;
        status.textContent = 'Checking the file on disk…';
        try {
          await disk.save(path, before, file, () => button.isConnected && disk === local);
          if (button.isConnected) status.textContent = 'Saved ' + path + '. Undo affects the draft only.';
        } catch (error) {
          if (button.isConnected) status.textContent = error instanceof Error ? error.message : 'Save failed. Use the download instead.';
        } finally {
          saving = false;
          main.inert = false;
          button.disabled = false;
          button.focus();
        }
      };
      saves.append(button);
    }
  }
  let saving = false;
  return {clear, stop, retire, show, preview, sync, get saving() { return saving; }};
}
