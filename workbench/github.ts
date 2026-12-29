import {z} from 'zod';
import {sourceLimit} from '../src/source.ts';
import {folderIndex, sourcePath} from './folder.ts';
import {boundedBytes} from './response.ts';
import {repository, type Snapshot} from './sources.ts';

const site = 'https://github.com/', api = 'https://api.github.com/repos/';
const sourceBudget = 4 * 1024 * 1024;
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

function project(input: string) {
  const path = input.trim().replace(/^(?:https:\/\/)?github\.com\//i, '');
  const match = /^([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})(?:(?:@|\/(?:tree|commit)\/)([a-f0-9]{40}))?\/?$/i.exec(path);
  const name = match?.[1].replace(/\.git$/i, '');
  if (!name || /\/\.{0,2}$/.test(name))
    throw Error('Enter owner/repo or a public https://github.com/owner/repo URL. Use a full commit SHA for a revision.');
  return {name, pin: match?.[2]?.toLowerCase()};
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

async function tree(name: string, pin: string | undefined, signal: AbortSignal) {
  const {revision, root} = await commit(name, pin, signal);
  const data = await metadata(api + name + '/git/trees/' + root + '?recursive=1', 8 * 1024 * 1024, signal);
  if (!data || typeof data !== 'object' || !('sha' in data) || data.sha !== root ||
      !('truncated' in data) || data.truncated !== false || !('tree' in data) || !Array.isArray(data.tree))
    throw Error('GitHub returned a truncated or invalid tree. Open a local folder instead.');
  if (data.tree.length > 20000) throw Error('GitHub tree exceeds 20,000 entries. Open a smaller repository.');
  const files: {webkitRelativePath: string; size: number}[] = [];
  for (const item of data.tree) {
    if (typeof item?.path !== 'string' || !item.path || !sha(item.sha)) throw Error('Invalid GitHub tree entry.');
    const {path, type, mode, size} = item;
    const source = path === 'region.json' || sourcePath.test(path);
    if (source && (type !== 'blob' || mode !== '100644'))
      throw Error('Expected a regular, non-executable source file: ' + path);
    if (type === 'tree' && mode === '040000' || type === 'commit' && mode === '160000') continue;
    if (type !== 'blob' || !['100644', '100755', '120000'].includes(mode) || !Number.isSafeInteger(size) || size < 0)
      throw Error('Invalid GitHub file type or size.');
    if (source) files.push({webkitRelativePath: 'root/' + path, size});
  }
  if (!files.length) throw Error('Choose a regional repository with region.json at the root.');
  return {revision, ...folderIndex(files)};
}

function file(path: string, bytes: Uint8Array<ArrayBuffer>) {
  const source = new File([bytes], path.split('/').pop()!);
  Object.defineProperty(source, 'webkitRelativePath', {value: 'root/' + path});
  return source as File & {webkitRelativePath: string};
}

async function open(name: string, pin: string | undefined, signal: AbortSignal) {
  const {revision, index, districts} = await tree(name, pin, signal);
  const raw = `https://raw.githubusercontent.com/${name}/${revision}/`;
  const inputs = new Map<string, Uint8Array<ArrayBuffer>>();
  let remaining = sourceBudget;
  async function load(paths: Iterable<string>) {
    const batch = Array.from(paths, path => {
      const entry = index.get(path);
      if (!entry) throw Error('Missing GitHub source: ' + path);
      if (entry.size > sourceLimit) throw Error('Source exceeds 64 KiB: ' + path);
      if ((remaining -= entry.size) < 0) throw Error('Source exceeds 4 MiB. Open a local folder instead.');
      return {path, size: entry.size};
    });
    const queue = batch.values();
    async function download() {
      for (const {path, size} of queue) {
        const bytes = await read(raw + path, size, signal);
        if (bytes.length !== size) throw Error('Incomplete GitHub source: ' + path);
        inputs.set(path, bytes);
      }
    }
    await Promise.all(Array.from({length: Math.min(6, batch.length)}, download));
  }

  await load(['region.json']);
  const snapshot = await repository([file('region.json', inputs.get('region.json')!)]);
  signal.throwIfAborted();
  // Disable Zod's eval probe before initializing the bundled resolver's schemas.
  if ('document' in globalThis) z.config({jitless: true});
  const {regionalSource} = await import('../src/regional.ts');
  // The resolver constructs every path. Collect missing inputs with empty
  // records, then replay with real bytes before accepting a district.
  const empty = new TextEncoder().encode('{}');
  let unresolved = districts;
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
  snapshot.districts = districts;
  for (const [path, bytes] of inputs) if (path !== 'region.json') snapshot.index.set(path, file(path, bytes));
  signal.throwIfAborted();
  return {snapshot, revision, repository: site + name};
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

export async function openGitHub(input: string, signal: AbortSignal): Promise<{
  snapshot: Snapshot; revision: string; repository: string;
}> {
  signal.throwIfAborted();
  const {name, pin} = project(input);
  return withDeadline(signal, active => open(name, pin, active));
}

export async function githubHead(repository: string, branch: string | undefined, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  const {name, pin} = project(repository);
  if (pin || repository !== site + name) throw Error('Expected an unpinned https://github.com/owner/repo URL.');
  if (branch !== undefined && branch !== 'main') throw Error('Expected main or the default GitHub branch.');
  const {revision} = await withDeadline(signal, active => commit(name, branch, active));
  return revision;
}
