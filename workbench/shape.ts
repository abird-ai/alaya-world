const canopy = {
  id: 'toll-canopy', place: 'sf-golden-gate-bridge', label: 'Toll canopy crown',
  help: 'Change the height of the oxide crown above the Golden Gate toll plaza.',
  options: [['1.63', '27 cm'], ['2.43', '107 cm']],
};
const lamp = {
  id: 'crest-lamp', place: 'marina-barrage', label: 'Crest lamp light band',
  help: 'Change the light band on all 20 lamps at Marina Barrage without moving their tops.',
  options: [['3.45', '23 cm'], ['2.95', '73 cm']],
};

function point(value: unknown) {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

export function shapePreset(path: string, text: string) {
  const preset = path === 'districts/san-francisco/art/details.json' ? canopy :
    path === 'districts/singapore/art/details.json' ? lamp : undefined;
  if (!preset) return;

  // Keep BOM-relative offsets. Count parsed keys to detect duplicates that
  // JSON.parse silently collapses, including escaped spellings of a key.
  const json = text.replace(/^\uFEFF/, ' ');
  let keys = 0, drawing;
  try {
    drawing = JSON.parse(json, (_, value) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) keys += Object.keys(value).length;
      return value;
    })?.[preset.id];
  } catch { return; }
  const parts = drawing?.model?.parts;
  if (drawing?.place !== preset.place || !Array.isArray(parts) || drawing.instances !== undefined) return;
  const {schema = 1, slots} = drawing.model;
  if (!Array.isArray(slots)) return;
  if (preset === canopy) {
    const crown = parts[3];
    if (schema !== 1 || slots.join(' ') !== 'oxide red cream' || parts.length !== 5 ||
        !parts.every(p => p?.kind === 'box' && point(p.a) && point(p.b)) ||
        parts.map(p => p.color).join(' ') !== 'oxide red cream oxide oxide' ||
        crown.a[1] !== 1.36 || parts[2].b[1] !== crown.a[1] || parts[4].b[1] !== 2.77) return;
  } else {
    const [post, band, disc, lid] = parts;
    if (schema !== 2 || slots.join(' ') !== 'steel teal glow' || parts.length !== 4 ||
        !parts.every(p => p?.sides === 8 && p.radius === 0.27) ||
        lid.kind !== 'disc' || lid.color !== 'teal' || lid.glow !== false || lid.a?.[1] !== 3.68 ||
        post?.kind !== 'drum' || post.color !== 'steel' || post.finish !== 'edge' ||
        band?.kind !== 'drum' || band.color !== 'glow' || band.finish !== 'glow' ||
        disc?.kind !== 'disc' || disc.color !== 'glow' || disc.glow !== true ||
        ![post, band].every(p => p.top === 0.27 && p.cap === false) ||
        ![post.a, post.b, band.a, band.b, disc.a, lid.a].every(p => point(p) && p[0] === 0 && p[2] === 0) ||
        post.a[1] !== 1.2 || band.b[1] !== 3.68) return;
  }

  // Index only whole matching number tokens. Strings (including keys) are
  // opaque, and a second parse resolves the exact nested coordinates.
  const current = String(preset === canopy ? parts[3].b[1] : parts[0].b[1]);
  if (!preset.options.some(([value]) => value === current)) return;
  const indexed = json.replace(/"(?:[^"\\]|\\.)*"(\s*:)?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, (token, key, at) => {
    if (key) keys--;
    if (token.startsWith('"')) return token;
    return token === current ? String(at) : 'null';
  });
  if (keys) return;
  const positions = JSON.parse(indexed)[preset.id].model.parts;
  const offsets: number[] = preset === canopy ? [positions[3].b[1]] :
    [positions[0].b[1], positions[1].a[1], positions[2].a[1]];
  if (!offsets.every(Number.isInteger) || preset.options.some(([value]) => value.length !== current.length)) return;

  const choices = preset.options.map(([value, label]) => {
    let source = text;
    if (value !== current) {
      for (const at of offsets) source = source.slice(0, at) + value + source.slice(at + current.length);
    }
    return {value, label, source};
  });
  return {id: preset.id, label: preset.label, help: preset.help, choices};
}
