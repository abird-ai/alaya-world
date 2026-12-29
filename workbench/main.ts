import {example, json, looseFiles, manifest, placeName, regions, repository, targets, type Snapshot} from './sources.ts';
import type {buildDraft} from '../src/browser.ts';
import type {Selection} from './worker.ts';
import {sourceEditor} from './editor.ts';

declare const __WORKER__: string;
declare const __CITY_PREVIEW__: string;
type Draft = Awaited<ReturnType<typeof buildDraft>>;
const country = document.querySelector<HTMLSelectElement>('#country')!;
const location = document.querySelector<HTMLSelectElement>('#location')!;
const folder = document.querySelector<HTMLInputElement>('#folder')!;
const files = document.querySelector<HTMLInputElement>('#files')!;
const sample = document.querySelector<HTMLButtonElement>('#sample')!;
const replace = document.querySelector<HTMLDetailsElement>('#replace')!;
const part = document.querySelector<HTMLSelectElement>('#part')!;
const patch = document.querySelector<HTMLInputElement>('#patch')!;
const selection = document.querySelector<HTMLSelectElement>('#selection')!;
const choices = document.querySelector<HTMLElement>('#choices')!;
const status = document.querySelector<HTMLElement>('#status')!;
const build = document.querySelector<HTMLButtonElement>('#build')!;
const clear = document.querySelector<HTMLButtonElement>('#clear')!;
const result = document.querySelector<HTMLElement>('#result')!;
const download = document.querySelector<HTMLAnchorElement>('#download')!;
const cityPreview = document.querySelector<HTMLAnchorElement>('#cityPreview')!;
const undo = document.querySelector<HTMLButtonElement>('#undo')!;
const undoFile = document.querySelector<HTMLButtonElement>('#undoFile')!;
const submit = document.querySelector<HTMLDetailsElement>('#submit')!;
const sourceFiles = document.querySelector<HTMLElement>('#sourceFiles')!;
const sourcePatch = document.querySelector<HTMLAnchorElement>('#sourcePatch')!;
const patchHelp = document.querySelector<HTMLElement>('#patchHelp')!;
const combineLabel = document.querySelector<HTMLLabelElement>('#combineLabel')!;
const combine = document.querySelector<HTMLInputElement>('#combine')!;
const compare = document.querySelector<HTMLAnchorElement>('#compare')!;
const editor = sourceEditor(compile, message => { status.textContent = message; });
const controls = [build, patch, part, undoFile, undo, combine, ...editor.controls];
if (__CITY_PREVIEW__) cityPreview.href = __CITY_PREVIEW__ + '/?solo=1';
let snapshot: Snapshot | undefined;
let edits = new Map<string, File>();
let originals = new Map<string, string>();
let generation = 0;
type City = Pick<Extract<Draft, {kind: 'city'}>, 'destination' | 'region' | 'areas'>;
let previous: City | undefined;
let original: City['areas'] | undefined;
let active: Worker | undefined;
let timer: number;
let workerURL = '';

