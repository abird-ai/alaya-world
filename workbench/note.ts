import {reviewTarget} from './github.ts';
import {regions} from './sources.ts';

export interface LayoutNote {
  url: string; path: string; upstream: string; base: string; head: string; root: string; original?: string;
}

// Retire the old directions only when the handoff floor excludes dev.146–148 notes.
function instructions(legacy = false) {
  const open = legacy ? 'paste the first line into “Open from public GitHub”.\n' :
    'paste the whole note into “Open from public GitHub” and choose “Check and open note”.\n' +
    'If that option is missing, paste only the first line and choose “Open from GitHub”. ';
  return 'In the private Ālaya Build workspace, ' + open +
    'If a walk starts, choose Review. Then choose “Compare proposed layout”.\n' +
    'Check “View source change” and “Commits and build roots”.\n' +
    'Stop if comparison fails or any revision, layout or root differs.';
}

export const noteLimit = 2048;
const expected = 'Expected proposed root (contributor’s local build)';
const commit = /^[a-f0-9]{40}$/, digest = /^[a-f0-9]{64}$/;

function invalid(): never {
  throw Error('Paste the complete, unedited reviewer note.');
}

function validate(note: LayoutNote) {
  const {url, path, upstream, base, head, root, original} = note;
  const target = reviewTarget(url);
  if (!target || !regions.some(region => region.repository === upstream && region.branch === 'main') ||
      (target === 'pull' && (!url.startsWith(upstream + '/pull/') || original === undefined)) ||
      !/^districts\/[a-z][a-z0-9-]{0,47}\/(?:city|court)\.json$/.test(path) ||
      !commit.test(base) || !commit.test(head) || !digest.test(root) ||
      (original !== undefined && !digest.test(original))) invalid();
  return note;
}

export function formatNote(note: LayoutNote): string {
  const {url, path, upstream, base, head, root, original} = validate(note);
  return [
    url, '', instructions(), '',
    `Layout: ${path}`, `Base: ${upstream} main @ ${base}`, `Head: ${head}`,
    ...(original ? [`Original root: ${original}`, `Proposed root: ${root}`] : [`${expected}: ${root}`]),
  ].join('\n');
}

export function parseNote(input: string): LayoutNote {
  if (typeof input !== 'string' || input.length > noteLimit) invalid();
  const [url, guide, metadata, extra] = input.replaceAll('\r\n', '\n').replace(/\n$/, '').split('\n\n');
  if (extra !== undefined || !metadata || (guide !== instructions() && guide !== instructions(true))) invalid();

  const lines = metadata.split('\n');
  function field(label: string) {
    const line = lines.shift(), prefix = label + ': ';
    if (!line?.startsWith(prefix)) invalid();
    return line.slice(prefix.length);
  }
  const path = field('Layout'), from = field('Base').split(' main @ '), head = field('Head');
  if (from.length !== 2 || (lines.length !== 1 && lines.length !== 2)) invalid();
  const pins = {url, path, upstream: from[0], base: from[1], head};
  return validate(lines.length === 1 ? {...pins, root: field(expected)} :
    {...pins, original: field('Original root'), root: field('Proposed root')});
}
