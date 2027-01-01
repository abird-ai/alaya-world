import {example, json, looseFiles, manifest, placeName, regions, repository, targets, type Snapshot} from './sources.ts';
import {BuildSourceError, guestCourt, runBuild, type BuildResult, type Draft} from './compile.ts';
import {sourceEditor} from './editor.ts';
import {activityEditor} from './activities.ts';
import {lakePaint, paintOffsets} from './paint.ts';
import {cityFeature, projects, type FirstEdit} from './projects.ts';
import {buildEntry} from './profile.ts';

declare const __HOSTED_BUILD__: boolean;
declare const __WORKSPACE__: false | {editor: string; viewer: string; zurich: boolean};
if (__WORKSPACE__) {
  const {editor} = __WORKSPACE__;
  if (!isSecureContext || self !== top || window.opener || self.origin !== editor || window.location.origin !== editor)
    throw Error('Open the paired editor directly in its dedicated tab.');
  const controller = navigator.serviceWorker?.controller;
  if (__HOSTED_BUILD__ ? !buildEntry(editor, window.location.href, controller) : controller)
    throw Error('Unexpected editor URL or service worker.');
}

declare const __CITY_PREVIEW__: string;
const country = document.querySelector<HTMLSelectElement>('#country')!;
const location = document.querySelector<HTMLSelectElement>('#location')!;
const folder = document.querySelector<HTMLInputElement>('#folder')!;
const files = document.querySelector<HTMLInputElement>('#files')!;
const sample = document.querySelector<HTMLButtonElement>('#sample')!;
const playOrchard = document.querySelector<HTMLButtonElement>('#playOrchard')!;
const saveOrchard = document.querySelector<HTMLAnchorElement>('#saveOrchard')!;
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
let activities: ReturnType<typeof activityEditor> | undefined;
const back = document.querySelector<HTMLButtonElement>('#backStep')!;
const forward = document.querySelector<HTMLButtonElement>('#forwardStep')!;
const compareView = document.querySelector<HTMLButtonElement>('#originalView')!;
const history = document.querySelector<HTMLElement>('#history')!;
const controls = [build, patch, part, undoFile, undo, combine, back, forward, compareView, ...editor.controls];
if (__WORKSPACE__) controls.push(...document.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>(
  '#editPaint, #editShape, #github, #openGithub, #openDirectory, #playOrchard'));
let mounted = false;
const walks = [
  {region: 'earth/sg', city: 'singapore', link: '#playSG', path: '/sg/marina-bay/promontory?solo=1'},
  {region: 'earth/us', city: 'san-francisco', link: '#playSF', path: '/sf/golden-gate-bridge?solo=1'},
];
if (__WORKSPACE__ && __WORKSPACE__.zurich) walks.push({
  region: 'earth/ch', city: 'zurich', link: '#playZH', path: '/zurich/ufer-wander?solo=1',
});
function cityWalk(region: string, city?: string) {
  return walks.find(walk => walk.region === region && (!city || walk.city === city));
}
if (__CITY_PREVIEW__) {
  for (const {link, path} of walks) document.querySelector<HTMLAnchorElement>(link)!.href = __CITY_PREVIEW__ + path;
}
if (__CITY_PREVIEW__ || __HOSTED_BUILD__) document.querySelector<HTMLElement>('#play')!.hidden = false;

