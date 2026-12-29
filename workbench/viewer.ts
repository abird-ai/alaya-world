import {placeName} from './sources.ts';

const orchard = 'orchard';

export interface Scene {
  signal: AbortSignal;
  ready: () => boolean;
  capture: (signal: AbortSignal, expired: () => void) => Promise<Blob | undefined>;
}

function exact(data: object, ...keys: string[]) {
  return !Array.isArray(data) && Object.keys(data).length === keys.length && keys.every(key => Object.hasOwn(data, key));
}

// Only compiled candidates cross the origin boundary. A successful compile is
// not a displayed revision: wait for the renderer's frame commit before labelling it.
type Candidate = {city: string; root: string; file: Blob};
type Visit = {frame: HTMLIFrameElement; city: string; root: string | null; file: Blob | null;
  port?: MessagePort; waterfront?: boolean; scene?: boolean};
export function soloViewer(origin: string, cancelOpening: () => void,
  edit: (city: string, slot?: string, original?: AbortSignal) => void) {
  const stage = document.querySelector<HTMLElement>('#stage')!;
  const bar = document.querySelector<HTMLElement>('#previewBar')!;
  const note = document.querySelector<HTMLElement>('#previewNote')!;
  const toggle = document.querySelector<HTMLButtonElement>('#toggleView')!;
  const review = document.createElement('button'), subject = document.createElement('span');
  review.append('Review', subject);
  review.type = 'button';
  review.id = 'reviewIncoming';
  review.className = 'secondary';
  review.hidden = true;
  toggle.before(review);
  const cancel = document.querySelector<HTMLButtonElement>('#cancelView')!;
  const leave = document.querySelector<HTMLButtonElement>('#leaveView')!;
  const playDraft = document.querySelector<HTMLButtonElement>('#playDraft')!;
  const playOrchard = document.querySelector<HTMLButtonElement>('#playOrchard')!;
  const compare = document.querySelector<HTMLButtonElement>('#originalView')!;
  const visitFeature = document.querySelector<HTMLButtonElement>('#visitFeature')!;
  const retryView = document.querySelector<HTMLButtonElement>('#retryView')!;
  let refused: string | undefined, building = false;
  let draft: Candidate | undefined, original: Candidate | undefined, ref: 'branch' | number | undefined;
  let current: Visit | undefined, pending: Visit & {finish: (accepted: boolean) => void} | undefined;
  let timeout: number, checking: string | undefined, queued: Candidate | undefined;
  let resume: Candidate | undefined, updateTimer: number;
  let selection: AbortController | undefined, attaching: ((accepted: boolean) => void) | undefined;
  let activeScene: {controller: AbortController; receive: (data: Record<string, unknown>) => void} | undefined;
  function retireScene() {
    const previous = activeScene;
    activeScene = undefined;
    previous?.controller.abort();
  }
  window.addEventListener('pagehide', retireScene);

  function scene(city: string, root: string): Scene | undefined {
    retireScene();
    const visit = current;
    if (!visit?.scene || !visit.port || visit.city !== city || visit.root === null) return;
    const port = visit.port;
    const ready = () => current === visit && visit.frame.isConnected && visit.frame.checkVisibility({visibilityProperty: true}) &&
      visit.frame.clientWidth > 1 && visit.frame.clientHeight > 1 && visit.root === root && draft?.city === city && draft.root === root &&
      !pending && !building && !checking && !queued && !resume && !document.hidden && document.body.classList.contains('editing');
    if (!ready()) return;
    const controller = new AbortController();
    const {signal} = controller;
    // Keep only the latest ID after delivery: travel can still invalidate a reviewed image.
    let latest: string | undefined, finish: ((image?: Blob | null) => void) | undefined;
    let expire: (() => void) | undefined;
    activeScene = {controller, receive(data) {
      if (!latest || data.root !== root) return;
      if (!ready() || data.forget === latest && exact(data, 'root', 'forget')) return expire?.();
      if (!finish || data.capture !== latest || !exact(data, 'root', 'capture', 'image')) return;
      const {image} = data;
      if (image === null || image instanceof Blob && image.type === 'image/jpeg' && image.size > 0 && image.size <= 384 * 1024)
        finish(image);
    }};
    return {signal, ready, capture(caller, expired) {
      if (signal.aborted || caller.aborted || !ready()) return Promise.resolve(undefined);
      finish?.();
      const capture = latest = crypto.randomUUID();
      const {promise, resolve} = Promise.withResolvers<Blob | undefined>();
      const stop = AbortSignal.any([signal, caller, AbortSignal.timeout(6000)]);
      const cancel = () => settle();
      const resize = new ResizeObserver(() => { if (latest === capture && !ready()) expired(); });
      resize.observe(visit.frame);
      expire = expired;
      function discardShot() {
        resize.disconnect();
        if (latest !== capture) return;
        expire = latest = undefined;
        port.postMessage({from: root, discard: capture});
      }
      function settle(image?: Blob | null) {
        stop.removeEventListener('abort', cancel);
        finish = undefined;
        if (image) caller.addEventListener('abort', discardShot, {once: true});
        else discardShot();
        resolve(image ?? undefined);
      }
      finish = settle;
      stop.addEventListener('abort', cancel);
      try { port.postMessage({from: root, capture}); } catch { settle(null); }
      return promise;
    }};
  }
  function discard(visit?: Visit) {
    visit?.port?.close();
    visit?.frame.remove();
  }
  function inspect(visit: Visit, slot?: string) {
    selection?.abort();
    selection = visit.root === null && !checking ? new AbortController() : undefined;
    edit(visit.city, slot, selection?.signal);
  }
  function mode(play: boolean, slot?: string, focus?: HTMLElement) {
    const visit = current;
    if (!visit || pending || attaching) return;
    if (play || focus) {
      cancelOpening();
      selection?.abort();
    }
    retireScene();
    document.body.classList.toggle('walking', play);
    document.body.classList.toggle('editing', !play);
    toggle.textContent = play ? 'Edit' : 'Back to play';
    leave.hidden = play;
    if (visit.city !== orchard) visit.port!.postMessage(play ? 'play' : 'inspect');
    if (play) visit.frame.focus();
    else if (focus) focus.focus();
    else inspect(visit, slot);
  }
  toggle.onclick = () => mode(!document.body.classList.contains('walking'));
  function focusReview() {
    const result = document.getElementById('incomingResult');
    const target = document.getElementById(result && !result.hidden ? 'incomingStatus' : 'findLayout');
    if (!target) return;
    if (document.body.classList.contains('walking')) mode(false, undefined, target);
    else target.focus();
  }
  review.onclick = () => { if (!review.hidden) focusReview(); };
  visitFeature.onclick = () => {
    if (building || !current?.waterfront || pending || checking || current.city !== draft?.city) return;
    retireScene();
    current.port!.postMessage({from: current.root, visit: visitFeature.value});
  };
  function comparison(before?: Candidate, after?: Candidate, source?: 'branch' | number) {
    retireScene();
    ref = source;
    original = before;
    draft = after;
    resume = undefined;
    refused = undefined;
    if (pending?.city === orchard && (draft?.city !== orchard || draft.root !== pending.root)) return stop();
    if (current?.city === orchard && !pending) return status();
    showComparison();
  }
  function showComparison() {
    const court = draft?.city === orchard;
    review.hidden = !ref || !!pending || !current?.root || current.city !== draft?.city;
    subject.textContent = ref === 'branch' ? ' branch' : ' PR';
    review.ariaLabel = 'Review' + subject.textContent;
    compare.hidden = court || !current || !original || !draft || draft.city !== current.city || original.root === draft.root;
    compare.textContent = original?.root === current?.root ? 'Show draft' :
      ref === 'branch' ? 'Show pinned commit' : ref ? 'Show PR head' : 'Show original';
    const locked = building || !!pending || !!checking;
    playDraft.disabled = court && locked;
    review.disabled = locked || !!resume;
    compare.disabled = retryView.disabled = locked;
    retryView.hidden = court || !draft || refused !== draft.root || current?.city !== draft.city || current.root === draft.root;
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
      const source = city === draft?.city && ref;
      const baseName = source === 'branch' ? 'Pinned branch commit' : source ? `PR #${source} head` : 'Original';
      const draftName = source === 'branch' ? 'Branch draft' : source ? `Draft on PR #${source}` : 'Draft';
      const version = city === orchard ? 'Showing' :
        root === original?.root ? baseName : root === draft?.root ? draftName : 'Project';
      frame.title = placeName(city) + (root ? ' · ' + version + ' ' + root.slice(0, 8) : ' · Original');
      frame.dataset.root = root ?? '';
      frame.inert = !!attaching;
    }
    toggle.disabled = !!attaching;
    toggle.hidden = !!pending || !current;
    leave.hidden = !!pending || !current || !document.body.classList.contains('editing');
    cancel.hidden = !pending;
    const changed = !pending && current?.city === orchard && draft?.city === orchard && current.root !== draft.root;
    if (pending) message = 'Opening ' + placeName(pending.city) + '…';
    note.textContent = [message, current?.frame.title, changed && '· Play this draft to restart.'].filter(Boolean).join(' ');
    bar.hidden = !note.textContent;
  }
  function stop(message = '') {
    retireScene();
    window.clearTimeout(timeout);
    discard(pending);
    pending?.finish(false);
    pending = undefined;
    // Pending frames never own the occupied visit's in-flight or queued repaint.
    status(message);
  }
  cancel.onclick = () => {
    const replay = pending?.city === orchard && current?.city === orchard;
    stop('Preview cancelled.');
    if (replay) playDraft.focus();
  };
  // Editing again supersedes a replay even before the next build starts.
  document.querySelector('main')!.addEventListener('input', () => {
    if (pending?.city === orchard) stop('Preview cancelled.');
  });
  function endVisit(message: string) {
    cancelOpening();
    selection?.abort();
    attaching?.(false);
    attaching = undefined;
    retireScene();
    discard(current);
    current = undefined;
    window.clearTimeout(updateTimer);
    checking = queued = resume = undefined;
    document.body.classList.remove('walking', 'editing');
    status(message);
  }
  function close() {
    stop();
    endVisit('');
  }
  leave.onclick = () => {
    const target = current?.city === orchard ? playOrchard : document.querySelector<HTMLButtonElement>('#playSG')!;
    close();
    target.focus();
  };
  function update(candidate: Candidate) {
    if (!current || current.city === orchard || current.city !== candidate.city) return;
    retireScene();
    if (checking) { queued = candidate; status('Checking changes…'); return; }
    if (current.root === candidate.root) return status();
    checking = candidate.root;
    status(attaching ? 'Opening project… Close view to stop.' : 'Checking changes…');
    updateTimer = window.setTimeout(() => {
      // The viewer may have committed without replying. Never label an unknown revision.
      endVisit(attaching ? 'The preview stopped responding. Open the city again.' : 'The preview stopped responding. Open the draft again.');
    }, 45000);
    current.port!.postMessage({from: current.root, root: checking, file: candidate.file});
  }
  window.addEventListener('message', event => {
    const visit = pending;
    if (!visit || visit.port || event.origin !== origin || event.source !== visit.frame.contentWindow ||
        event.data !== 'alaya:open-city:1' || event.ports.length !== 1) return;
    const port = visit.port = event.ports[0];
    port.onmessage = ({data, ports}) => {
      if (current === visit) {
        if (data && typeof data === 'object' && ('capture' in data || 'image' in data || 'forget' in data)) {
          if (!ports.length) activeScene?.receive(data);
          return;
        }
        if (data === 'closed') {
          endVisit(visit.root === null ? 'Preview ended. Open the city again.' : 'Preview ended. Open the draft again.');
          if (!pending && visit.city === orchard) playOrchard.focus();
          return;
        }
        if (data === 'edit') return mode(false);
        if (visit.city === orchard) {
          if (data?.root === visit.root && (data.slot === 'arrival' || data.slot === 'meditation'))
            mode(false, draft?.root === visit.root ? data.slot : undefined);
          return;
        }
        if ((!building || visit.root === null) && !pending && !checking && data?.root === visit.root &&
            typeof data.slot === 'string' && document.body.classList.contains('editing')) {
          retireScene();
          return inspect(visit, data.slot);
        }
        if (!checking || data?.checked !== checking) return;
        window.clearTimeout(updateTimer);
        const accepted = data.visible === checking;
        if (accepted) visit.root = checking;
        refused = accepted ? undefined : checking;
        checking = undefined;
        if (attaching) {
          attaching(accepted);
          attaching = undefined;
          return status();
        }
        const next = queued;
        queued = undefined;
        if (next && next.root !== visit.root) return update(next);
        if (pending) return status();
        const play = resume;
        resume = undefined;
        if (play && play.root !== visit.root) return void start(play.city, play.root, play.file);
        status(accepted || next ? '' : 'Change not shown. Stand still and retry, or use Play this draft for a new visit.');
        if (play) mode(true);
        return;
      }
      if (pending !== visit) return;
      if (data === 'unavailable' || data === 'closed') return stop('Could not start Solo. Check the viewer and retry.');
      if (data?.visible !== visit.root) return stop(visit.city === orchard ? 'Solo couldn’t open this Orchard Court draft.' :
        'This draft doesn’t match the installed city. Check the edition, colours and drawings.');
      discard(current);
      current = visit;
      visit.waterfront = visit.city === 'singapore' && data.waterfront === true;
      visit.scene = (visit.city === 'singapore' || visit.city === 'san-francisco') && !ports.length && data.scene === 1 &&
        typeof data.waterfront === 'boolean' && exact(data, 'visible', 'waterfront', 'scene');
      window.clearTimeout(updateTimer);
      visit.finish(true);
      pending = undefined;
      checking = queued = resume = undefined;
      visit.frame.className = 'active';
      stop();
      mode(true);
    };
    const {city, root, file} = visit;
    port.postMessage(city === orchard ? {court: 'us-orchard', root, file} : {city, root, file});
    visit.file = null;
  });
  // Unlike a city, the starter has neither an installed original nor in-place updates.
  function ready(city: string, root: string | null, file: Blob | null) {
    return city !== orchard || !building && !!root && file instanceof Blob;
  }
  function open(city: string, root: string | null = null, file: Blob | null = null) {
    if (!ready(city, root, file) || pending?.city === city && pending.root === root) return;
    if (pending) stop();
    if (city !== orchard && current?.city === city && root && file && (checking || current.root === null)) {
      resume = {city, root, file};
      if (checking === root) queued = undefined;
      else update(resume);
      return;
    }
    if (current?.city === city && current.root === root && !checking) { stop(); mode(true); return; }
    void start(city, root, file);
  }
  function start(city: string, root: string | null, file: Blob | null) {
    selection?.abort();
    stop();
    resume = undefined;
    const {promise, resolve} = Promise.withResolvers<boolean>();
    const frame = document.createElement('iframe');
    frame.title = placeName(city);
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox.add('allow-scripts', 'allow-same-origin');
    frame.src = origin + '/?solo=1';
    pending = {frame, city, root, file, finish: resolve};
    status();
    timeout = window.setTimeout(() => stop('Could not open the Solo preview. Check the viewer and retry.'), 60000);
    stage.append(frame);
    if (city === orchard) cancel.focus();
    return promise;
  }
  // Attach to this original walk or refuse. Never relocate the selected feature by restarting.
  function attach(city: string, root: string, file: Blob, signal: AbortSignal) {
    if (signal.aborted || signal !== selection?.signal || current?.city !== city || current.root !== null ||
        pending || checking || resume || !document.body.classList.contains('editing')) return false;
    const {promise, resolve} = Promise.withResolvers<boolean>();
    attaching = resolve;
    update({city, root, file});
    return promise;
  }
  // Project identity changes only after a corresponding playable revision exists.
  function admit(city: string, root: string, file: Blob) {
    if (!ready(city, root, file)) return Promise.resolve(false);
    if (current?.city === city && current.root === root && !checking && !pending) return true;
    return start(city, root, file);
  }
  function retry() {
    if (draft && current?.city === draft.city && !pending && !building) update(draft);
  }
  retryView.onclick = retry;
  function compiling(value: boolean) {
    building = value;
    if (building) retireScene();
    if (building && pending?.city === orchard) return stop();
    showComparison();
  }
  return {open, admit, attach, close, stop, update, comparison, retry, compiling, scene, focusReview, get city() { return current?.city; }};
}
