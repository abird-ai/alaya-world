import {placeName} from './sources.ts';

// Only compiled candidates cross the origin boundary. A successful compile is
// not a displayed revision: wait for the renderer's frame commit before labelling it.
type Candidate = {city: string; root: string; file: Blob};
type Visit = {frame: HTMLIFrameElement; city: string; root: string | null; file: Blob | null; port?: MessagePort};
export function soloViewer(origin: string, edit: (city: string, slot?: string) => void) {
  const stage = document.querySelector<HTMLElement>('#stage')!;
  const bar = document.querySelector<HTMLElement>('#previewBar')!;
  const note = document.querySelector<HTMLElement>('#previewNote')!;
  const toggle = document.querySelector<HTMLButtonElement>('#toggleView')!;
  const cancel = document.querySelector<HTMLButtonElement>('#cancelView')!;
  const leave = document.querySelector<HTMLButtonElement>('#leaveView')!;
  const compare = document.querySelector<HTMLButtonElement>('#originalView')!;
  let draft: Candidate | undefined, original: Candidate | undefined;
  let current: Visit | undefined, pending: Visit | undefined;
  let timeout: number, checking: string | undefined, queued: Candidate | undefined;
  let resume = false, updateTimer: number;
  let retry = '';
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
  function comparison(before?: Candidate, after?: Candidate) {
    original = before;
    draft = after;
    showComparison();
  }
  function showComparison() {
    compare.hidden = !current || !original || !draft || draft.city !== current.city || original.root === draft.root;
    compare.textContent = original?.root === current?.root ? 'Show draft' : 'Show original';
    compare.disabled = !!pending || !!checking;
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
    pending = undefined;
    queued = undefined;
    resume = false;
    status(message);
  }
  cancel.onclick = () => stop('Preview cancelled.');
  function close() {
    discard(current);
    current = undefined;
    window.clearTimeout(updateTimer);
    retry = '';
    checking = undefined;
    stop();
    document.body.classList.remove('walking', 'editing');
  }
  leave.onclick = () => {
    close();
    document.querySelector<HTMLButtonElement>('#playSG')!.focus();
  };
  function update(candidate: Candidate) {
    if (!current || current.city !== candidate.city || pending) return;
    if (checking) { queued = candidate; status('Checking paint…'); return; }
    if (current.root === candidate.root) return status();
    checking = candidate.root;
    status('Checking paint…');
    updateTimer = window.setTimeout(() => {
      // The viewer may have committed without replying. Never label an unknown revision.
      close();
      status('The preview stopped responding. Open the draft again.');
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
        if (data === 'closed') { close(); return status('Preview ended. Open the draft again.'); }
        if (pending && data === 'edit') return;
        if (data === 'edit') return mode(false);
        if (!pending && !checking && data?.root === visit.root && typeof data.slot === 'string' && document.body.classList.contains('editing'))
          return edit(visit.city, data.slot);
        if (!checking || data?.checked !== checking) return;
        window.clearTimeout(updateTimer);
        const accepted = data.visible === checking;
        retry = accepted ? '' : checking;
        if (accepted) visit.root = checking;
        checking = undefined;
        const next = queued;
        queued = undefined;
        if (next && next.root !== visit.root) return update(next);
        if (!pending) status(accepted || next ? '' : 'Change not shown. Stand still and retry, or use Play this draft for a new visit.');
        if (resume && (accepted || next)) mode(true);
        resume = false;
        return;
      }
      if (pending !== visit) return;
      if (data === 'unavailable' || data === 'closed') return stop('Could not start Solo. Check the viewer and retry.');
      if (data?.visible !== visit.root) return stop('This draft doesn’t match the installed city. Check the edition, colours and drawings.');
      discard(current);
      current = visit;
      window.clearTimeout(updateTimer);
      retry = '';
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
    if (current?.city === city && root && file && (checking || current.root === null && retry !== root)) {
      resume = true;
      update({city, root, file});
      return;
    }
    if (current?.city === city && current.root === root && !checking) { stop(); mode(true); return; }
    stop();
    const frame = document.createElement('iframe');
    frame.title = placeName(city);
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox.add('allow-scripts', 'allow-same-origin');
    frame.src = origin + '/?solo=1';
    pending = {frame, city, root, file};
    status('Opening ' + placeName(city) + '…');
    timeout = window.setTimeout(() => stop('Could not open the Solo preview. Check the viewer and retry.'), 60000);
    stage.append(frame);
  }
  return {open, close, stop, update, comparison, get city() { return current?.city; }};
}
