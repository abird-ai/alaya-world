import {SaveConflict, type LocalProject} from './directory.ts';

// A conflict belongs to this folder and path, not to one build of the draft.
export function folderSaves(container: HTMLElement, status: HTMLElement, actions: {
  busy: () => boolean;
  stop: () => void;
  unbuilt: () => File | undefined;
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
  function show(originals: Map<string, string>, edits: Map<string, File>, paths: string[]) {
    if (!project) return;
    // A patch compares with the opened source, not the last verified save.
    for (const path of new Set([...edits.keys(), ...conflicts.keys()])) {
      const before = originals.get(path);
      if (before === undefined) continue;
      const last = project.lastSave(path), conflict = conflicts.get(path);
      const edit = edits.get(path);
      if (conflict) offer(project, path, before, edit ?? conflict.attempted, !edit);
      else if (edit && (paths.includes(path) || last !== undefined && last !== before))
        offer(project, path, before, edit, false);
    }
  }
  function offer(disk: LocalProject, path: string, before: string, file: File, undone: boolean) {
    const button = document.createElement('button');
    button.className = 'secondary';
    button.type = 'button';
    button.textContent = 'Save to folder · ' + path;
    const current = () => button.isConnected && disk === project;
    function recover(error: SaveConflict) {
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
    button.onclick = async () => {
      if (!current() || conflicts.has(path) || actions.busy()) return;
      actions.stop(); // A late project read must not switch the editor mid-save.
      if (actions.unbuilt()) { status.textContent = 'Build your latest changes before saving.'; return; }
      saving = main.inert = button.disabled = true;
      status.textContent = 'Checking the file on disk…';
      let focus: HTMLElement = button;
      try {
        await disk.save(path, before, file, current);
        if (current()) status.textContent = 'Saved ' + path + '. Undo affects the draft only.';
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
    container.append(button);
    const conflict = conflicts.get(path);
    if (conflict) recover(conflict.error);
  }
  return {connect, retire, show, get saving() { return saving; }};
}
