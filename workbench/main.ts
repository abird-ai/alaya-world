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
const submit = document.querySelector<HTMLDetailsElement>('#submit')!;
const saveSource = document.querySelector<HTMLAnchorElement>('#saveSource')!;
const compare = document.querySelector<HTMLAnchorElement>('#compare')!;
const editor = sourceEditor(compile, message => { status.textContent = message; });
const controls = [build, patch, part, undo, ...editor.controls];
if (__CITY_PREVIEW__) cityPreview.href = __CITY_PREVIEW__ + '/?solo=1';
let snapshot: Snapshot | undefined;
let generation = 0;
let previous: Pick<Extract<Draft, {kind: 'city'}>, 'destination' | 'region' | 'areas'> | undefined;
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
  for (const link of [download, saveSource]) {
    if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
    link.removeAttribute('href');
    link.removeAttribute('download');
  }
  saveSource.hidden = true;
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
  choices.hidden = clear.hidden = result.hidden = true;
  status.textContent = '';
  releaseDownloads();
  for (const node of result.querySelectorAll('[data-value]')) node.textContent = '';
}
function show(draft: Draft, replacement?: string, file?: File) {
  releaseDownloads();
  const region = snapshot!.region;
  compare.href = region.repository + '/compare';
  const path = document.querySelector('#sourcePath')!;
  path.textContent = '';
  if (replacement && file) {
    saveSource.href = URL.createObjectURL(file);
    saveSource.download = replacement.split('/').pop()!;
    saveSource.hidden = false;
    path.textContent = 'Apply the saved file at ' + replacement + ' in your own branch.';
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
  const change = document.querySelector('#change')!;
  change.textContent = '';
  if (draft.kind === 'city') {
    const {region, destination, areas} = draft;
    if (previous?.region === region && previous.destination === destination) {
      const before = previous.areas, keys = new Set([...before.keys(), ...areas.keys()]);
      const changed = [...keys].filter(key => before.get(key) !== areas.get(key));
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
  status.textContent = replacement ? 'Draft ready with a temporary replacement: ' + replacement :
    'Draft ready. Edit one file here or choose the source again after editing on disk.';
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
  editor.close();
  undo.hidden = true;
  part.replaceChildren();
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
function compile(file?: File) {
  const entry = snapshot?.districts.find(item => item.kind + '/' + item.district === selection.value);
  if (!snapshot || !entry || active) return;
  try {
    for (const control of controls) control.disabled = true;
    const replacement = file ? part.value : undefined;
    status.textContent = 'Checking ' + entry.district + '…';
    workerURL = URL.createObjectURL(new Blob([__WORKER__], {type: 'text/javascript'}));
    const worker = active = new Worker(workerURL);
    worker.onmessageerror = () => { if (worker === active) fail('Could not read the build. Try the CLI instead.'); };
    worker.onmessage = async ({data, ports}: MessageEvent<
      {draft: Draft; inputs: string[]} | {error: string} | {digest: Uint8Array<ArrayBuffer>}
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
      if ('error' in data) return fail(data.error);
      stop();
      if (!replacement) {
        editor.close();
        part.replaceChildren(...data.inputs.map(path => new Option(path, path)));
        const primary = 'districts/' + entry.district + '/' + entry.kind + '.json';
        if (data.inputs.includes(primary)) part.value = primary;
        replace.hidden = false;
      }
      undo.hidden = !replacement;
      show(data.draft, replacement, file);
    };
    worker.onerror = () => { if (worker === active) fail('Could not start the compiler. Try the CLI instead.'); };
    timer = window.setTimeout(() => fail('Build timed out. Check the source or use the CLI.'), 30000);
    const index = file && replacement ? new Map(snapshot.index).set(replacement, file) : snapshot.index;
    worker.postMessage({...entry, files: index} satisfies Selection);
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
part.onchange = editor.close;
editor.edit.onclick = () => {
  const file = snapshot?.index.get(part.value);
  if (file) void editor.open(part.value, file);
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
