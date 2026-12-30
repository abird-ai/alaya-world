import type {BuildResult, Draft} from './compile.ts';
import {SaveConflict, sourceText, type LocalProject} from './directory.ts';
import {sourcePatch} from './patch.ts';
import {paintHighlights} from './proposal.ts';
import {appendHighlights, disclosure, patchRegion} from './review.ts';

// A conflict belongs to this folder and path, not to one build of the draft.
export function folderSaves(container: HTMLElement, status: HTMLElement, actions: {
  busy: () => boolean;
  stop: () => void;
  saved: () => void;
  unbuilt: () => File | undefined;
  reuse: (path: string, saved?: File) => void;
  reopen: (path: string) => void;
}) {
  const main = document.querySelector('main')!;
  const editor = document.querySelector<HTMLElement>('#editor')!;
  let project: LocalProject | undefined, saving = false;
  const conflicts = new Map<string, {error: SaveConflict; attempted: File}>();
  function download(label: string, name: string, file: Blob) {
    const link = document.createElement('a');
    link.className = 'action secondary';
    link.download = name;
    link.textContent = label;
    link.href = URL.createObjectURL(file);
    return link;
  }
  function backup() {
    const old = container.querySelector<HTMLAnchorElement>('#saveUnbuilt');
    if (old) { URL.revokeObjectURL(old.href); old.remove(); }
    if (!project || !conflicts.size || !container.querySelector('[data-conflict]')) return;
    const file = actions.unbuilt();
    if (!file) return;
    const link = download('Download unbuilt changes · ' + file.name, 'unbuilt-' + file.name, file);
    link.id = 'saveUnbuilt';
    container.prepend(link);
  }
  editor.addEventListener('input', event => {
    if (event.target instanceof HTMLElement && ['source', 'colour'].includes(event.target.id)) backup();
  });
  editor.addEventListener('change', event => {
    if (event.target instanceof HTMLSelectElement && ['shape', 'lakeTint'].includes(event.target.id)) backup();
  });
  new MutationObserver(backup).observe(editor, {attributes: true, attributeFilter: ['hidden']});
  function retire() {
    for (const link of container.querySelectorAll('a')) URL.revokeObjectURL(link.href);
    container.replaceChildren();
  }
  function connect(next?: LocalProject) {
    retire();
    conflicts.clear();
    project = next;
  }
  function show(originals: Map<string, string>, {sources, paths, used, draft}: BuildResult) {
    if (!project) return;
    // Unedited builds record their read set in inputs, edited builds in used.
    for (const path of (used.size ? used : originals).keys()) {
      const before = originals.get(path);
      if (before === undefined) continue;
      const edit = sources.get(path), conflict = conflicts.get(path);
      const saved = project.saves.get(path);
      if (conflict) offer(project, path, before, edit ?? conflict.attempted, !edit);
      else if (saved) offer(project, path, before, edit ?? new File([before], path.split('/').pop()!), false,
        {last: saved.text, build: draft});
      else if (edit && paths.includes(path)) offer(project, path, before, edit, false);
    }
  }
  function offer(disk: LocalProject, path: string, before: string, file: File, undone: boolean,
      saved?: {last: string; build: Draft}) {
    const row = document.createElement('div');
    container.append(row);
    const button = document.createElement('button');
    button.className = 'secondary';
    button.type = 'button';
    button.textContent = 'Save to folder · ' + path;
    const current = () => row.isConnected && disk === project;
    function matched() {
      const note = document.createElement('p');
      note.tabIndex = -1;
      note.textContent = 'Draft matches last verified save · ' + path;
      row.replaceChildren(note);
      return note;
    }
    function recover(error: SaveConflict) {
      row.replaceChildren(button);
      button.disabled = true;
      const panel = document.createElement('section');
      panel.dataset.conflict = path;
      const heading = document.createElement('h3');
      heading.tabIndex = -1;
      heading.textContent = error.reason === 'unverified' ? 'Check the file on disk' : 'File changed outside Build';
      const note = document.createElement('p');
      note.textContent = (error.reason === 'unverified' ? 'The write may have finished. ' : 'Build stopped before replacing the file. ') +
        'Your draft is still here. Download your work before reopening the same folder. Reapply changes manually.';
      const original = download(error.baseline === before ? 'Download original' : 'Download last verified save',
        'before-' + file.name, new Blob([error.baseline]));
      original.dataset.baseline = '';
      const draft = download(undone ? 'Download attempted save' : 'Download last build', 'draft-' + file.name, file);
      draft.dataset.draft = '';
      const reopen = document.createElement('button');
      reopen.type = 'button';
      reopen.dataset.reopen = '';
      reopen.textContent = 'Reopen folder';
      reopen.onclick = () => { if (current()) actions.reopen(path); };
      panel.append(heading, note, original, draft);
      if (error.baseline !== before) panel.append(download('Download original', 'original-' + file.name, new Blob([before])));
      panel.append(reopen);
      button.after(panel);
      return heading;
    }
    function ready(control: HTMLButtonElement) {
      if (!current() || !row.contains(control) || control.closest('details:not([open])') ||
          main.inert || conflicts.has(path) || actions.busy()) return false;
      if (!actions.unbuilt()) return true;
      status.textContent = 'Build your latest changes before saving or using a saved file.';
      return false;
    }
    async function compare(last: string, build: Draft) {
      const draft = await sourceText(file).catch(() => undefined);
      if (!current()) return;
      if (draft === undefined) {
        row.textContent = 'Could not compare the saved file. Rebuild before saving · ' + path;
        return;
      }
      if (draft === last) { matched(); return; }
      const review = disclosure('Draft differs from last save · ' + path);
      const help = document.createElement('p');
      help.textContent = 'Last verified save (−) → draft (+). Choose which whole file to keep. Changes are not merged.';
      const diff = patchRegion('Last verified save to draft · ' + path);
      diff.textContent = sourcePatch(path, last, draft);
      const reuse = document.createElement('button');
      reuse.type = 'button';
      reuse.className = 'secondary';
      reuse.textContent = 'Use last save in draft · ' + path;
      reuse.onclick = () => {
        if (!ready(reuse)) return;
        if (draft !== before && !confirm('Replace the draft of ' + path + ' with the last verified save? Other files stay unchanged.')) return;
        actions.reuse(path, last === before ? undefined : new File([last], file.name));
      };
      button.textContent = (draft === before ? 'Restore original in folder · ' : 'Replace saved file · ') + path;
      review.append(help);
      if (build.kind === 'city') {
        const paints = paintHighlights({region: build.region, district: build.destination, root: build.root, path}, last, draft);
        if (paints) appendHighlights(review, paints);
      }
      review.append(diff, reuse, button);
      row.append(review);
    }
    button.onclick = async () => {
      if (!ready(button)) return;
      actions.stop(); // A late project read must not switch the editor mid-save.
      saving = main.inert = button.disabled = true;
      status.textContent = 'Checking the file on disk…';
      let focus: HTMLElement = button;
      try {
        await disk.save(path, before, file, current);
        if (current()) {
          focus = matched();
          actions.saved();
          status.textContent = 'Saved ' + path + '. Undo affects the draft only.';
        }
      } catch (error) {
        if (!current()) return;
        status.textContent = error instanceof Error ? error.message : 'Save failed. Use the download instead.';
        if (error instanceof SaveConflict) {
          conflicts.set(path, {error, attempted: file});
          focus = recover(error);
        }
      } finally {
        saving = main.inert = false;
        if (current()) {
          button.disabled = conflicts.has(path);
          focus.focus();
          if (focus !== button) focus.scrollIntoView({block: 'center'});
        }
      }
    };
    const conflict = conflicts.get(path);
    if (conflict) recover(conflict.error);
    else if (saved) void compare(saved.last, saved.build);
    else row.append(button);
  }
  return {connect, retire, show, get saving() { return saving; },
    get hasBackups() {
      if (conflicts.size) return true;
      if (project) for (const {original, text} of project.saves.values()) if (original !== text) return true;
      return false;
    }};
}
