import {sourceLimit} from '../src/source.ts';
import {entryLimit, sourceBudget, sourcePath} from './folder.ts';
import type {Snapshot} from './sources.ts';

export const editLimit = 32;
export type Change = {before: string; after: File};

export function reviewFiles(changes: ReadonlyMap<string, Change>) {
  if (!changes.size || changes.size > editLimit) throw Error('Choose 1–32 changed source files to verify.');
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

export function equal(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

export interface ReviewInputs {
  upstream: string; region: string; kind: 'court' | 'city'; district: string;
  inputs: ReadonlyMap<string, File>; changes: ReadonlyMap<string, Change>;
}

interface Remote {
  load(paths: Iterable<string>): Promise<void>;
  inputs: ReadonlyMap<string, Uint8Array<ArrayBuffer>>;
}

async function localBytes(snapshot: Snapshot, path: string, size: number) {
  const file = snapshot.index.get(path);
  if (!file) throw Error('Missing original file: ' + path);
  if (file.size !== size) throw Error('The selected file differs from the original input: ' + path);
  try { return new Uint8Array(await file.arrayBuffer()); }
  catch { throw Error('Could not read the original file: ' + path); }
}

// Validate the successful build's read set before starting remote work.
// A changed layout can consume different inputs from the original layout.
export function reviewOriginals(input: ReviewInputs) {
  const {region, upstream, district, kind, inputs} = input;
  const changes = reviewFiles(input.changes);
  if (inputs.size > entryLimit || !inputs.has('region.json') || !inputs.has(`districts/${district}/${kind}.json`))
    throw Error('Expected the original inputs for the selected district.');
  for (const path of changes.keys()) {
    if (!inputs.has(path)) throw Error('The reviewed edit is not a build input: ' + path);
  }
  let remaining = sourceBudget;
  for (const [path, file] of inputs) {
    if ((path !== 'region.json' && !sourcePath.test(path)) || file.size > sourceLimit || (remaining -= file.size) < 0)
      throw Error('Invalid or oversized original input: ' + path);
  }

  return async (snapshot: Snapshot, signal: AbortSignal, remote?: Remote) => {
    signal.throwIfAborted();
    const origin = remote ? 'GitHub' : 'selected folder';
    if (!snapshot.folder || snapshot.region.id !== region || snapshot.region.repository !== upstream)
      throw Error('The ' + origin + ' region or registered upstream differs from the reviewed project.');
    if (!snapshot.districts.some(entry => entry.district === district && entry.kind === kind))
      throw Error(`The selected district is missing from the ${origin}: districts/${district}/${kind}.json`);
    if (remote) await remote.load([...inputs.keys()].filter(path => path !== 'region.json'));

    // Compare even the files masked by edits. Feed only fresh, verified
    // bytes to the compiler, never the saved project or unconsumed neighbours.
    const files = new Map<string, File>(), edits = new Map<string, File>(), before = new Map<string, string>();
    const encoder = new TextEncoder();
    for (const [path, source] of inputs) {
      signal.throwIfAborted();
      const bytes = remote ? remote.inputs.get(path) : await localBytes(snapshot, path, source.size);
      if (!bytes || bytes.length !== source.size || !equal(bytes, new Uint8Array(await source.arrayBuffer())))
        throw Error('The ' + origin + ' source differs from the original input: ' + path);
      files.set(path, new File([bytes], path.split('/').pop()!));
      const change = changes.get(path);
      if (!change) continue;
      if (!equal(bytes, encoder.encode(change.before))) throw Error('The edit differs from the original input: ' + path);
      const edited = new Uint8Array(await change.after.arrayBuffer());
      if (edited.length !== change.after.size || equal(bytes, edited)) throw Error('Expected a changed source file: ' + path);
      edits.set(path, change.after);
      before.set(path, change.before);
    }
    signal.throwIfAborted();
    return {files, edits, before, district, kind};
  };
}

export async function reopenFolder(input: ReviewInputs, snapshot: Snapshot, signal: AbortSignal) {
  signal.throwIfAborted();
  return reviewOriginals(input)(snapshot, signal);
}