let snapshot: Snapshot | undefined;
type Overlay = Map<string, File>;
let edits: Overlay = new Map();
const past: Overlay[] = [], future: Overlay[] = [];
let baseline: {city: string; root: string; file: Blob} | undefined;
let selectedSource: {country: string; place: string; entry: string; path: string} | undefined;
let originals = new Map<string, string>();
let loading: Promise<Snapshot> | undefined;
type City = Pick<Extract<Draft, {kind: 'city'}>, 'destination' | 'region' | 'areas'>;
let previous: City | undefined;
let original: City['areas'] | undefined;
let active: AbortController | undefined;
function hasDraft() {
  return edits.size > 0 || editor.dirty();
}
function discardable(sourceOnly = false, withinProject = false) {
  if (!__WORKSPACE__) return true;
  if (workspace?.saving) return false;
  if (sourceOnly && workspace?.preview.city)
    return confirm('This source cannot play here. Close ' + placeName(workspace.preview.city) + ' and open it as source only? Save any edits first.');
  if (hasDraft()) return confirm('Replace the current draft? Save or download unsaved changes first.');
  return withinProject || !workspace?.hasBackups ||
    confirm('Close this folder? You’ll lose the comparison with the files you opened. Files on disk won’t change.');
}
function discardEditor() {
  return !__WORKSPACE__ || !editor.dirty() || confirm('Discard your unbuilt changes to this file?');
}
const workspace = __WORKSPACE__ ? projects(__WORKSPACE__.viewer, walks, {
  hasDraft, dirty: editor.dirty,
  height: editor.height,
  stageHeight: editor.stageHeight,
  unbuilt: editor.unbuilt,
  reuse: (path, saved) => void compile({path, saved}),
  busy: (): boolean => !!loading || !!active || !!workspace?.saving,
  empty: () => !snapshot,
  open(next, connect, {recover, first, review}) {
    if (active) return;
    const walk = cityWalk(next.region.id, first?.city);
    const match = review ? review.entry : recover ? next.districts.find(item => item.kind + '/' + item.district === selectedSource?.entry) :
      next.districts.find(item => item.kind === 'city' && item.district === walk?.city);
    if (recover && (!match || next.region.id !== snapshot?.region.id || !next.index.has(recover)))
      return fail('The folder no longer contains the matching project and file.');
    const city = match?.kind === 'city' && match.district === walk?.city ? match : undefined;
    if (first && (!city || first.region.id !== next.region.id))
      throw Error('Choose the matching ' + placeName(first.city) + ' project. Your walk is unchanged.');
    if (recover ? !confirm('Reopen this folder and replace your draft with the files on disk? Download any changes you want to keep first.') :
      !discardable(!city)) return;
    function commit() {
      connect();
      snapshot = next;
      folder.value = files.value = patch.value = '';
      clear.hidden = false;
      country.value = next.region.id;
      refreshCountry();
      choose(city?.district);
      if (match) selection.value = match.kind + '/' + match.district;
      else if (!choices.hidden) selection.focus();
    }
    const entry = match ?? replacementEntry(next, '');
    // Open the reviewed layout, not an unrelated city in the same repository.
    // Start beside the comparison if replacing a walk; otherwise offer Play this draft.
    const play = !!city && (!review || !!workspace?.preview.city);
    if (entry) compile(undefined, {source: next, entry, commit, play, recover, first, reviewed: review?.built});
    else commit();
  },
  edit(city, slot) {
    const target = city === 'orchard' && snapshot?.orchard ? 'court/orchard' : 'city/' + city;
    if (result.hidden || selection.value !== target) return false;
    if (active || workspace?.saving) return true;
    replace.open = true;
    if (city === 'orchard') {
      const paving = slot && {palette: 'Paving', slot: slot === 'arrival' ? 'Arrival' : 'Meditation'};
      if (!editor.edit.hidden) void openEditor(paving || undefined);
      else if (paving && editor.selectPaint(paving.palette, paving.slot)) workspace?.sync();
      else document.querySelector<HTMLElement>('#editor')!.scrollIntoView();
      return true;
    }
    const {path, shape, palette} = cityFeature(city, slot);
    if (city === 'zurich') {
      if (!editor.edit.hidden && !editor.dirty() && originals.has(path)) part.value = path;
    } else if (slot) {
      if (!originals.has(path) || (shape && !mounted)) {
        status.textContent = 'This project doesn’t include the matching source. Choose a different feature.';
        return true;
      }
      if (part.value !== path) {
        if (editor.dirty()) { status.textContent = 'Apply your current edit before switching features.'; return true; }
        part.value = path;
        editor.close();
      } else if (editor.edit.hidden) {
        if (shape ? !editor.selectDrawing(slot) : !editor.selectPaint(palette, slot)) {
          if (editor.dirty()) { status.textContent = 'Apply your current edit before switching features.'; return true; }
          // A successful manual edit invalidated the old literal offsets.
          editor.close();
        }
      }
    }
    if (!editor.edit.hidden) void openEditor(slot && !shape && palette ? {palette, slot} : undefined);
    else { workspace?.sync(); if (!slot) document.querySelector<HTMLElement>('#editor')!.scrollIntoView(); }
    return true;
  },
}) : undefined;

