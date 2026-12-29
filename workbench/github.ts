import {z} from 'zod';
import {matchRegion, sourceLimit} from '../src/source.ts';
import {folderIndex, sourcePath} from './folder.ts';
import {boundedBytes} from './response.ts';
import {regions, repository, type Snapshot} from './sources.ts';

const site = 'https://github.com/', api = 'https://api.github.com/repos/';
const sourceBudget = 4 * 1024 * 1024, treeLimit = 20000;
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

function project(input: string) {
  const path = input.trim().replace(/^(?:https:\/\/)?github\.com\//i, '');
  const match = /^([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})(?:(?:@|\/(?:tree|commit)\/)([a-f0-9]{40}))?\/?$/i.exec(path);
  const name = match?.[1].replace(/\.git$/i, '');
  if (!name || /\/\.{0,2}$/.test(name))
    throw Error('Enter owner/repo or a public https://github.com/owner/repo URL. Use a full commit SHA for a revision.');
  return {name, pin: match?.[2]?.toLowerCase()};
}

function unpinned(input: string) {
  const {name, pin} = project(input);
  if (pin || input !== site + name) throw Error('Expected an unpinned https://github.com/owner/repo URL.');
  return name;
}

async function read(url: string, limit: number, signal: AbortSignal) {
  signal.throwIfAborted();
  const response = await fetch(url, {signal, mode: 'cors', credentials: 'omit', redirect: 'error',
    cache: 'no-store', referrerPolicy: 'no-referrer'});
  signal.throwIfAborted();
  if (response.redirected || (response.url && response.url !== url)) throw Error('Use the current repository URL, not a redirect.');
  if (response.status === 403 || response.status === 429)
    throw Error('GitHub denied access or reached its rate limit. Try later or open a local folder.');
  if (response.status === 401 || response.status === 404 || response.status === 422)
    throw Error('Repository or revision not found. For private repositories, open a local folder.');
  if (response.status !== 200 || !response.body) throw Error(`GitHub could not supply the source (HTTP ${response.status}).`);
  return boundedBytes(response.body, limit, signal, 'GitHub response exceeds the expected size.');
}

async function metadata(url: string, limit: number, signal: AbortSignal): Promise<unknown> {
  const bytes = await read(url, limit, signal);
  try { return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)); }
  catch (cause) { throw Error('Invalid GitHub metadata. Try again or open a local folder.', {cause}); }
}

