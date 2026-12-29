import {runBuild} from './compile.ts';
import {reopenReview, type ReviewSource} from './github.ts';
import {reopenFolder, type ReviewInputs} from './review-source.ts';
import type {Snapshot} from './sources.ts';

export interface BuiltProject {
  region: string; district: string; kind: 'court' | 'city'; destination: string;
  root: string; package: Blob; paths: string[]; upstream: string; branch: string;
}

type Replay = BuiltProject & {patch: Blob} & (ReviewSource | ReviewInputs & {original: Snapshot});

async function matches(expected: Blob, actual: Blob | Uint8Array) {
  if (expected.size !== (actual instanceof Blob ? actual.size : actual.length)) return false;
  const bytes = actual instanceof Blob ? new Uint8Array(await actual.arrayBuffer()) : actual;
  const saved = new Uint8Array(await expected.arrayBuffer());
  return saved.every((byte, i) => byte === bytes[i]);
}

// Use only the successful hunk files as an overlay. The fresh worker must
// consume them all and independently regenerate the exact downloadable diff.
export async function reproduce(input: Replay, signal: AbortSignal): Promise<void> {
  const {paths, changes} = input;
  if (!input.patch.size || !paths.length || paths.length !== changes.size || paths.some(path => !changes.has(path)))
    throw Error('Choose a successful source edit to rebuild.');
  const selection = 'original' in input ? await reopenFolder(input, input.original, signal) : await reopenReview(input, signal);
  const {draft, patch, paths: rebuilt, sources, used} = await runBuild(selection, signal);
  signal.throwIfAborted();
  if (used.size !== input.inputs.size || [...used.keys()].some(path => !input.inputs.has(path)))
    throw Error('The rebuilt inputs differ from the reviewed build.');
  if (rebuilt.length !== paths.length || rebuilt.some((path, i) => path !== paths[i]) || sources.size !== paths.length)
    throw Error('The rebuilt source paths differ from the reviewed edits.');
  for (const [path, {after}] of changes) {
    signal.throwIfAborted();
    const file = sources.get(path);
    if (!file || !await matches(after, file)) throw Error('The rebuilt source differs: ' + path);
  }
  if (!await matches(input.patch, patch)) throw Error('The rebuilt patch differs from the reviewed patch.');
  signal.throwIfAborted();
  if (draft.kind !== input.kind || draft.region !== input.region || draft.destination !== input.destination ||
      draft.root !== input.root || !await matches(input.package, draft.data))
    throw Error('The rebuilt package or root differs from the reviewed build.');
  signal.throwIfAborted();
}