// A project compilation must not finish over a newer Play action.
if (workspace) {
  controls.push(workspace.finder.input, ...workspace.finder.buttons);
  for (const {link} of walks) controls.push(document.querySelector<HTMLButtonElement>(link)!);
}

function startCheck() {
  for (const control of controls) control.disabled = true;
  workspace?.preview.compiling(true);
}
function stop() {
  loading = undefined;
  active?.abort();
  active = undefined;
  for (const control of controls) control.disabled = false;
  workspace?.preview.compiling(false);
  back.disabled = !past.length;
  forward.disabled = !future.length;
}
function releaseDownloads() {
  workspace?.retire();
  for (const link of [download, saveOrchard, sourcePatch, ...sourceFiles.querySelectorAll('a')]) {
    if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
    link.removeAttribute('href');
    link.removeAttribute('download');
  }
  sourceFiles.replaceChildren();
  patchHelp.hidden = true;
  submit.open = submit.hidden = false;
  saveOrchard.hidden = true;
  compare.removeAttribute('href');
  if (!__HOSTED_BUILD__) {
    cityPreview.hidden = true;
    cityPreview.removeAttribute('href');
  }
}
function reset() {
  workspace?.clear();
  stop();
  snapshot = previous = undefined;
  if (workspace) {
    workspace.finder.reset();
    workspace.finder.panel.hidden = false;
  }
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
function show(built: BuildResult, district: string) {
  const {draft, patch: changes, paths} = built;
  releaseDownloads();
  // Only copy a successful build's pinned inputs, never read the project again.
  activities?.city(draft.kind === 'city' ? {district, read: path =>
    edits.get(path) ?? originals.get(path) ?? built.used.get(path)} : undefined);
  if (changes.size) {
    sourcePatch.href = URL.createObjectURL(changes);
    sourcePatch.download = district + '.patch';
    patchHelp.hidden = false;
  }
  const region = snapshot!.region;
  selectedSource = {country: country.value, place: location.value, entry: selection.value, path: part.value};
  clear.hidden = false;
  const orchard = workspace && snapshot!.orchard;
  const source = workspace?.source, ref = source && ('number' in source ? source.number : 'branch');
  if (orchard) {
    const path = 'districts/orchard/court.json';
    saveOrchard.href = URL.createObjectURL(edits.get(path) ?? snapshot!.index.get(path)!);
    saveOrchard.download = 'court.json';
    saveOrchard.hidden = false;
    submit.hidden = true;
  } else if (!source) compare.href = region.repository + '/compare';
  if (!orchard) for (const [path, file] of edits) {
    const link = document.createElement('a');
    link.className = 'action secondary';
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.append(source ? 'Save full file: ' : 'Save ', path.slice(0, -file.name.length), document.createElement('wbr'), file.name);
    sourceFiles.append(link);
  }
  const bundle = new Blob([draft.data], {type: 'application/octet-stream'});
  download.href = URL.createObjectURL(bundle);
  download.download = draft.root + (draft.kind === 'city' ? '.bin' : '.court');
  download.textContent = draft.kind === 'city' ? 'Save city package' : 'Save .court file';
  const guest = !__HOSTED_BUILD__ && guestCourt(draft);
  if (!__HOSTED_BUILD__) document.querySelector<HTMLElement>('#guest')!.hidden = !guest;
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
      const base = ref === 'branch' ? 'pinned branch commit' : ref ? 'PR head' : 'original';
      impact.textContent = changed.length ?
        'Changed from ' + base + ': ' + names.join(', ') + ' · ' + bytes.toLocaleString() + ' bytes in new or updated parts.' :
        'No city parts changed from the ' + base + '.';
    }
    if (previous?.region === region && previous.destination === destination && previous.areas !== original) {
      const changed = changedParts(previous.areas, areas);
      change.textContent = changed.length ? 'Changed since last build: ' + changed.join(', ') : 'No parts changed since last build.';
    }
    previous = {region, destination, areas};
  } else previous = undefined;
  const next = document.querySelector('#next')!;
  if (draft.kind === 'court') {
    next.textContent = __HOSTED_BUILD__ ? 'This court is separate from the city walk. Save the file for review.' : guest ?
      'Save your file, then choose it in the Promontory preview. The preview checks the frame before entry.' :
      'Use a matching local Solo court preview. This draft cannot enter the hosted Promontory preview.';
  } else if (!cityWalk(draft.region, draft.destination)) {
    next.textContent = 'No Solo city preview for ' + placeName(draft.destination) + ' here. Save the package for review.';
  } else if (!__HOSTED_BUILD__ && !__CITY_PREVIEW__) {
    next.textContent = 'City data only. No Solo preview paired. Use a matching local Solo host with --city for supported edits.';
  } else if (!__HOSTED_BUILD__ && !workspace) {
    // The Solo picker, not a city arrival. No draft travels with the link.
    cityPreview.href = __CITY_PREVIEW__ + '/?solo=1';
    cityPreview.hidden = false;
    next.textContent = 'Play opens the original. To try colour or drawing edits, save the .bin file, choose it in the new Solo tab, then select Walk draft. More → Undo draft restores the original.';
  }
  const playable = orchard || draft.kind === 'city' && cityWalk(draft.region, draft.destination);
  workspace?.show({region: draft.region, root: draft.root, district, paths, upstream: region.repository, branch: region.branch,
    kind: draft.kind, destination: draft.destination, package: bundle},
    built, originals, playable ? bundle : undefined);
  if (workspace && (playable || snapshot!.folder)) {
    history.hidden = !playable && !past.length && !future.length;
    back.disabled = !past.length;
    forward.disabled = !future.length;
    if (playable) {
      const candidate = {city: district, root: draft.root, file: bundle};
      if (!edits.size) baseline = candidate;
      workspace.preview.comparison(baseline, candidate, ref);
    }
  }
  const places = document.querySelector<HTMLDetailsElement>('#places')!;
  places.hidden = draft.kind !== 'city';
  places.open = false;
  places.querySelector('p')!.textContent = draft.kind === 'city' ? draft.places.join(' · ') : '';
  result.hidden = false;
  // The original-only build would silently discard the current overlay. Use explicit Undo.
  if (workspace) build.hidden = true;
  status.textContent = orchard ? 'Orchard Court is ready. Play this draft to enter it.' :
    source ? (ref === 'branch' ? source.branch : 'PR #' + ref) + ' · ' +
      (paths.length ? 'Follow-up edits: ' + paths.join(', ') : 'Built from the pinned head.') :
    edits.size ? 'Draft ready with edits to: ' + [...edits.keys()].join(', ') :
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
  const availability = document.querySelector('#availability')!;
  const walk = cityWalk(region.id, id);
  if (region.id === 'earth/sg' && id === 'promontory') {
    availability.textContent = __HOSTED_BUILD__ ? 'Play Singapore opens the original city, not this separate court.' :
      (__CITY_PREVIEW__ ? 'Play Singapore opens the original. ' : '') +
      'For this separate walk, choose the saved .court file in the Promontory guest preview.';
  } else if (!walk) {
    availability.textContent = 'No Solo city preview for ' + (id ? placeName(id) : region.name) + ' here. Build from a local layout or propose a change.';
  } else {
    availability.textContent = workspace ? 'Open a project to play it here. Play above always opens the original.' : __CITY_PREVIEW__ ?
      'Use Play ' + placeName(walk.city) + ' for the original. To try edits, open the saved city package in Solo.' :
      'No Solo city preview paired. You can still build and save edits locally.';
  }
}
function clearReplacement(keepCity?: string) {
  workspace?.stop();
  if (!keepCity || workspace?.preview.city !== keepCity) workspace?.preview.close();
  history.hidden = true;
  mounted = false;
  baseline = previous = selectedSource = undefined;
  activities?.city(undefined);
  past.length = future.length = 0;
  releaseDownloads();
  result.hidden = true;
  build.hidden = false;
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
function mismatch({region, districts}: Snapshot, place: string) {
  if (country.value && country.value !== region.id)
    return 'Source is for ' + region.name + '. Choose that country or All countries.';
  if (place && districts.length && !districts.some(item => item.district === place))
    return 'No city.json or court.json for this place. Choose Any district or propose a change.';
}
// Check a known successor before retiring the draft. Don't guess among unrelated layouts.
function replacementEntry(next: Snapshot, place: string) {
  if (!workspace || result.hidden) return;
  const entries = next.districts.filter(item => !place || item.district === place);
  return entries.length === 1 ? entries[0] : entries.find(item => item.kind + '/' + item.district === selection.value);
}
function choose(keepCity?: string) {
  // Browsing proposal destinations doesn't replace a project-free walk.
  if (!snapshot && workspace?.preview.city && !loading && !active) return;
  stop();
  clearReplacement(keepCity);
  const prior = selection.value;
  selection.replaceChildren();
  choices.hidden = true;
  status.textContent = '';
  if (!snapshot) return;
  // Search starts an installed original. Never put it in front of an open project.
  if (workspace) workspace.finder.panel.hidden = true;
  const {region, districts} = snapshot;
  const error = mismatch(snapshot, location.value);
  if (error) return fail(error);
  if (!districts.length) {
    const walk = workspace && cityWalk(region.id, location.value);
    status.textContent = region.name + ' manifest ready. region.json alone isn’t a layout. ' +
      (walk ? 'To play ' + placeName(walk.city) + ', open the folder containing it under “Open a project”.' :
        'Open the full regional folder or use Open files for city.json or court.json and its companions.');
    return;
  }
  for (const {district, kind} of districts) if (!location.value || location.value === district)
    selection.add(new Option(placeName(district) + ' · ' + kind, kind + '/' + district));
  if (Array.from(selection.options).some(o => o.value === prior)) selection.value = prior;
  choices.hidden = false;
  status.textContent = region.name + (workspace?.source ? ' · Choose a layout from this revision.' : ' · Ready to build from your local source.');
}
async function loadSource(source: Promise<Snapshot>, trySample = false) {
  workspace?.stop();
  workspace?.preview.stop();
  stop();
  loading = source;
  if (workspace) startCheck();
  clear.hidden = false;
  status.textContent = 'Reading source…';
  try {
    const next = await source;
    if (loading !== source) return;
    const orchard = !!workspace && next.orchard;
    const error = mismatch(next, trySample ? '' : location.value);
    if (!orchard && snapshot && error) return fail(error);
    if (!discardable(!orchard)) return fail('Source unchanged.');
    function commit() {
      workspace?.clear();
      snapshot = next;
      if (orchard) {
        country.value = '';
        refreshCountry();
      } else if (trySample) {
        location.value = '';
        refreshLinks();
      } else if (!country.value && !next.districts.length) {
        country.value = next.region.id;
        refreshCountry();
      }
      choose(orchard ? 'orchard' : undefined);
    }
    const entry = trySample || orchard ? next.districts[0] : replacementEntry(next, location.value);
    if (entry) compile(undefined, {source: next, entry, commit, play: orchard});
    else commit();
  } catch (error) {
    if (loading === source) fail(error instanceof Error ? error.message : 'Choose a local source.');
  }
}
function refreshUndo() {
  workspace?.protectDraft();
  undoFile.hidden = edits.size < 2 || !edits.has(part.value);
  undoFile.ariaLabel = undoFile.hidden ? null : 'Undo this file only: ' + part.value;
}
type Opening = {source: Snapshot; entry: Snapshot['districts'][number]; commit: () => void;
  play?: boolean; recover?: string; first?: FirstEdit; reviewed?: BuildResult};
type SavedFile = {path: string; saved?: File};
async function compile(action?: File | SavedFile | 'undo-file' | 'back' | 'forward', opening?: Opening, replacement = false) {
  const source = opening?.source ?? snapshot;
  const entry = opening?.entry ?? source?.districts.find(item => item.kind + '/' + item.district === selection.value);
  if (!source || !entry || active || workspace?.saving) return;
  const step = action === 'back' ? past : action === 'forward' ? future : undefined;
  if (step && !step.length) return;
  const apply = action instanceof File && !replacement;
  if (!opening && !apply && !discardEditor()) return;
  // A late picker or repository read must not replace a newer build.
  loading = undefined;
  const first = __WORKSPACE__ ? opening?.first : undefined;
  if (!first && !opening?.reviewed) workspace?.stop();
  const inView = !opening && !result.hidden && workspace?.preview.city === entry.district;
  // A display retry reuses the successful bytes. It is not another undo step.
  if (workspace && apply && !editor.dirty()) {
    if (!inView) status.textContent = 'No new edits. Your last build is unchanged.';
    else if (source.orchard) status.textContent = 'No new edits. Choose Play this draft to enter the last build.';
    else workspace.preview.retry();
    return;
  }
  const keepEditor = inView && editor.edit.hidden && (step || !action);
  const preferred = {palette: document.querySelector<HTMLSelectElement>('#palette')!.value,
    slot: document.querySelector<HTMLSelectElement>('#slot')!.value,
    drawing: document.querySelector<HTMLSelectElement>('#drawing')!.value || undefined};
  const priorPath = part.value;
  const focus = document.activeElement;
  const restore = action === 'undo-file';
  const reuse = typeof action === 'object' && !(action instanceof File);
  const next = new Map(step ? step.at(-1) : restore || reuse || (action && combine.checked) ? edits : undefined);
  if (reuse) {
    if (action.saved) next.set(action.path, action.saved);
    else next.delete(action.path);
  } else if (restore) next.delete(part.value);
  else if (action instanceof File) next.set(part.value, action);
  const orchard = workspace && source.orchard;
  const request = active = new AbortController();
  // Release the compiler synchronously so another selection can take its place.
  first?.request.addEventListener('abort', () => {
    status.textContent = '';
    stop();
  }, {signal: request.signal});
  let data: BuildResult;
  try {
    startCheck();
    status.textContent = 'Checking ' + entry.district + '…';
    // Loose inputs have inferred names, not paths in a repository.
    const before = source.folder && next.size ? new Map([...next.keys()].map(path =>
      [path, (originals.get(path) ?? workspace?.saves?.get(path)?.original)!])) : undefined;
    data = opening?.reviewed ?? await runBuild({...entry, files: source.index, edits: next, before}, request.signal);
    if (request !== active) return;
    if (__WORKSPACE__ && first?.slot) {
      const {path, shape, palette} = cityFeature(first.city, first.slot);
      const text = data.inputs.get(path);
      const available = text && (shape ? data.mounted : first.city === 'zurich' ? lakePaint(text.trimStart()) :
        paintOffsets(text.trimStart()).get(palette)?.has(first.slot));
      if (!available) throw Error('This version doesn’t include the selected feature. Choose a different project.');
    }
    if (opening?.recover && !data.inputs.has(opening.recover))
      throw Error('The reopened project no longer uses this file. Your draft is unchanged.');
    if (orchard && (data.draft.kind !== 'court' || data.draft.reader !== 1 || data.draft.region !== 'earth/us' ||
        data.draft.destination !== 'us-orchard' || data.draft.frame !== 'orchard-v1'))
      throw Error('Keep the Orchard Court destination and local frame to play this draft.');
    if (__WORKSPACE__ && opening?.play && workspace && (workspace.preview.city || orchard || snapshot || opening.reviewed || first)) {
      // Keep the request and previous project until Solo accepts the new one.
      workspace.preview.compiling(false);
      if (first) workspace.attaching();
      const main = document.querySelector('main')!;
      main.inert = true;
      try {
        const file = new Blob([data.draft.data]);
        const accepted = first ? await workspace.preview.attach(entry.district, data.draft.root, file, first.signal) :
          await workspace.preview.admit(entry.district, data.draft.root, file);
        if (request !== active) return;
        if (!accepted) throw Error(first ? 'Cannot edit this version in your walk. Stand still and retry, or open it as a separate project.' :
          'Project not switched.');
      } finally { main.inert = false; }
    }
  } catch (error) {
    if (request !== active) return;
    const undoFailed = restore && error instanceof BuildSourceError;
    const message = error instanceof Error ? error.message : 'Cannot open this snapshot. Try the CLI instead.';
    if (opening && workspace?.offering) {
      stop();
      status.textContent = '';
      return workspace.offerFailed(message);
    }
    fail(undoFailed ? 'Could not undo this file alone. ' + message : message);
    if (document.activeElement === document.body) {
      if (undoFailed) undoFile.focus();
      else if (focus instanceof HTMLElement) focus.focus({preventScroll: true});
    }
    return;
  }
  stop();
  opening?.commit();
  if (workspace && !opening && !result.hidden && (orchard || source.folder || data.draft.kind === 'city') && (step || edits.size || next.size)) {
    if (step) step.pop(); else future.length = 0;
    const stack = step === past ? future : past;
    stack.push(edits);
    if (stack.length > 12) stack.shift();
  }
  edits = data.sources;
  mounted = data.mounted;
  if (apply) editor.accept(mounted);
  else editor.close();
  if (!next.size) {
    if (!step && !reuse) combine.checked = false;
    originals = data.inputs;
    if (workspace) for (const [path, text] of originals) {
      // An OS-backed File may become unreadable after the author saves it.
      source.index.set(path, new File([text], source.index.get(path)!.name));
    }
    part.replaceChildren(...[...originals.keys()].sort().map(path => new Option(path, path)));
    const primary = 'districts/' + entry.district + '/' + entry.kind + '.json';
    if (originals.has(primary)) part.value = primary;
    replace.hidden = false;
  } else if (workspace?.saves?.size) {
    // An edited layout can start using a library saved from another layout.
    for (const path of data.used.keys()) {
      const saved = workspace.saves.get(path);
      if (saved && !originals.has(path)) {
        originals.set(path, saved.original);
        part.add(new Option(path, path));
      }
    }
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
  combineLabel.hidden = !edits.size || (data.draft.kind !== 'city' && !(workspace && source.folder && originals.size > 1));
  show(data, entry.district);
  if (first && workspace) {
    workspace.edit(first.city, first.slot);
    return;
  }
  if (__WORKSPACE__ && opening?.reviewed && workspace) return workspace.preview.focusReview();
  if (opening?.play) document.querySelector<HTMLButtonElement>('#playDraft')!.click();
  else if (workspace && inView && data.draft.kind === 'city') {
    workspace.preview.update({city: entry.district, root: data.draft.root, file: new Blob([data.draft.data])});
  }
  if (reuse) {
    replace.open = true;
    part.value = action.path;
    void openEditor(action.path === priorPath ? preferred : undefined);
  } else if ((keepEditor || orchard && apply && inView) && originals.has(priorPath)) {
    if (apply) editor.close();
    part.value = priorPath;
    refreshUndo();
    void openEditor(preferred);
  } else if ((!action || restore) && replace.open && document.activeElement === document.body) part.focus();
}
for (const region of regions) country.add(new Option(region.name, region.id));
function changeSelection() {
  if (!selectedSource || discardable(false, true)) return true;
  country.value = selectedSource.country;
  location.value = selectedSource.place;
  selection.value = selectedSource.entry;
  return false;
}
country.onchange = () => { if (changeSelection()) { refreshCountry(); choose(); } };
location.onchange = () => {
  if (!changeSelection()) return;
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
  if (!changeSelection()) return;
  stop();
  clearReplacement();
  status.textContent = 'Ready to build ' + selection.selectedOptions[0].text + '.';
};
const browse = workspace?.browse ?? folder;
browse.onchange = () => {
  if (browse.files?.length) void loadSource(repository(browse.files));
  browse.value = '';
};
files.onchange = () => {
  const pending = snapshot && !snapshot.districts.length && country.value === snapshot.region.id
    ? snapshot.index.get('region.json') : undefined;
  if (files.files?.length) void loadSource(looseFiles(files.files, pending));
  files.value = '';
};
sample.onclick = () => {
  void loadSource(looseFiles([new File([json(example(starter()))], 'court.json')]), true);
};
build.onclick = () => { if (!build.hidden) compile(); };
part.onchange = () => {
  if (selectedSource && !discardEditor()) {
    part.value = selectedSource.path;
    return;
  }
  if (selectedSource) selectedSource.path = part.value;
  editor.close();
  refreshUndo();
};
undoFile.onclick = () => compile('undo-file');
async function openEditor(preferred?: {palette: string; slot: string; drawing?: string}) {
  if (selectedSource) selectedSource.path = part.value;
  refreshUndo();
  const file = edits.get(part.value) ?? originals.get(part.value);
  if (file === undefined) return;
  const orchard = !!workspace && snapshot?.orchard;
  if (!await editor.open(part.value, file, mounted, orchard, preferred?.drawing)) return;
  if (preferred && editor.selectPaint(preferred.palette, preferred.slot)) workspace?.sync();
  if (orchard && snapshot?.orchard && editor.edit.hidden) {
    workspace?.sync();
    if (!document.querySelector<HTMLElement>('#swatch')!.hidden) document.querySelector<HTMLInputElement>('#colour')!.focus();
    status.textContent = 'Changes stay in this tab. Save court.json to keep your work.';
  }
}
editor.edit.onclick = () => void openEditor();
back.onclick = () => compile('back');
forward.onclick = () => compile('forward');
undo.onclick = () => compile();
patch.onchange = () => {
  if (patch.files?.length) {
    compile(patch.files[0], undefined, true);
  }
  patch.value = '';
};
clear.onclick = () => { if (discardable()) { reset(); country.focus(); } };
window.addEventListener('pagehide', reset);
reset();
if (!__HOSTED_BUILD__ && window.location.hostname === 'alaya.town' && self.origin !== 'null') {
  status.textContent = 'Local files disabled: the workbench needs an isolated page. Reload or use the CLI.';
} else if (!window.isSecureContext || !crypto.subtle || !window.Worker) {
  status.textContent = 'Open the downloaded page locally or use HTTPS. You can also use the CLI below.';
} else {
  activities = activityEditor();
  files.disabled = sample.disabled = false;
  if (__WORKSPACE__) {
    playOrchard.disabled = false;
    playOrchard.onclick = () => {
      if (active || workspace?.saving) return;
      const region = regions.find(region => region.id === 'earth/us')!;
      void loadSource(looseFiles([new File([json(example(region))], 'court.json')]), true);
    };
  }
  if ('webkitdirectory' in folder) {
    folder.disabled = browse.disabled = false;
    if (workspace) controls.push(folder);
  } else status.textContent = 'No folder picker in this browser. Use Open files or the CLI below.';
}