function stop() {
  generation++;
  active?.terminate();
  active = undefined;
  window.clearTimeout(timer);
  if (workerURL) URL.revokeObjectURL(workerURL);
  workerURL = '';
  for (const control of controls) control.disabled = false;
}
function releaseDownloads() {
  for (const link of [download, sourcePatch, ...sourceFiles.querySelectorAll('a')]) {
    if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
    link.removeAttribute('href');
    link.removeAttribute('download');
  }
  sourceFiles.replaceChildren();
  patchHelp.hidden = true;
  submit.open = false;
  compare.removeAttribute('href');
}
function reset() {
  stop();
  snapshot = previous = undefined;
  country.value = folder.value = files.value = patch.value = '';
  refreshCountry();
  selection.replaceChildren();
  clearReplacement();
  choices.hidden = clear.hidden = true;
  status.textContent = '';
}
function changedParts(before: City['areas'], after: City['areas']) {
  const keys = new Set([...before.keys(), ...after.keys()]);
  return [...keys].filter(key => before.get(key)?.sha256 !== after.get(key)?.sha256);
}
function show(draft: Draft, changes: Blob, district: string) {
  releaseDownloads();
  if (changes.size) {
    sourcePatch.href = URL.createObjectURL(changes);
    sourcePatch.download = district + '.patch';
    patchHelp.hidden = false;
  }
  const region = snapshot!.region;
  compare.href = region.repository + '/compare';
  for (const [path, file] of edits) {
    const link = document.createElement('a');
    link.className = 'action secondary';
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.append('Save ', path.slice(0, -file.name.length), document.createElement('wbr'), file.name);
    sourceFiles.append(link);
  }
  download.href = URL.createObjectURL(new Blob([draft.data], {type: 'application/octet-stream'}));
  download.download = draft.root + (draft.kind === 'city' ? '.bin' : '.court');
  download.textContent = draft.kind === 'city' ? 'Save city package' : 'Save .court file';
  const guest = draft.kind === 'court' && draft.reader === 2 && draft.destination === 'sg-promontory' &&
    draft.frame === 'sg-promontory-v1';
  document.querySelector<HTMLElement>('#guest')!.hidden = !guest;
  document.querySelector('#identity')!.textContent = draft.region + ' / ' + draft.destination;
  document.querySelector('#root')!.textContent = draft.root;
  document.querySelector('#details')!.textContent = draft.data.length.toLocaleString() + ' bytes · ' +
    (draft.kind === 'city' ? draft.places.length + ' places · ' + draft.areas.size + ' parts' : 'Court reader ' + draft.reader);
  const impact = document.querySelector('#impact')!, change = document.querySelector('#change')!;
  impact.textContent = change.textContent = '';
  if (draft.kind === 'city') {
    const {region, destination, areas} = draft;
    if (!edits.size) original = areas;
    else if (original) {
      const changed = changedParts(original, areas);
      const bytes = changed.reduce((sum, key) => sum + (areas.get(key)?.bytes ?? 0), 0);
      const names = changed.map(key => areas.has(key) ? key : key + ' (removed)');
      impact.textContent = changed.length ?
        'Changed from original: ' + names.join(', ') + ' · ' + bytes.toLocaleString() + ' bytes in new or updated parts.' :
        'No city parts changed from the original.';
    }
    if (previous?.region === region && previous.destination === destination && previous.areas !== original) {
      const changed = changedParts(previous.areas, areas);
      change.textContent = changed.length ? 'Changed since last build: ' + changed.join(', ') : 'No parts changed since last build.';
    }
    previous = {region, destination, areas};
  } else previous = undefined;
  const preview = __CITY_PREVIEW__ && draft.kind === 'city' && (
    draft.region === 'earth/sg' && draft.destination === 'singapore' ||
    draft.region === 'earth/us' && draft.destination === 'san-francisco');
  cityPreview.hidden = !preview;
  document.querySelector('#next')!.textContent = preview ?
    'Save the city file and choose it in Solo. Try palette colours or redraw parts in art/details.json. Keep each drawing within its original bounds and budget. More → Undo draft restores the original.' : guest ?
    'Save your file, then choose it in the Promontory preview. The preview checks the frame before entry.' :
    draft.kind === 'city' ? 'City data only. Use a matching local Solo host with --city for supported edits. No streets or surveys are included.' :
    'Use a matching local Solo court preview. This draft cannot enter the hosted Promontory preview.';
  const places = document.querySelector<HTMLDetailsElement>('#places')!;
  places.hidden = draft.kind !== 'city';
  places.open = false;
  places.querySelector('p')!.textContent = draft.kind === 'city' ? draft.places.join(' · ') : '';
  result.hidden = false;
  status.textContent = edits.size ? 'Draft ready with edits to: ' + [...edits.keys()].join(', ') :
    'Draft ready. Edit a file here or choose the source again after editing on disk.';
}

