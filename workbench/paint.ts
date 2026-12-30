import {sourceLimit} from '../src/source.ts';

// Index the displayed text, not re-serialized JSON. Preserve object keys
// and replace every string value with its offset (as a string, so source
// numbers can never point into the text). JSON.parse handles nesting.
function paintIndex(text: string) {
  let keys = 0;
  const indexed = text.replace(/"(?:[^"\\]|\\.)*"(\s*:)?/g, (token, key, at) => {
    if (!key) return '"' + (at + 1) + '"';
    keys++;
    return token;
  });
  // A duplicate key, even with escaped spelling, disappears during parsing.
  const offsets = JSON.parse(indexed, (_, value) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) keys -= Object.keys(value).length;
    return value;
  });
  const groups = new Map<string, Map<string, number>>();
  function add(name: string, slot: string, at: unknown) {
    if (typeof at !== 'string' || !/^#[a-f\d]{6}"$/i.test(text.slice(+at, +at + 8))) return;
    let slots = groups.get(name);
    if (!slots) groups.set(name, slots = new Map());
    slots.set(slot, +at);
  }
  return {groups, add, offsets: keys ? undefined : offsets};
}

export function paintOffsets(text: string) {
  const {groups, add, offsets} = paintIndex(text);
  for (const [name, paints] of Object.entries(offsets?.art?.palettes ?? {})) {
    for (const [slot, value] of Object.entries(paints ?? {})) {
      if (Array.isArray(value)) value.forEach((at, i) => add(name, slot + '[' + i + ']', at));
      else add(name, slot, value);
    }
  }
  return groups;
}

// Only the unambiguous literal for water.open. The shader uses linear RGB.
export function lakePaint(text: string) {
  const matches = [...text.matchAll(/"open"\s*:\s*(\[[\d.,\s]+\])/g)];
  if (matches.length !== 1) return;
  const [full, original] = matches[0];
  const water = JSON.parse(text).water?.open;
  if (!Array.isArray(water) || water.length !== 3 || JSON.stringify(water) !== JSON.stringify(JSON.parse(original))) return;
  return {water, original, at: matches[0].index + full.indexOf('[')};
}

type PaintEdit = {selection: string; before: string; after: string};

export function reviewedPaints(region: string, path: string, before: string, after: string) {
  const name = region === 'earth/sg' && path === 'districts/singapore/city.json' ? 'promontoryWalk' :
    region === 'earth/us' && path === 'districts/san-francisco/city.json' ? 'gatePlaza' : undefined;
  if (!name || before === after || before.length !== after.length ||
      before.length > sourceLimit || new TextEncoder().encode(before).length > sourceLimit) return;

  let slots;
  try {
    // Preserve offsets and check raw strings before indexing replaces their contents.
    const json = before.replace(/^\uFEFF/, ' ');
    const paints = JSON.parse(json)?.art?.palettes?.[name];
    if (!paints || typeof paints !== 'object' || Array.isArray(paints)) return;
    slots = paintOffsets(json).get(name);
  } catch { return; }
  if (!slots) return;
  // Only seven ASCII characters per literal may differ. Account for every gap,
  // including untouched paints, other palettes, formatting and the final newline.
  const edits: PaintEdit[] = [];
  let end = 0;
  for (const [slot, at] of [...slots].sort((a, b) => a[1] - b[1])) {
    const from = before.slice(at, at + 7), to = after.slice(at, at + 7);
    if (from === to) continue;
    if (!/^#[a-f\d]{6}$/i.test(to) || from.toLowerCase() === to.toLowerCase() ||
        before.slice(end, at) !== after.slice(end, at)) return;
    edits.push({selection: name + '.' + slot, before: from, after: to});
    end = at + 7;
  }
  if (edits.length && before.slice(end) === after.slice(end)) return edits;
}

export function reviewedPaint(region: string, path: string, before: string, after: string) {
  const paints = reviewedPaints(region, path, before, after);
  if (paints?.length === 1) return paints[0];
}

export function orchardPaintOffsets(text: string) {
  const {groups, add, offsets} = paintIndex(text);
  if (!Array.isArray(offsets?.paving) || !Array.isArray(offsets.screens)) return groups;
  // Read the decoded source IDs, not the individual parts expanded by repeat.
  const screens: {id: string}[] = JSON.parse(text).screens;
  if (new Set(screens.map(screen => screen.id)).size !== screens.length) return groups;
  add('Paving', 'Arrival', offsets.paving[0]);
  add('Paving', 'Meditation', offsets.paving[1]);
  screens.forEach(({id}, i) => add('Screens', id, offsets.screens[i].color));
  return groups;
}
