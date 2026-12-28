import {folderIndex} from './folder.ts';
import type {buildDraft} from '../src/browser.ts';
import type {Selection} from './worker.ts';

declare const __WORKER__: string;
type Draft = Awaited<ReturnType<typeof buildDraft>>;
const folder = document.querySelector<HTMLInputElement>('#folder')!;
const selection = document.querySelector<HTMLSelectElement>('#selection')!;
const choices = document.querySelector<HTMLElement>('#choices')!;
const status = document.querySelector<HTMLElement>('#status')!;
const build = document.querySelector<HTMLButtonElement>('#build')!;
const clear = document.querySelector<HTMLButtonElement>('#clear')!;
const result = document.querySelector<HTMLElement>('#result')!;
const download = document.querySelector<HTMLAnchorElement>('#download')!;
let snapshot: ReturnType<typeof folderIndex<File>> | undefined;
let previous: Pick<Extract<Draft, {kind: 'city'}>, 'destination' | 'region' | 'areas'> | undefined;
let active: Worker | undefined;
let timer: number;
let workerURL = '';

function stop() {
  active?.terminate();
  active = undefined;
  window.clearTimeout(timer);
  if (workerURL) URL.revokeObjectURL(workerURL);
  workerURL = '';
  build.disabled = false;
}
function reset() {
  stop();
  snapshot = previous = undefined;
  folder.value = '';
  selection.replaceChildren();
  choices.hidden = clear.hidden = result.hidden = true;
  status.textContent = '';
  if (download.hasAttribute('href')) URL.revokeObjectURL(download.href);
  download.removeAttribute('href');
  for (const node of result.querySelectorAll('[data-value]')) node.textContent = '';
}
function show(draft: Draft) {
  const url = URL.createObjectURL(new Blob([draft.data], {type: 'application/octet-stream'}));
  if (download.hasAttribute('href')) URL.revokeObjectURL(download.href);
  download.href = url;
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
  document.querySelector('#next')!.textContent = guest ?
    'Save your file, then choose it in the Promontory preview. The preview checks the frame before entry.' :
    draft.kind === 'city' ? 'City data only. Use a matching local Solo host with --city for supported edits. No streets or surveys are included.' :
    'Use a matching local Solo court preview. This draft cannot enter the hosted Promontory preview.';
  const places = document.querySelector<HTMLDetailsElement>('#places')!;
  places.hidden = draft.kind !== 'city';
  places.open = false;
  places.querySelector('p')!.textContent = draft.kind === 'city' ? draft.places.join(' · ') : '';
  result.hidden = false;
  status.textContent = 'Draft ready. To rebuild after editing, choose the folder again.';
}

function fail(message: string) {
  stop();
  status.textContent = message + (result.hidden ? '' : ' Your last successful build is still below.');
}
folder.onchange = () => {
  if (!folder.files?.length) return;
  stop();
  const prior = selection.value;
  snapshot = undefined;
  choices.hidden = true;
  selection.replaceChildren();
  try {
    const files = folderIndex(folder.files);
    snapshot = files;
    for (const {district, kind} of files.districts)
      selection.add(new Option(district + ' · ' + kind, kind + '/' + district));
    if (Array.from(selection.options).some(o => o.value === prior)) selection.value = prior;
    choices.hidden = clear.hidden = false;
    status.textContent = 'Choose a district to build from this snapshot.';
  } catch (error) { fail(error instanceof Error ? error.message : 'Choose a regional folder.'); }
  finally { folder.value = ''; }
};
build.onclick = () => {
  const entry = snapshot?.districts[selection.selectedIndex];
  if (!snapshot || !entry || active) return;
  try {
    build.disabled = true;
    status.textContent = 'Checking ' + entry.district + '…';
    workerURL = URL.createObjectURL(new Blob([__WORKER__], {type: 'text/javascript'}));
    const worker = active = new Worker(workerURL);
    worker.onmessageerror = () => { if (worker === active) fail('Could not read the build. Try the CLI instead.'); };
    worker.onmessage = ({data}: MessageEvent<{draft: Draft} | {error: string}>) => {
      if (worker !== active) return;
      stop();
      if ('error' in data) fail(data.error);
      else show(data.draft);
    };
    worker.onerror = () => { if (worker === active) fail('Could not start the compiler. Try the CLI instead.'); };
    timer = window.setTimeout(() => fail('Build timed out. Check the source or use the CLI.'), 30000);
    worker.postMessage({...entry, files: snapshot.index} satisfies Selection);
  } catch { fail('Cannot open this snapshot. Try the CLI instead.'); }
};
clear.onclick = () => { reset(); folder.focus(); };
window.addEventListener('pagehide', reset);
reset();
if (!window.isSecureContext || !crypto.subtle || !('webkitdirectory' in folder) || !window.Worker) {
  status.textContent = 'Open the downloaded page locally or use HTTPS with a browser that supports folder selection. You can also use the CLI below.';
} else folder.disabled = false;
