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
