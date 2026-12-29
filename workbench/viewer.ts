import {placeName} from './sources.ts';

// Only compiled candidates cross the origin boundary. A successful compile is
// not a displayed revision: wait for the renderer's frame commit before labelling it.
type Candidate = {city: string; root: string; file: Blob};
type Visit = {frame: HTMLIFrameElement; city: string; root: string | null; file: Blob | null; port?: MessagePort; waterfront?: boolean};
export function soloViewer(origin: string, edit: (city: string, slot?: string) => void) {
  const stage = document.querySelector<HTMLElement>('#stage')!;
  const bar = document.querySelector<HTMLElement>('#previewBar')!;
  const note = document.querySelector<HTMLElement>('#previewNote')!;
  const toggle = document.querySelector<HTMLButtonElement>('#toggleView')!;
  const cancel = document.querySelector<HTMLButtonElement>('#cancelView')!;
  const leave = document.querySelector<HTMLButtonElement>('#leaveView')!;
  const compare = document.querySelector<HTMLButtonElement>('#originalView')!;
  const visitFeature = document.querySelector<HTMLButtonElement>('#visitFeature')!;
  const retryView = document.querySelector<HTMLButtonElement>('#retryView')!;
  let refused: string | undefined, building = false;
  let draft: Candidate | undefined, original: Candidate | undefined;
  let current: Visit | undefined, pending: Visit & {finish: (accepted: boolean) => void} | undefined;
  let timeout: number, checking: string | undefined, queued: Candidate | undefined;
  let resume: Candidate | undefined, updateTimer: number;
  function discard(visit?: Visit) {
    visit?.port?.close();
    visit?.frame.remove();
  }
  function mode(play: boolean) {
    const visit = current;
    if (!visit) return;
    document.body.classList.toggle('walking', play);
    document.body.classList.toggle('editing', !play);
    toggle.textContent = play ? 'Edit' : 'Back to play';
    leave.hidden = play;
    visit.port!.postMessage(play ? 'play' : 'inspect');
    if (play) visit.frame.focus();
    else edit(visit.city);
  }
  toggle.onclick = () => mode(!document.body.classList.contains('walking'));
  visitFeature.onclick = () => {
    if (building || !current?.waterfront || pending || checking || current.city !== draft?.city) return;
    current.port!.postMessage({from: current.root, visit: visitFeature.value});
  };
  function comparison(before?: Candidate, after?: Candidate) {
    original = before;
    draft = after;
    refused = undefined;
    showComparison();
  }
  function showComparison() {
    compare.hidden = !current || !original || !draft || draft.city !== current.city || original.root === draft.root;
    compare.textContent = original?.root === current?.root ? 'Show draft' : 'Show original';
    const locked = building || !!pending || !!checking;
    compare.disabled = retryView.disabled = locked;
    retryView.hidden = !draft || refused !== draft.root || current?.city !== draft.city || current.root === draft.root;
    const waterfront = current?.waterfront && current.city === draft?.city;
    visitFeature.toggleAttribute('data-ready', !!waterfront);
    visitFeature.disabled = !waterfront || locked;
  }
  compare.onclick = () => {
    if (draft && original && !checking && !pending) update(current?.root === original.root ? draft : original);
  };
  function status(message = '') {
    showComparison();
    if (current) {
      const {frame, city, root} = current;
      const version = root === original?.root ? 'Original' : root === draft?.root ? 'Draft' : 'Project';
      frame.title = placeName(city) + (root ? ' · ' + version + ' ' + root.slice(0, 8) : ' · Original');
      frame.dataset.root = root ?? '';
    }
    toggle.hidden = !!pending || !current;
    leave.hidden = !!pending || !current || !document.body.classList.contains('editing');
    cancel.hidden = !pending;
    note.textContent = [message, current?.frame.title].filter(Boolean).join(' ');
    bar.hidden = !note.textContent;
  }
  function stop(message = '') {
    window.clearTimeout(timeout);
    discard(pending);
    pending?.finish(false);
    pending = undefined;
    queued = resume = undefined;
    status(message);
  }
  cancel.onclick = () => stop('Preview cancelled.');
  function endVisit(message: string) {
    discard(current);
    current = undefined;
    window.clearTimeout(updateTimer);
    checking = queued = resume = undefined;
    document.body.classList.remove('walking', 'editing');
    status(pending ? 'Opening ' + placeName(pending.city) + '…' : message);
  }
  function close() {
    stop();
    endVisit('');
  }
  leave.onclick = () => {
    close();
    document.querySelector<HTMLButtonElement>('#playSG')!.focus();
  };
  function update(candidate: Candidate) {
    if (!current || current.city !== candidate.city || pending) return;
    if (checking) { queued = candidate; status('Checking changes…'); return; }
    if (current.root === candidate.root) return status();
    checking = candidate.root;
    status('Checking changes…');
    updateTimer = window.setTimeout(() => {
      // The viewer may have committed without replying. Never label an unknown revision.
      endVisit('The preview stopped responding. Open the draft again.');
    }, 45000);
    current.port!.postMessage({from: current.root, root: checking, file: candidate.file});
  }
  window.addEventListener('message', event => {
    const visit = pending;
    if (!visit || visit.port || event.origin !== origin || event.source !== visit.frame.contentWindow ||
        event.data !== 'alaya:open-city:1' || event.ports.length !== 1) return;
    const port = visit.port = event.ports[0];
    port.onmessage = ({data}) => {
      if (current === visit) {
        if (data === 'closed') return endVisit('Preview ended. Open the draft again.');
        if (pending && data === 'edit') return;
        if (data === 'edit') return mode(false);
        if (!pending && !checking && data?.root === visit.root && typeof data.slot === 'string' && document.body.classList.contains('editing'))
          return edit(visit.city, data.slot);
        if (!checking || data?.checked !== checking) return;
        window.clearTimeout(updateTimer);
        const accepted = data.visible === checking;
        if (accepted) visit.root = checking;
        refused = accepted ? undefined : checking;
        checking = undefined;
        const next = queued;
        queued = undefined;
        if (next && next.root !== visit.root) return update(next);
        if (pending) return status('Opening ' + placeName(pending.city) + '…');
        const play = resume;
        resume = undefined;
        if (play && play.root !== visit.root) return void start(play.city, play.root, play.file);
        status(accepted || next ? '' : 'Change not shown. Stand still and retry, or use Play this draft for a new visit.');
        if (play) mode(true);
        return;
      }
      if (pending !== visit) return;
      if (data === 'unavailable' || data === 'closed') return stop('Could not start Solo. Check the viewer and retry.');
      if (data?.visible !== visit.root) return stop('This draft doesn’t match the installed city. Check the edition, colours and drawings.');
      discard(current);
      current = visit;
      visit.waterfront = visit.city === 'singapore' && data.waterfront === true;
      window.clearTimeout(updateTimer);
      visit.finish(true);
      pending = undefined;
      checking = undefined;
      visit.frame.className = 'active';
      stop();
      mode(true);
    };
    port.postMessage({city: visit.city, root: visit.root, file: visit.file});
    visit.file = null;
  });
  function open(city: string, root: string | null = null, file: Blob | null = null) {
    if (pending) stop();
    if (current?.city === city && root && file && (checking || current.root === null)) {
      resume = {city, root, file};
      if (checking === root) queued = undefined;
      else update(resume);
      return;
    }
    if (current?.city === city && current.root === root && !checking) { stop(); mode(true); return; }
    void start(city, root, file);
  }
  function start(city: string, root: string | null, file: Blob | null) {
    stop();
    const {promise, resolve} = Promise.withResolvers<boolean>();
    const frame = document.createElement('iframe');
    frame.title = placeName(city);
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox.add('allow-scripts', 'allow-same-origin');
    frame.src = origin + '/?solo=1';
    pending = {frame, city, root, file, finish: resolve};
    status('Opening ' + placeName(city) + '…');
    timeout = window.setTimeout(() => stop('Could not open the Solo preview. Check the viewer and retry.'), 60000);
    stage.append(frame);
    return promise;
  }
  // Project identity changes only after a corresponding playable revision exists.
  function admit(city: string, root: string, file: Blob) {
    if (current?.city === city && current.root === root && !checking && !pending) return true;
    return start(city, root, file);
  }
  function retry() {
    if (draft && current?.city === draft.city && !pending && !building) update(draft);
  }
  retryView.onclick = retry;
  function compiling(value: boolean) {
    building = value;
    showComparison();
  }
  return {open, admit, close, stop, update, comparison, retry, compiling, get city() { return current?.city; }};
}
