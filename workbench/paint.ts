// Index the displayed text, not re-serialized JSON. Preserve object keys
// and replace every string value with its offset (as a string, so source
// numbers can never point into the text). JSON.parse handles nesting.
export function paintOffsets(text: string) {
  const groups = new Map<string, Map<string, number>>();
  const indexed = text.replace(/"(?:[^"\\]|\\.)*"(\s*:)?/g,
    (token, key, at) => key ? token : '"' + (at + 1) + '"');
  const palettes = JSON.parse(indexed)?.art?.palettes;
  for (const [name, paints] of Object.entries(palettes ?? {})) {
    const slots = new Map<string, number>();
    for (const [slot, value] of Object.entries(paints ?? {})) {
      function add(label: string, at: unknown) {
        if (typeof at === 'string' && /^#[a-f\d]{6}"$/i.test(text.slice(+at, +at + 8))) slots.set(label, +at);
      }
      if (Array.isArray(value)) value.forEach((at, i) => add(slot + '[' + i + ']', at));
      else add(slot, value);
    }
    if (slots.size) groups.set(name, slots);
  }
  return groups;
}