function fail(message: string) {
  stop();
  status.textContent = message + (result.hidden ? '' : ' Your last successful build is still below.');
}
const selected = () => regions.find(region => region.id === country.value);
const starter = () => selected() ?? regions.find(region => region.id === 'earth/us')!;
function refreshCountry() {
  const region = selected();
  location.replaceChildren(new Option(region ? 'Any district' : 'All places', ''));
  for (const source of region ? [region] : regions) {
    if (!targets(source).length) continue;
    const group = region ? location : document.createElement('optgroup');
    if (group instanceof HTMLOptGroupElement) {
      group.label = source.name;
      location.append(group);
    }
    for (const id of targets(source)) {
      const option = new Option(placeName(id), id);
      option.dataset.region = source.id;
      group.append(option);
    }
  }
  document.querySelector<HTMLElement>('#locations')!.hidden = location.length === 1;
  document.querySelector<HTMLElement>('#links')!.hidden = !region;
  const base = starter();
  document.querySelector('#example-country')!.textContent = base.name;
  const url = (value: unknown) => 'data:application/json;charset=utf-8,' + encodeURIComponent(json(value));
  document.querySelector<HTMLAnchorElement>('#manifest')!.href = url(manifest(base));
  document.querySelector<HTMLAnchorElement>('#layout')!.href = url(example(base));
  refreshLinks();
}
function refreshLinks() {
  const region = selected();
  if (!region) return;
  const id = location.value, path = id ? 'districts/' + id : '';
  const repo = document.querySelector<HTMLAnchorElement>('#repository')!;
  const dir = [region.path === '.' ? '' : region.path, path].filter(Boolean).join('/');
  repo.href = region.repository + (dir ? '/tree/' + region.branch + '/' + dir : '');
  repo.textContent = region.repository.split('/').pop() + (id ? ' / ' + id : '') + ' ↗';
  const title = (id ? placeName(id) + ' · ' : '') + region.name + ': ';
  document.querySelector<HTMLAnchorElement>('#proposal')!.href =
    'https://github.com/abird-ai/alaya-world/issues/new?title=' + encodeURIComponent(title);
}
function clearReplacement() {
  releaseDownloads();
  result.hidden = true;
  for (const node of result.querySelectorAll('[data-value]')) node.textContent = '';
  editor.close();
  edits.clear();
  originals.clear();
  original = undefined;
  combine.checked = false;
  combineLabel.hidden = undo.hidden = true;
  part.replaceChildren();
  refreshUndo();
  replace.open = false;
  replace.hidden = true;
}
function choose() {
  stop();
  clearReplacement();
  const prior = selection.value;
  selection.replaceChildren();
  choices.hidden = true;
  status.textContent = '';
  if (!snapshot) return;
  const {region, districts} = snapshot;
  if (country.value && country.value !== region.id)
    return fail('Source is for ' + region.name + '. Choose that country or All countries.');
  if (!districts.length) {
    status.textContent = region.name + ' manifest ready. No city.json or court.json selected. Open files to add a layout or propose a change.';
    return;
  }
  for (const {district, kind} of districts) if (!location.value || location.value === district)
    selection.add(new Option(placeName(district) + ' · ' + kind, kind + '/' + district));
  if (!selection.length) return fail('No city.json or court.json for this place. Choose Any district or propose a change.');
  if (Array.from(selection.options).some(o => o.value === prior)) selection.value = prior;
  choices.hidden = false;
  status.textContent = region.name + ' · Ready to build from your local source.';
}
async function loadSource(source: Promise<Snapshot>, trySample = false) {
  stop();
  snapshot = undefined;
  const current = generation;
  clear.hidden = false;
  choices.hidden = true;
  clearReplacement();
  status.textContent = 'Reading source…';
  try {
    const next = await source;
    if (current !== generation) return;
    snapshot = next;
    if (!country.value && !next.districts.length) {
      country.value = next.region.id;
      refreshCountry();
    }
    choose();
    if (trySample) compile();
  } catch (error) {
    if (current === generation) fail(error instanceof Error ? error.message : 'Choose a local source.');
  }
}
function refreshUndo() {
  undoFile.hidden = edits.size < 2 || !edits.has(part.value);
  undoFile.ariaLabel = undoFile.hidden ? null : 'Undo this file only: ' + part.value;
}
function compile(action?: File | 'undo-file') {
  const entry = snapshot?.districts.find(item => item.kind + '/' + item.district === selection.value);
  if (!snapshot || !entry || active) return;
  try {
    for (const control of controls) control.disabled = true;
    // Change only a proposed copy. A failed undo can still leave a valid
    // pair of edits that must stay available together.
    const restore = action === 'undo-file';
    const next = new Map(restore || (action && combine.checked) ? edits : undefined);
    if (restore) next.delete(part.value);
    else if (action) next.set(part.value, action);
    status.textContent = 'Checking ' + entry.district + '…';
    workerURL = URL.createObjectURL(new Blob([__WORKER__], {type: 'text/javascript'}));
    const worker = active = new Worker(workerURL);
    worker.onmessageerror = () => { if (worker === active) fail('Could not read the build. Try the CLI instead.'); };
    worker.onmessage = async ({data, ports}: MessageEvent<
      {draft: Draft; inputs: Map<string, string>; sources: Map<string, File>; patch: Blob} | {error: string} | {digest: Uint8Array<ArrayBuffer>}
    >) => {
      if (worker !== active) return;
      if ('digest' in data) {
        try {
          const hash = await crypto.subtle.digest('SHA-256', data.digest);
          if (worker === active) ports[0].postMessage(hash);
        } catch {
          if (worker === active) fail('Cannot verify this build. Try the CLI instead.');
        } finally { ports[0]?.close(); }
        return;
      }
      if ('error' in data) {
        fail(restore ? 'Could not undo this file alone. ' + data.error : data.error);
        if (restore && document.activeElement === document.body) undoFile.focus();
        return;
      }
      stop();
      edits = data.sources;
      if (!action || restore) editor.close();
      if (!action) {
        combine.checked = false;
        originals = data.inputs;
        part.replaceChildren(...[...originals.keys()].sort().map(path => new Option(path, path)));
        const primary = 'districts/' + entry.district + '/' + entry.kind + '.json';
        if (originals.has(primary)) part.value = primary;
        replace.hidden = false;
      }
      const dir = 'districts/' + entry.district + '/';
      for (const option of part.options) {
        const path = option.value;
        const label = path.startsWith(dir) ? './' + path.slice(dir.length) : path;
        option.text = label + (edits.has(path) ? ' · edited' : '');
      }
      refreshUndo();
      undo.hidden = !edits.size;
      undo.textContent = edits.size > 1 ? 'Undo all edits' : 'Undo edit';
      combineLabel.hidden = data.draft.kind !== 'city' || !edits.size;
      show(data.draft, data.patch, entry.district);
      if ((!action || restore) && replace.open && document.activeElement === document.body) part.focus();
    };
    worker.onerror = () => { if (worker === active) fail('Could not start the compiler. Try the CLI instead.'); };
    timer = window.setTimeout(() => fail('Build timed out. Check the source or use the CLI.'), 30000);
    // Loose inputs have inferred names, not paths in a repository.
    const before = snapshot.folder && next.size ? new Map([...next.keys()].map(path => [path, originals.get(path)!])) : undefined;
    worker.postMessage({...entry, files: snapshot.index, edits: next, before} satisfies Selection);
  } catch { fail('Cannot open this snapshot. Try the CLI instead.'); }
}
for (const region of regions) country.add(new Option(region.name, region.id));
country.onchange = () => { refreshCountry(); choose(); };
location.onchange = () => {
  if (!country.value && location.value) {
    const id = location.value;
    country.value = location.selectedOptions[0].dataset.region!;
    refreshCountry();
    location.value = id;
  }
  refreshLinks();
  choose();
};
selection.onchange = () => {
  stop();
  clearReplacement();
  status.textContent = 'Ready to build ' + selection.selectedOptions[0].text + '.';
};
folder.onchange = () => {
  if (folder.files?.length) void loadSource(repository(folder.files));
  folder.value = '';
};
files.onchange = () => {
  const pending = snapshot && !snapshot.districts.length && country.value === snapshot.region.id
    ? snapshot.index.get('region.json') : undefined;
  if (files.files?.length) void loadSource(looseFiles(files.files, pending));
  files.value = '';
};
sample.onclick = () => {
  location.value = '';
  refreshLinks();
  void loadSource(looseFiles([new File([json(example(starter()))], 'court.json')]), true);
};
build.onclick = () => compile();
part.onchange = () => { editor.close(); refreshUndo(); };
undoFile.onclick = () => compile('undo-file');
editor.edit.onclick = () => {
  const file = edits.get(part.value) ?? originals.get(part.value);
  if (file !== undefined) void editor.open(part.value, file);
};
undo.onclick = () => compile();
patch.onchange = () => {
  if (patch.files?.length) {
    editor.close();
    compile(patch.files[0]);
  }
  patch.value = '';
};
clear.onclick = () => { reset(); country.focus(); };
window.addEventListener('pagehide', reset);
reset();
if (window.location.hostname === 'alaya.town' && self.origin !== 'null') {
  status.textContent = 'Local files disabled: the workbench needs an isolated page. Reload or use the CLI.';
} else if (!window.isSecureContext || !crypto.subtle || !window.Worker) {
  status.textContent = 'Open the downloaded page locally or use HTTPS. You can also use the CLI below.';
} else {
  files.disabled = sample.disabled = false;
  if ('webkitdirectory' in folder) folder.disabled = false;
  else status.textContent = 'No folder picker in this browser. Use Open files or the CLI below.';
}
