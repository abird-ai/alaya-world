import {guestCourt, runBuild, type Draft} from './compile.ts';
import {incomingLayout, reviewLink, type Branch, type Pull} from './github.ts';
import type {LayoutNote} from './note.ts';
import {paintChange} from './proposal.ts';
import {sourcePatch} from './patch.ts';
import {reviewerHandoff} from './review.ts';
import {reviewedHeight, shapePreset} from './shape.ts';
import {placeName, type Snapshot} from './sources.ts';

// Build both pinned versions before the closing ref check. Never include the author's overlay.
export async function compareLayout(source: Branch | Pull, snapshot: Snapshot, tree: string, signal: AbortSignal, note?: LayoutNote) {
  const layout = await incomingLayout(source, snapshot, tree, signal, async ({base, district, kind, path, drawing, files}, active) => {
    const from = await runBuild({kind, district, files, edits: new Map()}, active);
    const to = await runBuild({kind, district, files: snapshot.index, edits: new Map()}, active);
    const a = from.draft, b = to.draft;
    if (a.kind !== kind || b.kind !== kind || a.region !== snapshot.region.id || b.region !== a.region ||
        a.destination !== b.destination || a.kind === 'court' && b.kind === 'court' && (a.reader !== b.reader || a.frame !== b.frame))
      throw Error('The two builds do not describe the same layout. Review the files on GitHub.');
    function changed(file: string) {
      const left = from.inputs.get(file), right = to.inputs.get(file);
      if (left === undefined || right === undefined || left === right)
        throw Error('Both builds must use the changed source. Review the files on GitHub.');
      return {file, left, right};
    }
    const main = changed(path), extra = drawing ? changed(drawing) : undefined;
    const paint = path.endsWith('/city.json') && a.root !== b.root ?
      paintChange({region: a.region, district, path, root: b.root}, main.left, main.right) : undefined;
    if (drawing && !paint) throw Error('Compare a height with just one supported paint change. Review other edits on GitHub.');
    let height: string | undefined;
    if (extra || path.endsWith('/art/details.json')) {
      // Neither a matching filename nor a valid drawing proves the city uses it.
      const detail = extra ?? main;
      const preset = from.mounted && to.mounted && a.root !== b.root && shapePreset(detail.file, detail.right);
      if (preset && preset.region === a.region) height = reviewedHeight(preset, detail.left, detail.right);
      if (!height) throw Error('Only a single mounted lamp or canopy height change can be compared here. Review other drawing edits on GitHub.');
    }
    const head = 'head' in source ? source.head : source.revision;
    return {a, b, path, drawing, main, extra, base, head, paint, height, url: reviewLink(source),
      upstream: snapshot.region.repository, repository: source.repository,
      entry: {district, kind}, built: to,
      title: placeName(district) + (kind === 'court' ? ' · standalone court' : ' · city')};
  }, note?.base);
  if (note) {
    if (layout.url !== note.url || layout.upstream !== note.upstream || layout.path !== note.path || layout.drawing !== note.drawing ||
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
  const {a, b, path, drawing, main, extra, base, head, upstream, repository, title, url} = comparison;
  const heading = document.createElement('h3');
  heading.textContent = title;
  result.append(heading);
  const guest = guestCourt(a) && guestCourt(b);
  if (guest) {
    const from = paving(main.left), to = paving(main.right);
    if (from && to && from[1] !== to[1]) {
      const change = paragraph('Paving: ');
      change.append(...from, ' → ', ...to);
      result.append(change);
    }
    result.append(paragraph('The court is separate from the Singapore city view. Save both files and open them one at a time in the Promontory preview.'));
  }
  const {paint, height, entry: {district: city}} = comparison;
  const patch = document.createElement('pre');
  patch.id = 'incomingPatch';
  patch.tabIndex = 0;
  patch.setAttribute('role', 'region');
  patch.setAttribute('aria-label', 'Proposed source change');
  patch.translate = false;
  // Match the contributor patch's path order, not the order of the Git trees.
  patch.textContent = (extra ? sourcePatch(extra.file, extra.left, extra.right) : '') +
    sourcePatch(path, main.left, main.right);
  const details = document.createElement('details'), summary = document.createElement('summary');
  summary.textContent = 'View source change';
  details.append(summary, paragraph(drawing ? path + ' and ' + drawing : path), patch);
  const pins = document.createElement('details'), label = document.createElement('summary');
  label.textContent = 'Commits and build roots';
  pins.append(label);
  result.append(details, pins);
  if (url) result.append(reviewerHandoff({url, path, drawing, upstream, base, head, original: a.root, root: b.root},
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
  if (!paint && !height) return;
  const changes: HTMLParagraphElement[] = [], visits: HTMLButtonElement[] = [];
  function visit(id: string, place: string, label: string) {
    const link = document.createElement('button');
    link.id = id;
    link.type = 'button';
    link.className = 'secondary';
    link.value = place;
    link.textContent = label;
    link.hidden = true;
    visits.push(link);
  }
  if (paint) {
    const change = paragraph(''), effects = paragraph(paint.scope);
    change.id = 'paintChange';
    effects.id = 'paintEffects';
    change.append(paint.selection + ' · upstream ', ...swatch(paint.before), ' → proposed ', ...swatch(paint.after));
    changes.push(change, effects);
    if (city === 'singapore' && height) visit('visitPaint', 'promontory', 'Visit Promontory');
  }
  if (height) {
    const change = paragraph('Upstream → proposed · ' + height);
    change.id = 'heightChange';
    changes.push(change);
    if (city === 'singapore') visit('visitMount', 'marina-barrage', 'Visit Marina Barrage');
  }
  const button = document.createElement('button'), help = paragraph('');
  button.type = 'button';
  help.id = 'baseHelp';
  button.setAttribute('aria-describedby', [...changes, help].map(p => p.id).join(' '));
  const controls = document.createElement('div');
  controls.className = 'pickers';
  controls.append(...visits, button);
  details.before(...changes, controls, help);
  const feature = drawing ? 'changes' : height ? 'height' : 'paint';
  return {button, help, change: changes[0], visits, feature, base: {city, root: a.root, file}, head: b.root};
}