// List one commit without a diff. Omitting sha selects the repository's default branch.
async function commit(name: string, ref: string | undefined, signal: AbortSignal) {
  const url = new URL(api + name + '/commits?per_page=1');
  if (ref !== undefined) url.searchParams.set('sha', ref);
  const commits = await metadata(url.href, sourceLimit, signal);
  const head = Array.isArray(commits) && commits.length === 1 ? commits[0] : undefined;
  const revision = head?.sha, root = head?.commit?.tree?.sha;
  if (!sha(revision) || !sha(root) || (sha(ref) && revision !== ref)) throw Error('Could not verify the requested GitHub revision.');
  return {revision, root};
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

type TreeEntry = {sha: string; mode: string} & ({type: 'blob'; size: number} | {type: 'tree' | 'commit'});
const regional = (path: string) => path === 'region.json' || sourcePath.test(path);

async function tree(name: string, root: string, signal: AbortSignal) {
  const data = await metadata(api + name + '/git/trees/' + root + '?recursive=1', 8 * 1024 * 1024, signal);
  if (!record(data) || data.sha !== root || data.truncated !== false || !Array.isArray(data.tree))
    throw Error('GitHub returned a truncated or invalid tree. Open a local folder instead.');
  if (data.tree.length > treeLimit) throw Error('GitHub tree exceeds 20,000 entries. Open a smaller repository.');
  const entries = new Map<string, TreeEntry>();
  for (const item of data.tree) {
    if (typeof item?.path !== 'string' || !item.path || !sha(item.sha)) throw Error('Invalid GitHub tree entry.');
    const {path, type, mode, size} = item;
    if (entries.has(path)) throw Error('Duplicate path in the GitHub tree.');
    if (regional(path) && (type !== 'blob' || mode !== '100644'))
      throw Error('Expected a regular, non-executable source file: ' + path);
    if (!(type === 'tree' && mode === '040000' || type === 'commit' && mode === '160000' ||
        type === 'blob' && ['100644', '100755', '120000'].includes(mode) && Number.isSafeInteger(size) && size >= 0))
      throw Error('Invalid GitHub file type or size.');
    entries.set(path, item);
  }
  return entries;
}

async function raw(name: string, revision: string, path: string, size: number, signal: AbortSignal) {
  const bytes = await read(`https://raw.githubusercontent.com/${name}/${revision}/${path}`, size, signal);
  if (bytes.length !== size) throw Error('Incomplete GitHub source: ' + path);
  return bytes;
}

async function download<T>(batch: T[], load: (item: T) => Promise<void>) {
  const queue = batch.values();
  async function worker() {
    for (const item of queue) await load(item);
  }
  await Promise.all(Array.from({length: Math.min(6, batch.length)}, worker));
}

function file(path: string, bytes: Uint8Array<ArrayBuffer>) {
  const source = new File([bytes], path.split('/').pop()!);
  Object.defineProperty(source, 'webkitRelativePath', {value: 'root/' + path});
  return source as File & {webkitRelativePath: string};
}

function sourceReader(name: string, revision: string, entries: ReadonlyMap<string, TreeEntry>, signal: AbortSignal,
  reuse?: ReadonlyMap<string, File>, remaining = sourceBudget) {
  const files: {webkitRelativePath: string; size: number}[] = [];
  for (const [path, entry] of entries) {
    if (entry.type === 'blob' && regional(path)) files.push({webkitRelativePath: 'root/' + path, size: entry.size});
  }
  if (!files.length) throw Error('Choose a regional repository with region.json at the root.');
  const {index, districts} = folderIndex(files);
  const inputs = new Map<string, Uint8Array<ArrayBuffer>>();
  async function load(paths: Iterable<string>) {
    const batch = Array.from(paths, path => {
      const entry = index.get(path);
      if (!entry) throw Error('Missing GitHub source: ' + path);
      if (entry.size > sourceLimit) throw Error('Source exceeds 64 KiB: ' + path);
      if ((remaining -= entry.size) < 0) throw Error('Source exceeds 4 MiB. Open a local folder instead.');
      return {path, size: entry.size};
    });
    await download(batch, async ({path, size}) => {
      const known = reuse?.get(path);
      if (known && known.size !== size) throw Error('The opened source size differs: ' + path);
      inputs.set(path, known ? new Uint8Array(await known.arrayBuffer()) : await raw(name, revision, path, size, signal));
    });
  }
  return {districts, inputs, load};
}

async function openSource(name: string, pin: string | undefined, signal: AbortSignal, expectedTree?: string) {
  const {revision, root} = await commit(name, pin, signal);
  if (expectedTree !== undefined && root !== expectedTree) throw Error('The GitHub source tree differs from the one originally opened.');
  const {districts, inputs, load} = sourceReader(name, revision, await tree(name, root, signal), signal);
  await load(['region.json']);
  const snapshot = await repository([file('region.json', inputs.get('region.json')!)]);
  signal.throwIfAborted();
  snapshot.districts = districts;
  return {snapshot, revision, root, inputs, load};
}

async function resolveSources(unresolved: Snapshot['districts'], {inputs, load}: Pick<ReturnType<typeof sourceReader>, 'inputs' | 'load'>,
  signal: AbortSignal) {
  // Disable Zod's eval probe before initializing the bundled resolver's schemas.
  if ('document' in globalThis) z.config({jitless: true});
  const {regionalSource} = await import('../src/regional.ts');
  // The resolver constructs every path. Collect missing inputs with empty
  // records, then replay with real bytes before accepting a district.
  const empty = new TextEncoder().encode('{}');
  while (unresolved.length) {
    signal.throwIfAborted();
    const pending = new Set<string>();
    let waiting = false, budget = sourceBudget;
    const source = regionalSource(path => {
      const bytes = inputs.get(path);
      if (!bytes) {
        waiting = true;
        pending.add(path);
        return empty;
      }
      if ((budget -= bytes.length) < 0) throw Error('Too many repeated source reads.');
      return bytes;
    });
    unresolved = unresolved.filter(({district, kind}) => {
      waiting = false;
      try { source[kind](district); }
      catch (error) {
        if (budget < 0) throw Error('Source reads exceed 4 MiB. Open a local folder instead.');
        if (!waiting) throw error;
      }
      return waiting;
    });
    await load(pending);
  }
  signal.throwIfAborted();
}

async function open(name: string, pin: string | undefined, signal: AbortSignal, upstream?: string) {
  const reader = await openSource(name, pin, signal);
  const {snapshot, revision, root, inputs} = reader;
  if (upstream !== undefined && snapshot.region.repository !== upstream)
    throw Error('The project source does not match the registered upstream.');
  await resolveSources(snapshot.districts, reader, signal);
  for (const [path, bytes] of inputs) if (path !== 'region.json') snapshot.index.set(path, file(path, bytes));
  signal.throwIfAborted();
  return {snapshot, revision, tree: root, repository: site + name};
}

async function withDeadline<T>(signal: AbortSignal, run: (active: AbortSignal) => Promise<T>) {
  const stop = new AbortController(), timeout = AbortSignal.timeout(60000);
  try { return await run(AbortSignal.any([signal, timeout, stop.signal])); }
  catch (cause) {
    stop.abort(); // Cancel sibling reads on the first failure.
    signal.throwIfAborted();
    if (timeout.aborted) throw Error('GitHub timed out. Try again or open a local folder.', {cause});
    if (cause instanceof TypeError)
      throw Error('Could not read GitHub. Check your connection and the current public URL, or open a local folder.', {cause});
    throw cause;
  }
}

// Match the original spelling, before any trimming or URL normalization.
function reviewAddress(input: string): Pick<Pull, 'upstream' | 'number'> | Pick<Branch, 'repository' | 'branch'> | undefined {
  const match = /^(https:\/\/github\.com\/[^/]+\/[^/]+)\/pull\/([1-9]\d{0,15})\/?$/.exec(input);
  if (match) return {upstream: match[1], number: Number(match[2])};
  const link = /^(https:\/\/github\.com\/[^/]+\/[^/]+)\/tree\/(.+?)\/?$/.exec(input);
  if (link && topicBranch(link[2])) return {repository: link[1], branch: link[2]};
}

export function reviewTarget(url: string) {
  const target = reviewAddress(url);
  if (!target || url.endsWith('/')) return;
  if ('number' in target) return positive(target.number) ? 'pull' : undefined;
  try { unpinned(target.repository); } catch { return; }
  return 'branch';
}

interface ExpectedRevision {head: string; base: string; upstream: string}
const baseChanged = 'Upstream base changed since this note. Ask for a new note.';
function checkRevision(expected: ExpectedRevision | undefined, head: string, base?: string) {
  if (!expected) return;
  if (head !== expected.head) throw Error('Proposal head changed since this note. Ask for a new note.');
  if (base !== undefined && base !== expected.base) throw Error(baseChanged);
}

export async function openGitHub(input: string, signal: AbortSignal, expected?: ExpectedRevision): Promise<{
  snapshot: Snapshot; revision: string; tree: string; repository: string; pull?: Pull; topic?: Branch;
}> {
  signal.throwIfAborted();
  const target = reviewAddress(input);
  if (target && 'number' in target) return withDeadline(signal, async active => {
    const pull = await readPull(target, active);
    if (pull === 'closed') throw Error('This pull request is closed or merged.');
    if (pull === 'retargeted') throw Error('Choose a pull request targeting the registered upstream’s main branch.');
    checkRevision(expected, pull.head, pull.base);
    const result = await open(unpinned(pull.repository), pull.head, active, pull.upstream);
    if (await pullStatus(pull, active) !== 'unchanged')
      throw Error('The pull request or a branch changed while opening. Open the pull request again.');
    return {...result, pull};
  });
  if (target) {
    const {repository, branch} = target, name = unpinned(repository);
    return withDeadline(signal, async active => {
      const revision = await branchHead(name, branch, active);
      checkRevision(expected, revision);
      const result = await open(name, revision, active, expected?.upstream);
      if (await branchHead(name, branch, active) !== revision)
        throw Error('The GitHub branch moved while opening. Open the branch again.');
      active.throwIfAborted();
      return {...result, topic: {repository, branch, revision}};
    });
  }
  if (expected) throw Error('Expected a public branch or pull request for this note.');
  const {name, pin} = project(input);
  return withDeadline(signal, active => open(name, pin, active));
}

export async function githubHead(repository: string, branch: string | undefined, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  const name = unpinned(repository);
  if (branch !== undefined && branch !== 'main') throw Error('Expected main or the default GitHub branch.');
  const {revision} = await withDeadline(signal, active => commit(name, branch, active));
  return revision;
}

async function checkRepository(name: string, upstream: string, signal: AbortSignal) {
  const data = await metadata(api + name, sourceLimit, signal);
  if (!record(data) || data.full_name !== name || data.private !== false ||
      typeof data.default_branch !== 'string' || !data.default_branch.trim())
    throw Error('Use the exact URL of a public GitHub repository.');
  if (name !== upstream && (data.fork !== true || !record(data.parent) || data.parent.full_name !== upstream))
    throw Error('Choose the upstream repository or a direct public fork of it.');
  return data.default_branch;
}

async function branchHead(name: string, branch: string, signal: AbortSignal) {
  const data = await metadata(api + name + '/git/ref/heads/' + branch, sourceLimit, signal);
  if (!record(data) || data.ref !== 'refs/heads/' + branch || !record(data.object) ||
      data.object.type !== 'commit' || !sha(data.object.sha))
    throw Error('Could not verify the GitHub branch: ' + branch);
  return data.object.sha;
}

const simpleBranch = (value: unknown): value is string => typeof value === 'string' && value.length <= 100 &&
  /^[\w-]+(?:[./][\w-]+)*$/.test(value) && !value.startsWith('-') && value !== 'HEAD' && !/\.lock(?:\/|$)/.test(value);
// Leave full SHA pins to project(), which also rejects paths below them.
const topicBranch = (value: unknown): value is string => simpleBranch(value) &&
  !value.startsWith('HEAD/') && !/^[a-f0-9]{40}(?:\/|$)/i.test(value);

export interface Branch {
  repository: string; branch: string; revision: string;
}

function pinnedBranch({repository, branch, revision}: Branch) {
  if (!topicBranch(branch) || !sha(revision)) throw Error('Expected the original pinned GitHub branch.');
  return {repository, branch, revision};
}

export async function checkBranch(topic: Branch, signal: AbortSignal): Promise<'unchanged' | 'amended'> {
  signal.throwIfAborted();
  const {repository, branch, revision} = pinnedBranch(topic), name = unpinned(repository);
  const head = await withDeadline(signal, active => branchHead(name, branch, active));
  signal.throwIfAborted();
  return head === revision ? 'unchanged' : 'amended';
}

export interface Pull {
  url: string; number: number; id: number;
  upstream: string; upstreamId: number; repository: string; repositoryId: number;
  branch: string; base: string; head: string;
}

// Only emit links the public project reader will reopen as the same kind of review.
export function reviewLink(source: Pull | Pick<Branch, 'repository' | 'branch'>) {
  if ('number' in source) return source.url;
  if (topicBranch(source.branch)) return source.repository + '/tree/' + source.branch;
}

type PullStatus = 'unchanged' | 'amended' | 'base-moved' | 'both-moved' | 'closed' | 'retargeted';
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

function pullRef(value: unknown) {
  if (!record(value) || typeof value.ref !== 'string' || !value.ref || !sha(value.sha) || !record(value.repo) ||
      value.repo.private !== false || !positive(value.repo.id) || typeof value.repo.full_name !== 'string')
    throw Error('Expected a public pull request with both repositories, branches and full commit IDs.');
  return {name: unpinned(site + value.repo.full_name), id: value.repo.id, branch: value.ref, sha: value.sha};
}

async function readPull(target: Pick<Pull, 'upstream' | 'number'> | Pull,
  signal: AbortSignal): Promise<Pull | 'closed' | 'retargeted'> {
  const {upstream, number} = target;
  if (!positive(number) || !regions.some(region => region.repository === upstream && region.branch === 'main'))
    throw Error('Use the exact pull request URL of a registered upstream repository.');
  const data = await metadata(`${api}${unpinned(upstream)}/pulls/${number}`, 256 * 1024, signal);
  if (!record(data) || data.number !== number || !positive(data.id) || typeof data.merged !== 'boolean' ||
      (data.state !== 'open' && data.state !== 'closed'))
    throw Error('Could not verify the GitHub pull request.');
  const base = pullRef(data.base);
  // A closed PR may outlive its fork. Never follow a different target or source.
  if (site + base.name !== upstream || ('id' in target &&
      (data.id !== target.id || base.id !== target.upstreamId))) return 'retargeted';
  if (data.state === 'closed' || data.merged || data.merged_at != null) return 'closed';
  if (base.branch !== 'main') return 'retargeted';

  const head = pullRef(data.head), repository = site + head.name;
  if ('id' in target && (head.id !== target.repositoryId || repository !== target.repository ||
      head.branch !== target.branch)) return 'retargeted';
  if (!simpleBranch(head.branch)) throw Error('Unsupported pull request branch name.');
  if (head.name === base.name) {
    if (head.id !== base.id || head.branch === base.branch) throw Error('Invalid pull request source on upstream.');
  } else {
    if (head.id === base.id || head.name.toLowerCase() === base.name.toLowerCase())
      throw Error('Inconsistent pull request repository identity.');
    const fork = await metadata(api + head.name, sourceLimit, signal);
    if (!record(fork) || fork.full_name !== head.name || fork.id !== head.id || fork.private !== false ||
        fork.fork !== true || !record(fork.parent) || fork.parent.full_name !== base.name || fork.parent.id !== base.id ||
        (fork.parent.private !== undefined && fork.parent.private !== false))
      throw Error('Expected a direct public fork of the registered upstream.');
  }
  return {url: `${upstream}/pull/${number}`, number, id: data.id, upstream, upstreamId: base.id,
    repository, repositoryId: head.id, branch: head.branch, base: base.sha, head: head.sha};
}

async function pullStatus(pull: Pull, signal: AbortSignal): Promise<PullStatus> {
  const current = await readPull(pull, signal);
  signal.throwIfAborted();
  if (typeof current === 'string') return current;
  const [head, base] = await Promise.all([
    branchHead(unpinned(current.repository), current.branch, signal),
    branchHead(unpinned(current.upstream), 'main', signal),
  ]);
  signal.throwIfAborted();
  // Either observation can lead the other while GitHub updates the PR.
  const amended = current.head !== pull.head || head !== pull.head;
  const moved = current.base !== pull.base || base !== pull.base;
  if (amended) return moved ? 'both-moved' : 'amended';
  return moved ? 'base-moved' : 'unchanged';
}

function pinnedPull(pull: Pull) {
  const pin = {...pull};
  if (pin.url !== `${pin.upstream}/pull/${pin.number}` || !positive(pin.id) || !positive(pin.upstreamId) ||
      !positive(pin.repositoryId) || !simpleBranch(pin.branch) || !sha(pin.base) || !sha(pin.head))
    throw Error('Expected the original pinned GitHub pull request.');
  return pin;
}

export async function checkPull(pull: Pull, signal: AbortSignal): Promise<PullStatus> {
  signal.throwIfAborted();
  const pin = pinnedPull(pull);
  unpinned(pin.repository);
  return withDeadline(signal, active => pullStatus(pin, active));
}

async function commitRoot(name: string, revision: string, signal: AbortSignal, parent?: string) {
  const data = await metadata(api + name + '/git/commits/' + revision, sourceLimit, signal);
  if (!record(data) || data.sha !== revision || !record(data.tree) || !sha(data.tree.sha))
    throw Error('Could not verify the GitHub commit and its source tree.');
  if (parent && (!Array.isArray(data.parents) || data.parents.length !== 1 || data.parents[0]?.sha !== parent))
    throw Error('The review branch must have exactly one commit directly on upstream main.');
  return data.tree.sha;
}

function branchRefs(upstream: string, name: string, branch: string, signal: AbortSignal) {
  return Promise.all([branchHead(upstream, 'main', signal), branchHead(name, branch, signal)]);
}

async function sourceChanges(upstream: string, base: string, name: string, head: string,
  signal: AbortSignal, expectedTree?: string) {
  if (head === base) throw Error('The review branch has no commit beyond main.');
  const [original, proposed] = await Promise.all([
    commitRoot(upstream, base, signal), commitRoot(name, head, signal, base),
  ]);
  if (expectedTree !== undefined && proposed !== expectedTree)
    throw Error('The head tree differs from the opened project. Reopen the branch or pull request.');
  if (original === proposed) throw Error('The review commit contains no changes.');
  const [before, after] = await Promise.all([tree(upstream, original, signal), tree(name, proposed, signal)]);
  if (before.size !== after.size) throw Error('The branch adds or removes files or directories. Review it manually on GitHub.');
  const changes: {path: string; before: number; after: number}[] = [];
  const directories = new Set<string>();
  for (const [path, a] of before) {
    const b = after.get(path);
    if (!b || a.type !== b.type || a.mode !== b.mode)
      throw Error('The branch changes paths, file types or modes. Review it manually on GitHub.');
    if (a.sha === b.sha) {
      if (a.type === 'blob' && b.type === 'blob' && a.size !== b.size) throw Error('Inconsistent GitHub file sizes.');
      continue;
    }
    if (a.type === 'tree') directories.add(path);
    else if (a.type === 'blob' && b.type === 'blob' && sourcePath.test(path))
      changes.push({path, before: a.size, after: b.size});
    else throw Error('The branch changes files outside the supported sources. Review it manually on GitHub.');
  }
  // Only ancestors of changed leaves can have new directory IDs.
  for (const {path} of changes) {
    for (let i = path.indexOf('/'); i !== -1; i = path.indexOf('/', i + 1)) directories.delete(path.slice(0, i));
  }
  if (directories.size) throw Error('The tree contains other directory changes. Review it manually on GitHub.');
  return {changes, beforeTree: before};
}

type Change = {before: string; after: File};

function reviewFiles(changes: ReadonlyMap<string, Change>) {
  if (!changes.size || changes.size > 32) throw Error('Choose 1–32 changed source files to verify.');
  const files = new Map<string, Change & {size: number}>(), encoder = new TextEncoder();
  let remaining = sourceBudget;
  for (const [path, {before, after}] of changes) {
    if (typeof path !== 'string' || !sourcePath.test(path)) throw Error('Only district and library source edits can be verified.');
    const size = before.length <= sourceLimit ? encoder.encode(before).length : Infinity;
    if (size > sourceLimit || after.size > sourceLimit) throw Error('Source exceeds 64 KiB: ' + path);
    if ((remaining -= size + after.size) < 0) throw Error('Combined original and edited source exceeds 4 MiB.');
    files.set(path, {before, after, size});
  }
  return files;
}

function equal(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

interface IncomingLayout {
  base: string; path: string; district: string; kind: 'court' | 'city'; files: Map<string, File>;
}

export async function incomingLayout<T>(source: Branch | Pull, snapshot: Snapshot, headTree: string, signal: AbortSignal,
  build: (layout: IncomingLayout, active: AbortSignal) => Promise<T>, expectedBase?: string): Promise<T> {
  signal.throwIfAborted();
  const pin = 'number' in source ? pinnedPull(source) : pinnedBranch(source), pr = 'number' in pin;
  const {region} = snapshot;
  matchRegion(regions, region);
  if (pr && pin.upstream !== region.repository)
    throw Error('Choose a project for the registered region and its upstream main branch.');
  if (!sha(headTree)) throw Error('Reopen the branch or pull request to pin the head tree.');
  const upstream = unpinned(region.repository), name = unpinned(pin.repository), head = pr ? pin.head : pin.revision;
  return withDeadline(signal, async active => {
    if (!pr) await checkRepository(name, upstream, active);
    async function currentBase() {
      if (pr) {
        if (await pullStatus(pin, active) !== 'unchanged')
          throw Error('The pull request or one of its branches changed. Check GitHub and reopen the pull request.');
        return pin.base;
      }
      const [main, tip] = await branchRefs(upstream, name, pin.branch, active);
      if (tip !== head) throw Error('The source branch moved. Reopen the branch before comparing.');
      return main;
    }
    const base = await currentBase();
    if (expectedBase !== undefined && base !== expectedBase) throw Error(baseChanged);
    const {changes, beforeTree} = await sourceChanges(upstream, base, name, head, active, headTree);
    const layout = changes.length === 1 && /^districts\/([^/]+)\/(court|city)\.json$/.exec(changes[0].path);
    const entry = layout && snapshot.districts.find(d => d.district === layout[1] && d.kind === layout[2]);
    if (!entry) throw Error('Only one existing district court.json or city.json can be compared here. Review other changes manually on GitHub.');
    const [{path, before, after}] = changes;
    if (!before || !after || before > sourceLimit || after > sourceLimit)
      throw Error('Both layouts must be readable files up to 64 KiB. Review this change manually on GitHub.');
    const opened = snapshot.index.get(path);
    const stale = 'The opened layout does not match the pinned head. Reopen the branch or pull request.';
    if (!opened || opened.size !== after) throw Error(stale);
    // Only the entry changed, but the old layout can require a component
    // no longer referenced at the head. Resolve just that layout at the base.
    const files = new Map(snapshot.index);
    files.delete(path);
    const reader = sourceReader(upstream, base, beforeTree, active, files, sourceBudget - after);
    const [, end] = await Promise.all([reader.load([path]), raw(name, head, path, after, active)]);
    if (!equal(end, new Uint8Array(await opened.arrayBuffer()))) throw Error(stale);
    if (equal(reader.inputs.get(path)!, end)) throw Error('The layout is identical to upstream main. There is no change to compare.');
    await resolveSources([entry], reader, active);
    for (const [key, bytes] of reader.inputs) if (!files.has(key)) files.set(key, file(key, bytes));
    const result = await build({base, path, district: entry.district, kind: entry.kind, files}, active);
    if (await currentBase() !== base) throw Error('Upstream main moved during comparison. Check the branch again.');
    active.throwIfAborted();
    return result;
  });
}

export interface ReviewSource {
  repository: string; revision: string; tree: string; upstream: string; region: string; kind: 'court' | 'city'; district: string;
  inputs: ReadonlyMap<string, File>; changes: ReadonlyMap<string, Change>;
}

export async function reopenReview(input: ReviewSource, signal: AbortSignal) {
  signal.throwIfAborted();
  const {revision, tree, upstream, region, kind, district} = input, name = unpinned(input.repository);
  if (!sha(revision) || !sha(tree)) throw Error('Expected the full GitHub commit and source tree IDs.');
  const originals = input.inputs, changes = reviewFiles(input.changes);
  if (originals.size > treeLimit || !originals.has('region.json') || !originals.has(`districts/${district}/${kind}.json`))
    throw Error('Expected the original inputs for the selected district.');
  for (const path of changes.keys()) {
    if (!originals.has(path)) throw Error('The reviewed edit is not a build input: ' + path);
  }
  return withDeadline(signal, async active => {
    const {snapshot, inputs, load} = await openSource(name, revision, active, tree);
    if (snapshot.region.id !== region || snapshot.region.repository !== upstream)
      throw Error('The GitHub region or registered upstream differs from the reviewed project.');
    if (!snapshot.districts.some(entry => entry.district === district && entry.kind === kind))
      throw Error('The selected district is missing from the GitHub tree.');

    // The successful build, not the unedited district, defines the read set.
    // Use the frozen originals for comparison only, never as compiler inputs.
    await load([...originals.keys()].filter(path => path !== 'region.json'));
    const edits = new Map<string, File>(), before = new Map<string, string>();
    const encoder = new TextEncoder();
    for (const [path, source] of originals) {
      active.throwIfAborted();
      const bytes = inputs.get(path)!;
      if (source.size !== bytes.length || !equal(bytes, new Uint8Array(await source.arrayBuffer())))
        throw Error('The GitHub source differs from the original input: ' + path);
      if (path !== 'region.json') snapshot.index.set(path, file(path, bytes));
      const change = changes.get(path);
      if (!change) continue;
      if (!equal(bytes, encoder.encode(change.before))) throw Error('The edit differs from the original input: ' + path);
      const edited = new Uint8Array(await change.after.arrayBuffer());
      if (edited.length !== change.after.size || equal(bytes, edited)) throw Error('Expected a changed source file: ' + path);
      edits.set(path, change.after);
      before.set(path, change.before);
    }
    active.throwIfAborted();
    return {files: snapshot.index, edits, before, district, kind};
  });
}

export async function verifyBranch(input: {
  upstream: string; revision: string; repository: string; branch: string; changes: ReadonlyMap<string, Change>;
}, signal: AbortSignal): Promise<{head: string; compare: string}> {
  signal.throwIfAborted();
  const {revision, branch, upstream} = input, base = unpinned(upstream), name = unpinned(input.repository);
  const [owner, repo] = name.split('/');
  if (repo !== base.split('/')[1]) throw Error('Use a fork with the same repository name as upstream.');
  if (!sha(revision)) throw Error('Open a GitHub project at a full commit ID before checking a branch.');
  if (typeof branch !== 'string' || branch.length > 100 || !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(branch) || branch === 'main')
    throw Error('Choose a branch other than main. Use up to 100 letters, digits, hyphens or underscores, with / between parts.');
  const files = reviewFiles(input.changes);
  return withDeadline(signal, async active => {
    if (branch === await checkRepository(name, base, active)) throw Error('Choose a review branch, not the default branch.');
    async function refs() {
      const [main, head] = await branchRefs(base, name, branch, active);
      if (main !== revision) throw Error('Upstream main differs from the opened revision. Reopen main and review the edits again.');
      return head;
    }
    const head = await refs();
    const {changes} = await sourceChanges(base, revision, name, head, active);
    if (changes.length !== files.size) throw Error('The branch does not match the set of reviewed edits.');
    for (const {path, before, after} of changes) {
      const edit = files.get(path);
      if (!edit || edit.size !== before || edit.after.size !== after)
        throw Error('The branch does not match the reviewed change: ' + path);
    }
    const utf8 = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
    await download([...files], async ([path, {before, after, size}]) => {
      const start = await raw(base, revision, path, size, active);
      let text;
      try { text = utf8.decode(start); }
      catch (cause) { throw Error('Expected UTF-8 source on main: ' + path, {cause}); }
      if (text !== before) throw Error('The original source differs from main: ' + path);
      const end = await raw(name, head, path, after.size, active);
      if (equal(start, end) || !equal(end, new Uint8Array(await after.arrayBuffer())))
        throw Error('The branch does not contain the exact edited file: ' + path);
    });
    if (await refs() !== head) throw Error('The review branch moved during verification. Check it again.');
    active.throwIfAborted();
    const target = name === base ? branch : owner + ':' + branch;
    return {head, compare: `${upstream}/compare/main...${target}?expand=1`};
  });
}
