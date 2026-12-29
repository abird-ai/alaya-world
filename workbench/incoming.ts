import {guestCourt, runBuild, type Draft} from './compile.ts';
import {incomingLayout, reviewLink, type Branch, type Pull} from './github.ts';
import type {LayoutNote} from './note.ts';
import {reviewedPaint} from './paint.ts';
import {paintScope} from './proposal.ts';
import {sourcePatch} from './patch.ts';
import {reviewerHandoff} from './review.ts';
import {placeName, type Snapshot} from './sources.ts';

// Build both pinned versions before the closing ref check. Never include the author's overlay.
export async function compareLayout(source: Branch | Pull, snapshot: Snapshot, tree: string, signal: AbortSignal, note?: LayoutNote) {
  const layout = await incomingLayout(source, snapshot, tree, signal, async ({base, district, kind, path, files}, active) => {
    const from = await runBuild({kind, district, files, edits: new Map()}, active);
    const to = await runBuild({kind, district, files: snapshot.index, edits: new Map()}, active);
    const a = from.draft, b = to.draft, left = from.inputs.get(path), right = to.inputs.get(path);
    if (left === undefined || right === undefined || left === right || a.kind !== kind || b.kind !== kind ||
        a.region !== snapshot.region.id || b.region !== a.region || a.destination !== b.destination ||
        a.kind === 'court' && b.kind === 'court' && (a.reader !== b.reader || a.frame !== b.frame))
      throw Error('The two builds do not describe the same layout. Review the files on GitHub.');
    const head = 'head' in source ? source.head : source.revision;
    return {a, b, path, left, right, base, head, url: reviewLink(source),
      upstream: snapshot.region.repository, repository: source.repository,
      entry: {district, kind}, built: to,
      title: placeName(district) + (kind === 'court' ? ' · standalone court' : ' · city')};
  }, note?.base);
  if (note) {
    if (layout.url !== note.url || layout.upstream !== note.upstream || layout.path !== note.path ||
        layout.head !== note.head || layout.base !== note.base)
      throw Error('The public revision or layout differs from this note. Ask for a new note.');
    if (layout.b.root !== note.root || note.original !== undefined && layout.a.root !== note.original)
      throw Error('The build roots differ from this note. Check the World version and ask the sender before continuing.');
  }
  return layout;
}

export type Comparison = Awaited<ReturnType<typeof compareLayout>>;

function paragraph(text: string) {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}

function swatch(colour: string) {
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.style.backgroundColor = colour;
  return [chip, colour] as const;
}

function paving(text: string) {
  const colour = JSON.parse(text.trimStart()).paving;
  if (typeof colour === 'string' && /^#[0-9a-f]{6}$/i.test(colour)) return swatch(colour);
}

export function showLayout(result: HTMLElement, comparison: Comparison) {
  const {a, b, path, left, right, base, head, upstream, repository, title, url} = comparison;
  const heading = document.createElement('h3');
  heading.textContent = title;
  result.append(heading);
  const guest = guestCourt(a) && guestCourt(b);
  if (guest) {
    const from = paving(left), to = paving(right);
    if (from && to && from[1] !== to[1]) {
      const change = paragraph('Paving: ');
      change.append(...from, ' → ', ...to);
      result.append(change);
    }
    result.append(paragraph('The court is separate from the Singapore city view. Save both files and open them one at a time in the Promontory preview.'));
  }
  const paint = a.kind === 'city' && a.root !== b.root && reviewedPaint(a.region, path, left, right);
  const city = comparison.entry.district;
  const patch = document.createElement('pre');
  patch.id = 'incomingPatch';
  patch.translate = false;
  patch.textContent = sourcePatch(path, left, right);
  const details = document.createElement('details'), summary = document.createElement('summary');
  summary.textContent = 'View source change';
  details.append(summary, paragraph(path), patch);
  const pins = document.createElement('details'), label = document.createElement('summary');
  label.textContent = 'Commits and build roots';
  pins.append(label);
  result.append(details, pins);
  if (url) result.append(reviewerHandoff({url, path, upstream, base, head, original: a.root, root: b.root},
    () => !result.hidden));
  if (a.root === b.root) result.append(paragraph('The source changed but the compiled root is identical.'));
  const downloads = document.createElement('div');
  downloads.className = 'pickers';
  result.append(downloads);
  function save(draft: Draft, prior: boolean, commit: string) {
    const link = document.createElement('a');
    const ext = draft.kind === 'city' ? '.bin' : '.court';
    link.id = prior ? 'incomingBefore' : 'incomingAfter';
    link.className = 'action secondary';
    link.textContent = (prior ? 'Save original ' : 'Save proposed ') + ext;
    link.download = (prior ? 'original-' : 'proposed-') + draft.root + ext;
    const pin = paragraph(`${prior ? 'Original · ' + upstream : 'Proposed · ' + repository} @ ${commit}\nRoot: ${draft.root}`);
    pin.setAttribute('data-value', '');
    pin.translate = false;
    const file = new Blob([draft.data], {type: 'application/octet-stream'});
    link.href = URL.createObjectURL(file);
    pins.append(pin);
    downloads.append(link);
    return file;
  }
  const file = save(a, true, base);
  save(b, false, head);
  if (guest) {
    const link = document.querySelector<HTMLAnchorElement>('#guest')!.cloneNode(true) as HTMLAnchorElement;
    link.id = 'incomingGuest';
    link.hidden = false;
    link.className = 'action';
    result.append(link);
  }
  if (!paint) return;
  const scope = paintScope({region: b.region, district: city, path, root: b.root, selection: paint.selection, colour: paint.after});
  if (!scope) return;
  const change = paragraph(paint.selection + ' · upstream ');
  change.id = 'paintChange';
  change.append(...swatch(paint.before), ' → proposed ', ...swatch(paint.after));
  const button = document.createElement('button'), help = paragraph('');
  button.type = 'button';
  help.id = 'baseHelp';
  button.setAttribute('aria-describedby', change.id + ' ' + help.id);
  heading.after(change, paragraph(scope), button, help);
  return {button, help, change, base: {city, root: a.root, file}, head: b.root};
}
