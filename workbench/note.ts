import {reviewEntry, reviewTarget} from './github.ts';
import {regions} from './sources.ts';

export interface LayoutNote {
  url: string; path: string; drawing?: string; upstream: string; base: string; head: string; root: string; original?: string;
}

// Retire the old directions only when the handoff floor excludes dev.146–148 notes.
function instructions(mode: 'single' | 'pair' | 'legacy') {
  const version = mode === 'pair' ? ' (requires dev.158 or later)' : '';
  const open = mode === 'legacy' ? 'paste the first line into “Open from public GitHub”.\n' :
    'paste the whole note into “Open from public GitHub” and choose “Check and open note”.\n';
  return `In the private Ālaya Build workspace${version}, ` + open +
    (mode === 'single' ? 'If that option is missing, paste only the first line and choose “Open from GitHub”. ' : '') +
    'If a walk starts, choose Review. Then choose “Compare proposed layout”.\n' +
    (mode === 'pair' ? '“View source change” must show both listed files. Check “Commits and build roots”.\n' :
      'Check “View source change” and “Commits and build roots”.\n') +
    'Stop if comparison fails or any revision, layout or root differs.';
}

export const noteLimit = 2048;
const expected = 'Expected proposed root (contributor’s local build)';
const commit = /^[a-f0-9]{40}$/, digest = /^[a-f0-9]{64}$/;

function invalid(): never {
  throw Error('Paste the complete, unedited reviewer note.');
}

function validate(note: LayoutNote) {
  const {url, path, drawing, upstream, base, head, root, original} = note;
  const target = reviewTarget(url);
  const region = regions.find(r => r.repository === upstream && r.branch === 'main');
  if (!target || !region || !reviewEntry(region.id, path, drawing) ||
      (target === 'pull' && (!url.startsWith(upstream + '/pull/') || original === undefined)) ||
      !commit.test(base) || !commit.test(head) || !digest.test(root) ||
      (original !== undefined && !digest.test(original))) invalid();
  return note;
}

export function formatNote(note: LayoutNote): string {
  const {url, path, drawing, upstream, base, head, root, original} = validate(note);
  return [
    url, '', instructions(drawing === undefined ? 'single' : 'pair'), '',
    `Layout: ${path}`, ...(drawing === undefined ? [] : [`Drawing: ${drawing}`]),
    `Base: ${upstream} main @ ${base}`, `Head: ${head}`,
    ...(original ? [`Original root: ${original}`, `Proposed root: ${root}`] : [`${expected}: ${root}`]),
  ].join('\n');
}

export function parseNote(input: string): LayoutNote {
  if (typeof input !== 'string' || input.length > noteLimit) invalid();
  const [url, guide, metadata, extra] = input.replaceAll('\r\n', '\n').replace(/\n$/, '').split('\n\n');
  const paired = guide === instructions('pair');
  if (extra !== undefined || !metadata || (!paired && guide !== instructions('single') && guide !== instructions('legacy'))) invalid();

  const lines = metadata.split('\n');
  function field(label: string) {
    const line = lines.shift(), prefix = label + ': ';
    if (!line?.startsWith(prefix)) invalid();
    return line.slice(prefix.length);
  }
  const path = field('Layout'), partner = paired ? {drawing: field('Drawing')} : {};
  const from = field('Base').split(' main @ '), head = field('Head');
  if (from.length !== 2 || (lines.length !== 1 && lines.length !== 2)) invalid();
  const pins = {url, path, ...partner, upstream: from[0], base: from[1], head};
  return validate(lines.length === 1 ? {...pins, root: field(expected)} :
    {...pins, original: field('Original root'), root: field('Proposed root')});
}
