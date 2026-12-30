import {localAgent} from './assist.ts';
import {agentBrief} from './brief.ts';
import type {BuildResult} from './compile.ts';
import {directorySupported, pickDirectory, type LocalProject} from './directory.ts';
import {folderSaves} from './folder-saves.ts';
import {placeFinder} from './find.ts';
import {suggestionTarget} from './places.ts';
import {openGitHub, reviewLink, sameRevision, type Branch, type Pull} from './github.ts';
import {compareLayout, type Comparison} from './incoming.ts';
import {noteLimit, parseNote, type LayoutNote} from './note.ts';
import {revisionStatus} from './revision.ts';
import {prepareReview, reviewChanges, suggestion} from './review.ts';
import type {BuiltProject} from './replay.ts';
import {soloViewer} from './viewer.ts';
import {placeName, regions, repository, type Snapshot} from './sources.ts';

declare const __ASSIST__: string;
interface Project {snapshot: Snapshot; repository?: string; revision?: string; tree?: string; pull?: Pull; topic?: Branch}

type Offer = {city: string; region: Snapshot['region']; slot?: string; signal: AbortSignal};
export type FirstEdit = Offer & {request: AbortSignal};

export function cityFeature(city: string, slot?: string) {
  if (city === 'zurich') return {shape: false, path: 'districts/zurich/townscape.json',
    label: slot === 'lake' ? 'Lake Zürich water' : placeName(city), palette: '', paint: undefined};
  const bay = city === 'singapore';
  const shape = slot === (bay ? 'crest-lamp' : 'toll-canopy');
  const path = 'districts/' + city + (shape ? '/art/details.json' : '/city.json');
  const label = shape ? (bay ? 'Barrage lamps' : 'Canopy crown') :
    slot === 'teak' ? 'Promontory bench slats' : slot === 'tile' ? 'Promontory paving' :
    slot === 'red' ? 'Golden Gate toll canopy' : placeName(city);
  return {shape, path, label, palette: bay ? 'promontoryWalk' : 'gatePlaza',
    paint: bay ? 'tile' : city === 'san-francisco' ? 'red' : undefined};
}

export function projects(viewer: string, walks: {link: string; city: string; region: string}[], actions: {
  open: (snapshot: Snapshot, connect: () => void, options: {recover?: string; first?: FirstEdit; review?: Comparison}) => void;
  empty: () => boolean;
  unbuilt: () => File | undefined;
  reuse: (path: string, saved?: File) => void;
  edit: (city: string, slot?: string) => boolean;
  height: (path: string) => string | undefined;
  stageHeight: (path: string, selection: string, before: string, after: string) => boolean;
  hasDraft: () => boolean;
  dirty: () => boolean;
  busy: () => boolean;
}) {
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>('#' + id)!;
  const folder = el<HTMLButtonElement>('openDirectory'), remote = el<HTMLDetailsElement>('remote');
  const github = el<HTMLTextAreaElement>('github'), fetchButton = el<HTMLButtonElement>('openGithub');
  // Leave an overflow character so a long paste can't truncate to a valid note.
  github.maxLength = noteLimit + 1;
  github.labels[0].append(' or complete reviewer note');
  el('fetchHelp').prepend('A link opens the current revision. A whole note checks the commits, layout and build roots before opening. ');
  const ordinaryLabel = fetchButton.textContent;
  // Accept a copied link with one terminal newline, never a prefix of a note.
  const multiline = () => github.value.slice(0, -1).includes('\n');
  function labelOpen() {
    fetchButton.textContent = multiline() ? 'Check and open note' : ordinaryLabel;
    github.rows = multiline() ? 6 : 2;
  }
  const cancel = el<HTMLButtonElement>('cancelGithub'), name = el('projectName'), status = el('status');
  const play = el<HTMLButtonElement>('playDraft'), saves = el('saveSource'), review = el('reviewChanges');
  const panel = el('projects');
  const writes = folderSaves(saves, status, {
    busy: actions.busy, stop, unbuilt: actions.unbuilt, reuse: actions.reuse, saved: protectDraft,
    reopen: path => void open('folder', undefined, path),
  });
  // Request the browser's own confirmation only while leaving would lose work.
  // A cancelled navigation must not reset the draft or interrupt the walk.
  function warn(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = true;
  }
  function protectDraft() {
    if (actions.hasDraft() || writes.hasBackups) window.addEventListener('beforeunload', warn);
    else window.removeEventListener('beforeunload', warn);
  }
  for (const event of ['input', 'change']) el('editor').addEventListener(event, protectDraft);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="https:"]:not([target])')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = 'Opens in a new tab';
  }
  let brief: ReturnType<typeof agentBrief> | undefined, checking: AbortController | undefined;
  const agent = __ASSIST__ ? localAgent(__ASSIST__, message => {
    brief?.disconnected();
    status.textContent = message;
  }, refreshBase) : undefined;
  if (agent) panel.prepend(agent.disconnect);
  // Invalidate on actual selection and source changes, not keyboard focus changes.
  const withdraw = (event: Event) => {
    if (event.target instanceof Node && !brief?.panel.contains(event.target)) brief?.clear();
  };
  el('choices').addEventListener('input', withdraw);
  el('choices').addEventListener('change', withdraw);
  const citySource = document.createElement('button'), hint = document.createElement('p');
  const heading = el('projectTitle'), initialHeading = heading.textContent, access = el('access');
  citySource.id = 'openCitySource';
  citySource.type = 'button';
  hint.id = 'citySourceHelp';
  citySource.setAttribute('aria-describedby', heading.id + ' ' + hint.id);
  // A held Enter can follow focus from Edit to Open, or Preview to Share.
  for (const area of [el('play'), el('previewBar'), panel, el('editor'), review, saves]) area.addEventListener('keydown', event => {
    if (event.repeat && event.key === 'Enter' && event.target instanceof Element &&
        event.target.matches('button, summary')) event.preventDefault();
  });
  // Project entry and manual layout browsing have different replacement rules.
  // Keep each native file chooser bound to just one action.
  const readOnly = el<HTMLInputElement>('folder'), readLabel = readOnly.labels![0], files = el<HTMLInputElement>('files');
  const browse = readOnly.cloneNode() as HTMLInputElement;
  browse.id = 'browseFolder';
  const browseLabel = document.createElement('label');
  browseLabel.htmlFor = browse.id;
  browseLabel.className = 'action secondary';
  browseLabel.textContent = 'Browse layouts';
  readOnly.before(browse, browseLabel);
  const folders = folder.parentElement!;
  folders.append(readOnly, readLabel);
  const remoteTitle = remote.querySelector('summary')!, initialTitle = remoteTitle.textContent;
  let first: Offer | undefined, opener: HTMLElement | undefined, idea: HTMLDetailsElement | undefined;
  function dismiss() {
    first = undefined;
    panel.removeAttribute('data-walk');
    heading.textContent = initialHeading;
    remoteTitle.textContent = initialTitle;
    hint.remove();
    idea?.remove();
    idea = undefined;
    citySource.remove();
    remote.before(folders, access);
    remote.append(cancel);
    remote.after(name);
  }
  function offer(visit: Offer) {
    first = visit;
    const {city, slot, signal, region} = visit;
    const localOnly = city === 'zurich';
    panel.setAttribute('data-walk', '');
    heading.textContent = 'Edit ' + cityFeature(city, slot).label;
    remoteTitle.textContent = 'Open a different GitHub project';
    const start = slot ? 'Open the project to edit this detail without leaving your walk.' :
      'Select a ring on the walk or start with the ' + (city === 'singapore' ? 'paving.' : 'canopy paint.');
    hint.textContent = localOnly ? 'Open the local Swiss project to edit the lake in this walk.' :
      start + ' Public project: ' + region.repository.slice('https://github.com/'.length) + '. No sign-in.';
    citySource.textContent = 'Open ' + placeName(city) + ' from GitHub';
    citySource.hidden = localOnly;
    heading.after(hint, citySource, folders, name, access);
    const target = suggestionTarget(city, slot);
    if (target) {
      idea = suggestion(target);
      citySource.after(idea);
    }
    signal.addEventListener('abort', () => {
      if (first?.signal !== signal) return;
      stop();
      dismiss();
    }, {once: true});
    heading.scrollIntoView({block: 'start'});
    offerControl().focus();
  }
  function offerControl() {
    return !citySource.hidden ? citySource : !folder.hidden ? folder : readOnly.disabled ? files : readOnly;
  }
  function attaching() {
    cancel.hidden = true;
    name.textContent = 'Checking this project in your walk… Close view to stop.';
  }
  function offerFailed(message: string) {
    const target = opener;
    stop();
    name.textContent = message;
    (target ?? offerControl()).focus();
  }
  function cancelRemote() {
    if (opener === fetchButton) stopOpening();
  }
  const preview = soloViewer(viewer, cancelRemote, refreshBase, (city, slot, signal) => {
    cancelRemote();
    brief?.clear();
    // The same ring keeps its note, but supersedes any outstanding source chooser or read.
    if (signal && first?.signal === signal) {
      stop();
      first = {...first};
      return offerControl().focus();
    }
    if (actions.edit(city, slot)) return;
    if (pending || actions.busy()) return;
    if (signal && actions.empty()) {
      stop();
      const walk = walks.find(w => w.city === city)!;
      return offer({city, slot, signal, region: regions.find(r => r.id === walk.region)!});
    }
    if (city === 'orchard') {
      name.textContent = 'Open court.json or create a world to edit Orchard Court.';
      el('playOrchard').focus();
      return;
    }
    if (city === 'zurich') {
      name.textContent = 'Use a local Swiss project to edit this private edition.';
      if (!folder.hidden) folder.focus(); else el('folder').focus();
      return;
    }
    stop();
    remote.open = true;
    github.value = city === 'singapore' ? 'abird-ai/alaya-world-sg' : 'abird-ai/alaya-world-us';
    labelOpen();
    github.focus();
  });
  const palette = el<HTMLSelectElement>('palette'), slot = el<HTMLSelectElement>('slot');
  const colour = el<HTMLInputElement>('colour'), title = el('paintTitle'), help = el('paintHelp');
  const scope = document.createElement('span');
  scope.id = 'paintScope';
  const tools = el('tools'), paintButton = el<HTMLButtonElement>('editPaint'), shapeButton = el<HTMLButtonElement>('editShape');
  const source = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Edit JSON';
  el('sourceText').before(source);
  source.append(summary, el('drawings'), el('sourceText'));
  const replace = el('replace');
  replace.querySelector('summary')!.textContent = 'Edit project';
  replace.querySelector('summary')!.after(el('combineLabel'), el('editor'), el('history'));
  el('combineLabel').lastChild!.textContent = 'Keep edits to other files in the next build';
  // Keep the selected object ahead of the advanced file controls.
  const advanced = document.createElement('details');
  const more = document.createElement('summary');
  more.textContent = 'Other files and replacement options';
  const input = el('patch'), replacementLabel = input.nextElementSibling!;
  advanced.append(more, el('part').previousElementSibling!, el('part'), el('edit'),
    input, replacementLabel, el('undoFile'), el('temporary'));
  replace.append(advanced);
  el('choices').parentElement!.prepend(el('choices'), status, saves, play, el('saveOrchard'), el('result'));
  let orchard = false;
  function labelBuild() {
    const dirty = orchard && actions.dirty();
    play.textContent = dirty ? 'Play last build' : 'Play this draft';
    el('saveOrchard').textContent = dirty ? 'Save last build · court.json' : 'Save court.json';
  }
  el('editor').addEventListener('input', () => { if (orchard) labelBuild(); });
  const sync = () => {
    const paint = !el('paints').hidden;
    const lake = !el('lakeControls').hidden;
    const shape = !el('shapeControls').hidden;
    const bay = palette.value === 'promontoryWalk', plaza = palette.value === 'gatePlaza';
    paintButton.ariaPressed = String(paint && (bay || plaza));
    shapeButton.ariaPressed = String(shape);
    const visit = el<HTMLButtonElement>('visitFeature');
    visit.hidden = !(paint && bay || shape && el<HTMLSelectElement>('drawing').value === 'crest-lamp');
    visit.value = shape ? 'marina-barrage' : 'promontory';
    visit.textContent = shape ? 'Visit Marina Barrage' : 'Visit the Promontory';
    if (!paint && !lake && !shape) source.open = true;
    title.hidden = help.hidden = !paint && !orchard;
    if (paint) colour.setAttribute('aria-describedby', help.id); else colour.removeAttribute('aria-describedby');
    const effect = brief?.sync();
    scope.textContent = effect ?? '';
    if (orchard) {
      title.textContent = 'Orchard Court';
      if (brief) brief.panel.hidden = !effect;
      help.replaceChildren(scope, ' Build the edit, then choose Play this draft to start a new walk.');
      el('apply').textContent = 'Build edit';
      return;
    }
    title.textContent = bay ? slot.value === 'tile' ? 'Promontory paving' : ['teak', 'cedar', 'back'].includes(slot.value) ?
      'Promontory benches' : 'Promontory walk' : plaza ? 'Golden Gate toll plaza' : 'Shared paint';
    help.replaceChildren(scope, bay || plaza ? ' Choose a colour and apply it to see the change.' : ' Open a new preview for this colour.');
    el('apply').textContent = paint || lake ? 'Apply colour' : shape ? 'Apply shape' : 'Build edit';
  };
  palette.addEventListener('change', sync);
  slot.addEventListener('change', sync);
  el('drawing').addEventListener('change', sync);
  el('source').addEventListener('input', sync);
  new MutationObserver(() => {
    if (el('editor').hidden) { source.open = false; advanced.open = true; }
    else { advanced.open = source.open = false; sync(); }
  }).observe(el('editor'), {attributes: true, attributeFilter: ['hidden']});
  advanced.open = true;
  document.body.classList.add('workspace');
  document.querySelector('h1')!.textContent = 'Walk in. Make a change.';
  document.querySelector('.heading p:not(.kicker)')!.textContent = 'Explore in Solo. Your edits stay private until you share them.';
  const finder = placeFinder(walks.map(walk => walk.city), (city, slot, button) => {
    if (actions.busy() || !actions.empty()) return;
    if (city === 'orchard') return el<HTMLButtonElement>('playOrchard').click();
    stop();
    preview.find(city, slot, button);
  });
  el('garden').before(finder.panel);
  el('title').textContent = 'Other ways to open';
  el('sample').parentElement!.hidden = true;
  el('playHelp').textContent = 'No files needed. Choose Edit on the walk to open the matching project.';
  for (const {link, city} of walks) {
    const old = document.querySelector(link)!, button = document.createElement('button');
    button.id = old.id;
    button.type = 'button';
    button.className = 'action';
    button.append(...old.childNodes);
    button.firstChild!.textContent = button.firstChild!.textContent!.replace(' ↗', '');
    button.onclick = () => { stop(); preview.open(city); };
    old.replaceWith(button);
  }
  panel.hidden = false;
  folder.hidden = !directorySupported();
  browseLabel.hidden = readLabel.hidden = !('webkitdirectory' in readOnly);
  readLabel.textContent = 'Open read-only folder';
  if (!folder.hidden) readLabel.classList.add('secondary');
  readOnly.setAttribute('aria-describedby', access.id);
  access.textContent = folder.hidden && readLabel.hidden ? 'No folder picker here. Use Open files or a public repository.' :
    'Choose the folder containing region.json, not the file. A matching city opens in Solo. ' +
    (readLabel.hidden ? '' : 'Read-only edits are downloads. Files stay here even if the picker says “upload”. ') +
    (folder.hidden ? '' : 'Build asks before writing one file, even if the browser grants access to the whole folder.');
  el('help').textContent = (readLabel.hidden ? '' : 'Browse a folder to choose a layout without starting a walk. ') +
    'Use Open files for city.json or court.json and its companions. Nothing is uploaded.';
  el('temporary').textContent = 'Undo changes the draft, not the folder. Review any differences before replacing a saved file.';

  let local: LocalProject | undefined, project: Project | undefined;
  let pending: {request: AbortController; note?: LayoutNote} | undefined;
  let revisionCheck: AbortController | undefined, info: ReturnType<typeof revisionStatus> | undefined;
  let author: ReturnType<typeof reviewChanges> | undefined;
  const revision = () => project?.pull ?? project?.topic;
  function invalidateLink(input: string, observed?: Pull | Branch) {
    // A malformed note can still identify which previous check to retire. Never open a prefix.
    const url = input.split('\n', 1)[0].replace(/\/$/, '');
    const previous = revision();
    if (previous && reviewLink(previous) === url && (!observed || !sameRevision(previous, observed))) info?.invalidate();
    author?.invalidateLink(url, observed);
  }
  function refreshBase() {
    const comparison = info?.comparison;
    if (!comparison) return;
    const {button, help, base, head, visits, feature} = comparison;
    const dirty = actions.dirty();
    if (dirty) preview.stopLaunch(button);
    const reason = agent?.busy ? 'Finish or stop the assistant request first.' :
      pending || info?.busy || actions.busy() ? 'Wait for the current check to finish.' :
      dirty ? 'Finish your unbuilt edit first.' : preview.baseUnavailable(base.city, head);
    const launch = !preview.city;
    button.disabled = !!reason;
    for (const visit of visits) {
      visit.hidden = !preview.waterfront || preview.city !== base.city;
      visit.disabled = !!reason;
    }
    const hint = reason || (launch ? 'Then choose Review to compare both versions in your walk.' :
      visits.length === 2 ? 'Visit either place and wait for arrival. Both changes switch together. Return to the proposal before travelling again.' :
      visits.length ? 'Wait until you arrive to compare the lamps. Return to the proposal to keep working.' :
      'Compare here without editing. Return to the proposal to keep working.');
    if (help.textContent !== hint) help.textContent = hint;
    const id = launch ? 'playProposal' : 'showBase';
    if (button.id === id) return;
    button.id = id;
    button.textContent = launch ? 'Play proposal' : 'Show upstream ' + feature;
    function ready() {
      refreshBase();
      return !button.disabled && button.id === id && info?.comparison === comparison;
    }
    for (const visit of visits) visit.onclick = () => {
      if (ready() && !visit.hidden) preview.visitSite(visit.value);
    };
    button.onclick = () => {
      if (!ready()) return;
      if (launch) stop();
      else comparison.change.scrollIntoView({block: 'nearest'});
      preview.showBase(base, head, button);
    };
  }
  for (const event of ['input', 'change']) el('choices').addEventListener(event, refreshBase);
  const submit = el('submit'), submitTitle = submit.querySelector('summary')!;
  const patchLink = el('sourcePatch'), defaultTitle = 'Prepare for review', saveTitle = patchLink.textContent;
  submitTitle.textContent = defaultTitle;
  prepareReview(el('patchHelp'), review);
  function connect(next?: Project, note?: LayoutNote, review?: Comparison) {
    // Revision checks belong to the project, not to any one successful edit.
    revisionCheck?.abort();
    revisionCheck = undefined;
    info = undefined;
    if (first) dismiss();
    project = next;
    const pull = next?.pull, source = revision();
    submitTitle.textContent = pull ? `Review your edits to PR #${pull.number}` : source ? 'Review your branch edits' : defaultTitle;
    patchLink.textContent = source ? 'Save follow-up patch' : saveTitle;
    submit.querySelector(':scope > p')!.toggleAttribute('hidden', !!source);
    el('compare').hidden = !!source;
    if (!source || !next?.tree) return;
    revisionCheck = new AbortController();
    const {signal} = revisionCheck;
    info = revisionStatus(source, next.snapshot, next.tree, signal, refreshBase, preview.stopLaunch, note, review);
    const {panel} = info;
    name.after(panel);
    refreshBase();
    const base = document.createElement('p'), pin = document.createElement('code');
    pin.textContent = 'head' in source ? source.head : source.revision;
    base.append(pull ? `Only your edits since PR #${pull.number}, not the PR itself. Apply to this exact head, not the upstream base: ` :
      'Only your edits, not earlier branch commits. Apply to this exact revision: ', pin);
    patchLink.before(base);
    signal.addEventListener('abort', () => { panel.remove(); base.remove(); }, {once: true});
  }
  function label() {
    if (!project) return '';
    if (!project.repository) return (local ? 'Local folder · ' : 'Read-only folder · ') + project.snapshot.region.name;
    if (project.pull) return `${project.snapshot.region.name} · PR #${project.pull.number}`;
    if (project.topic) return `${project.snapshot.region.name} · ${project.topic.branch}`;
    return project.repository + ' @ ' + project.revision;
  }
  function stop() {
    brief?.clear();
    stopOpening();
  }
  function stopOpening() {
    const restore = opener === fetchButton && document.activeElement === cancel;
    pending?.request.abort();
    pending = undefined;
    opener = undefined;
    if ('webkitdirectory' in readOnly) readOnly.disabled = false;
    folder.disabled = fetchButton.disabled = citySource.disabled = false;
    cancel.hidden = true;
    if (restore) fetchButton.focus();
    name.textContent = label();
    refreshBase();
  }
  function clear() {
    stop();
    agent?.close();
    writes.connect();
    connect();
    local = undefined;
    github.value = name.textContent = '';
    labelOpen();
    remote.open = false;
  }
  async function open(source: 'folder' | 'github' | FileList, visit?: Offer, recover?: string) {
    if (pending || actions.busy() || (recover && !local) || visit?.signal.aborted) return;
    const disk = source !== 'github', input = github.value;
    let note: LayoutNote | undefined;
    if (!disk && !visit && multiline()) {
      try { note = parseNote(input); }
      catch (error) {
        invalidateLink(input);
        name.textContent = (error instanceof Error ? error.message : 'Invalid reviewer note.') + ' ' + label();
        return;
      }
      preview.stopLaunch();
    } else {
      preview.stop();
      brief?.clear();
    }
    const request = new AbortController();
    pending = {request, note};
    refreshBase();
    opener = disk ? source === 'folder' ? folder : readOnly : visit ? citySource : fetchButton;
    readOnly.disabled = true;
    if (visit) name.before(cancel);
    cancel.hidden = disk && !visit;
    folder.disabled = fetchButton.disabled = citySource.disabled = true;
    name.textContent = disk ? 'Reading the folder…' : 'Opening public source from GitHub…';
    if ((visit && !disk) || note) cancel.focus();
    function current() {
      if (pending?.request !== request) return false;
      if (disk || visit || input === github.value && remote.open) return true;
      stopOpening();
      labelOpen();
      return false;
    }
    try {
      if (note) name.textContent = 'Checking the shared revision on GitHub…';
      const next: Project | LocalProject = recover ? await local!.reopen() : source === 'folder' ? await pickDirectory() :
        source === 'github' ? await openGitHub(visit?.region.repository ?? note?.url ?? input.replace(/\n$/, ''), request.signal, note) :
        {snapshot: await repository(source)};
      if (!current()) return;
      let review: Comparison | undefined;
      const {pull, topic, tree}: Project = next;
      const observed = pull ?? topic;
      if (note) {
        if (!observed || !tree) throw Error('Expected a branch or pull request for this note.');
        name.textContent = 'Comparing both public builds with the shared note…';
        review = await compareLayout(observed, next.snapshot, tree, request.signal, note);
        if (!current()) return;
      }
      if (observed) invalidateLink(input, observed);
      if (visit) {
        name.textContent = 'Checking ' + placeName(visit.city) + '…';
        cancel.hidden = false;
        cancel.focus();
      } else stopOpening();
      actions.open(next.snapshot, () => {
        if (visit) stop();
        agent?.close();
        connect(next, note, review);
        local = 'save' in next ? next : undefined;
        writes.connect(local);
        name.textContent = label();
        remote.open = false;
      }, {recover, review, first: visit && {...visit, slot: visit.slot ?? cityFeature(visit.city).paint, request: request.signal}});
    } catch (error) {
      if (!current()) return;
      const cancelled = error instanceof DOMException && error.name === 'AbortError';
      const message = error instanceof Error ? error.message : 'Could not open this project.';
      if (visit) return offerFailed(cancelled ? 'Folder selection cancelled.' : message);
      if (!cancelled && !disk) invalidateLink(input);
      stopOpening();
      if (recover) status.textContent = (cancelled ? 'Reopen cancelled.' : message) + ' Your draft is unchanged.';
      else if (!cancelled) name.textContent = message + ' ' + label();
    }
  }
  // A native picker may outlive the walk or selection that opened it.
  let picking: {visit?: Offer} | undefined;
  readOnly.onclick = () => { picking = {visit: first}; };
  readOnly.oncancel = () => { picking = undefined; };
  readOnly.onchange = () => {
    const current = !picking || picking.visit === first;
    picking = undefined;
    if (current && !readOnly.disabled && readOnly.files?.length) void open(readOnly.files, first);
    readOnly.value = '';
  };
  citySource.onclick = () => { if (first && !citySource.hidden) void open('github', first); };
  folder.onclick = () => void open('folder', first);
  fetchButton.onclick = () => void open('github');
  github.oninput = () => {
    cancelRemote();
    labelOpen();
  };
  github.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.shiftKey || multiline()) return;
    e.preventDefault();
    if (!e.repeat && github.value.trim()) fetchButton.click();
  };
  remote.ontoggle = () => { if (!remote.open) cancelRemote(); };
  cancel.onclick = () => {
    const target = opener;
    stopOpening();
    target?.focus();
  };

  function retire() {
    writes.retire();
    checking?.abort();
    checking = author = undefined;
    review.replaceChildren();
    brief?.clear();
    brief?.panel.remove();
    brief = undefined;
    play.hidden = true;
    play.onclick = paintButton.onclick = shapeButton.onclick = null;
    tools.hidden = true;
    orchard = false;
    labelBuild();
    preview.comparison();
    preview.stop();
  }
  function show(context: BuiltProject, built: BuildResult, originals: Map<string, string>, bundle?: Blob) {
    const {region, district, root} = context;
    const {patch, sources: edits, used, mounted, highlights} = built;
    if (bundle) {
      play.hidden = false;
      play.onclick = () => { stop(); preview.open(district, root, bundle); };
      orchard = context.kind === 'court' && district === 'orchard';
      if (orchard) labelBuild();
      el('next').textContent = orchard ?
        'Fictional layout · local metres · MIT. Save court.json and use Open files to play it here again.' :
        'Play this draft without saving a package. Other paints and drawings need a new visit.';
      if (mounted && originals.has('districts/' + district + '/art/details.json')) {
        const bay = district === 'singapore';
        tools.hidden = false;
        paintButton.textContent = bay ? 'Promontory paint' : 'Plaza paint';
        shapeButton.textContent = bay ? 'Barrage lamps' : 'Canopy crown';
        const edit = (key: string) => {
          if (actions.busy()) return;
          brief?.clear();
          actions.edit(district, key);
        };
        paintButton.onclick = () => edit(cityFeature(district).paint!);
        shapeButton.onclick = () => edit(bay ? 'crest-lamp' : 'toll-canopy');
      }
    }
    // A checked note can still fail Solo admission. Keep receiving for the unchanged
    // prompt until replacement commits; sharing and staging still require idle controls.
    brief = agentBrief(() => {
      const path = el<HTMLSelectElement>('part').value;
      if (!originals.has(path) || used.size && !used.has(path)) return;
      const paint = !el('paints').hidden;
      const selection = paint ? palette.value + '.' + slot.value :
        !el('drawings').hidden ? el<HTMLSelectElement>('drawing').value : undefined;
      const height = mounted && !paint ? actions.height(path) : undefined;
      return {region, district, root, path, selection, colour: paint ? colour.value : undefined, height, orchard};
    }, receiving => (!pending || !!pending.note) && !actions.dirty() && (receiving || !actions.busy()), next => {
      colour.value = next;
      colour.dispatchEvent(new Event('input', {bubbles: true}));
      colour.focus();
    }, actions.stageHeight, agent, () => {
      if (bundle && el<HTMLSelectElement>('part').value === 'districts/' + district + '/city.json')
        return preview.scene(district, root);
    });
    el('editor').append(brief.panel);
    if (!el('editor').hidden) sync();
    if (orchard) return;
    writes.show(originals, built);
    if (revision()) submit.hidden = !patch.size;
    if (!patch.size) return;
    // Freeze only the byte pairs that contributed a hunk to this exact patch.
    const changes = new Map(context.paths.map(path => [path, {before: originals.get(path)!, after: edits.get(path)!}]));
    checking = new AbortController();
    author = reviewChanges({...context, inputs: used, changes, patch, highlights,
      heightPath: built.heightPath, paintPath: built.paintPath, signal: checking.signal,
      repository: project?.repository, revision: project?.revision, tree: project?.tree, source: revision()});
    review.append(author.panel);
  }
  return {clear, stop, retire, show, preview, sync, browse, finder, attaching, offerFailed, protectDraft, edit: actions.edit,
    get offering() { return !!first; },
    get saving() { return writes.saving; },
    get saves() { return local?.saves; },
    get hasBackups() { return writes.hasBackups; },
    get source() { return revision(); }};
}
