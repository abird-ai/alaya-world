import {sourceLimit} from '../src/source.ts';
import {orchardPaintOffsets, paintOffsets} from './paint.ts';
import {shapePreset} from './shape.ts';

declare const __WORKSPACE__: false | object;

// Navigation only. A differently formatted library still opens as plain JSON.
function drawings(text: string) {
  return text.matchAll(/"([a-z][a-z0-9-]{0,47})"\s*:\s*\{\s*"place"\s*:\s*"([a-z][a-z0-9-]{0,47})"/g);
}

function shapePicker(source: HTMLTextAreaElement, drawing: HTMLSelectElement, clean: (path: string) => boolean) {
  const controls = document.querySelector<HTMLElement>('#shapeControls')!;
  const label = document.querySelector<HTMLLabelElement>('#shapeLabel')!;
  const shape = document.querySelector<HTMLSelectElement>('#shape')!;
  const help = document.querySelector<HTMLElement>('#shapeHelp')!;
  let preset: ReturnType<typeof shapePreset>;
  function show() {
    const current = preset?.choices.find(choice => choice.source === source.value);
    if (!preset || drawing.value !== preset.id || !current) {
      controls.hidden = true;
      shape.replaceChildren();
      label.textContent = help.textContent = '';
      return false;
    }
    label.textContent = preset.label;
    help.textContent = preset.help;
    shape.replaceChildren(...preset.choices.map(({label, value}) => new Option(label, value)));
    shape.value = current.value;
    controls.hidden = false;
    return true;
  }
  function clear() {
    if (!preset) return;
    preset = undefined;
    show();
  }
  function selectDrawing(id: string): boolean {
    if (!preset || preset.id !== id) return false;
    drawing.value = id;
    if (!show()) return false;
    shape.focus();
    return true;
  }
  function uniqueOption(picker: HTMLSelectElement, value: string) {
    return [...picker.options].filter(option => option.value === value).length === 1;
  }
  function open(path: string, preferred?: string) {
    const next = shapePreset(path, source.value);
    if (!next) return false;
    // The navigation shortcut expects "place" first. A parsed preset doesn't.
    if (![...drawing.options].some(option => option.value === next.id)) drawing.add(new Option(next.label, next.id));
    if (!uniqueOption(drawing, next.id)) return false;
    preset = next;
    drawing.value = preferred ?? next.id;
    return show();
  }
  function height(path: string): string | undefined {
    if (!preset || controls.hidden || shape.hidden || drawing.hidden || drawing.value !== preset.id ||
        !clean(path) || !uniqueOption(drawing, preset.id)) return;
    return preset.choices.find(choice => choice.value === shape.value && choice.source === source.value)?.label;
  }
  function stageHeight(path: string, selection: string, before: string, after: string): boolean {
    const current = height(path);
    if (!preset || !current || shape.disabled || drawing.value !== selection || current !== before || current === after) return false;
    const next = preset.choices.find(choice => choice.label === after);
    if (!next || !uniqueOption(shape, next.value)) return false;
    shape.value = next.value;
    shape.dispatchEvent(new Event('change', {bubbles: true}));
    if (source.value !== next.source) return false;
    shape.focus();
    return true;
  }
  drawing.addEventListener('change', show);
  shape.onchange = () => {
    if (!preset || controls.hidden || drawing.value !== preset.id) return;
    const choice = preset.choices.find(choice => choice.value === shape.value);
    if (choice && preset.choices.some(choice => choice.source === source.value)) source.value = choice.source;
  };
  return {shape, open, clear, selectDrawing, height, stageHeight};
}

export function sourceEditor(build: (file: File) => void, report: (message: string) => void) {
  const panel = document.querySelector<HTMLElement>('#editor')!;
  const edit = document.querySelector<HTMLButtonElement>('#edit')!;
  const source = document.querySelector<HTMLTextAreaElement>('#source')!;
  const apply = document.querySelector<HTMLButtonElement>('#apply')!;
  const finder = document.querySelector<HTMLElement>('#drawings')!;
  const drawing = document.querySelector<HTMLSelectElement>('#drawing')!;
  const find = document.querySelector<HTMLButtonElement>('#findDrawing')!;
  const paints = document.querySelector<HTMLElement>('#paints')!;
  const palette = document.querySelector<HTMLSelectElement>('#palette')!;
  const slot = document.querySelector<HTMLSelectElement>('#slot')!;
  const swatch = document.querySelector<HTMLLabelElement>('#swatch')!;
  const colour = document.querySelector<HTMLInputElement>('#colour')!;
  const lake = document.querySelector<HTMLElement>('#lakeControls')!;
  const tint = document.querySelector<HTMLSelectElement>('#lakeTint')!;
  let revision = 0, path = '', bom = '', built = '';
  const shapes = __WORKSPACE__ ? shapePicker(source, drawing,
    key => key === path && !panel.hidden && !finder.hidden && source.value === built) : undefined;
  const dirty = () => !panel.hidden && source.value !== built;
  let mounted = false;
  function accept(hasMount: boolean, preferred = drawing.value || undefined) {
    built = source.value;
    mounted = hasMount && path.endsWith('/art/details.json');
    if (path.endsWith('/art/details.json')) return indexDrawings(preferred);
  }
  let endings: string[] = [];
  let groups = new Map<string, Map<string, number>>();
  let start = -1;
  function clearTools() {
    start = -1;
    groups.clear();
    palette.replaceChildren();
    slot.replaceChildren();
    swatch.hidden = paints.hidden = lake.hidden = true;
    tint.onchange = null;
    tint.replaceChildren();
    swatch.querySelector('span')!.textContent = '';
    colour.value = '#000000';
    shapes?.clear();
  }
  function close() {
    revision++;
    mounted = false;
    clearTools();
    panel.hidden = finder.hidden = true;
    drawing.replaceChildren();
    edit.hidden = false;
    source.value = path = bom = built = '';
    endings = [];
  }
  function reveal(start: number, length: number, focus = true) {
    // Selection alone doesn't scroll a textarea in Chromium. Measure the
    // wrapped prefix without disturbing the user's text or undo history.
    const prefix = document.createElement('textarea');
    prefix.inert = true;
    prefix.value = source.value.slice(0, start + length);
    source.after(prefix);
    const top = prefix.scrollHeight > prefix.clientHeight ? prefix.scrollHeight - source.clientHeight / 2 : 0;
    prefix.remove();
    source.setSelectionRange(start, start + length);
    if (focus) source.focus();
    source.scrollTop = top;
  }
  function describeColour() {
    const name = paints.hidden ? 'Paving' : palette.value === 'promontoryWalk' && slot.value === 'tile' ? 'Promontory paving' :
      palette.value === 'gatePlaza' && slot.value === 'red' ? 'Golden Gate toll plaza' : 'Colour';
    swatch.querySelector('span')!.textContent = name + ' · ' + colour.value;
  }
  function showColour(at: number) {
    start = at;
    colour.value = source.value.slice(start, start + 7);
    describeColour();
    swatch.hidden = false;
    reveal(start, 7, paints.hidden === true);
  }
  function pickSlot() {
    const at = groups.get(palette.value)?.get(slot.value);
    if (at !== undefined) showColour(at);
  }
  function pickPalette(preferred?: string) {
    const slots = groups.get(palette.value);
    if (!slots) return;
    slot.replaceChildren(...[...slots.keys()].map(key => new Option(key, key)));
    if (preferred && slots.has(preferred)) slot.value = preferred;
    pickSlot();
  }
  function selectPaint(name: string, key: string) {
    if (!groups.get(name)?.has(key)) return false;
    palette.value = name;
    pickPalette(key);
    colour.focus();
    return true;
  }
  palette.onchange = () => pickPalette();
  slot.onchange = pickSlot;
  function lakeWater() {
    // Only the unambiguous literal for water.open. The shader uses linear RGB.
    const matches = [...source.value.matchAll(/"open"\s*:\s*(\[[\d.,\s]+\])/g)];
    if (matches.length !== 1) return false;
    const [full, original] = matches[0];
    const at = matches[0].index + full.indexOf('[');
    const water = JSON.parse(source.value).water?.open;
    if (!Array.isArray(water) || water.length !== 3 || JSON.stringify(water) !== JSON.stringify(JSON.parse(original))) return false;
    const shades = new Map([['lake', '[0.018,0.069,0.115]'], ['jade', '[0.011,0.232,0.109]'], ['blue', '[0.012,0.084,0.246]']]);
    tint.replaceChildren(new Option('Lake blue', 'lake'), new Option('Jade green', 'jade'), new Option('Deep blue', 'blue'));
    const match = [...shades].find(([, value]) => value === JSON.stringify(water));
    if (!match) {
      shades.set('custom', original);
      tint.add(new Option('Current tint', 'custom'));
    }
    tint.value = match?.[0] ?? 'custom';
    shades.set(tint.value, original);
    let length = original.length;
    tint.onchange = () => {
      const value = shades.get(tint.value)!;
      source.setRangeText(value, at, at + length, 'select');
      length = value.length;
    };
    lake.hidden = false;
    tint.focus();
    return true;
  }
  function indexDrawings(preferred?: string) {
    shapes?.clear();
    drawing.replaceChildren();
    let group: HTMLOptGroupElement | undefined;
    for (const [, id, place] of drawings(source.value)) {
      if (group?.label !== place) {
        group = document.createElement('optgroup');
        group.label = place;
        drawing.append(group);
      }
      group.append(new Option(id, id));
    }
    if (preferred) drawing.value = preferred;
    const shown = mounted && shapes?.open(path, preferred);
    finder.hidden = !drawing.length;
    return shown;
  }
  async function open(key: string, file: File | string, hasMount = false, orchard = false, preferred?: string) {
    const request = ++revision;
    try {
      const text = typeof file === 'string' ? file :
        new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(await file.arrayBuffer());
      if (request !== revision) return;
      clearTools();
      drawing.replaceChildren();
      path = key;
      // The textarea normalizes line breaks. Don't turn an edit into a file rewrite.
      bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
      endings = text.match(/\r\n?|\n/g) ?? [];
      source.value = text.slice(bom.length);
      panel.hidden = false;
      edit.hidden = true;
      finder.hidden = true;
      report('Editing ' + path + '. Apply your edit to check it.');
      if (accept(hasMount, preferred)) {
        shapes?.shape.focus();
        return true;
      }
      try {
        if (__WORKSPACE__ && orchard) groups = orchardPaintOffsets(source.value);
        else if (path.endsWith('/city.json')) groups = paintOffsets(source.value);
      } catch { /* Keep malformed JSON editable. */ }
      if (groups.size) {
        const [first, paint] = __WORKSPACE__ && orchard ? ['Paving', 'Arrival'] :
          groups.has('promontoryWalk') ? ['promontoryWalk', 'tile'] : ['gatePlaza', 'red'];
        palette.replaceChildren(...[...groups.keys()].sort().map(key => new Option(key, key)));
        paints.hidden = false;
        if (groups.has(first)) palette.value = first;
        pickPalette(paint);
        palette.focus();
        return true;
      }
      const paving = !(__WORKSPACE__ && orchard) && /"paving"\s*:\s*(?:\[\s*)?"(#[a-f\d]{6})"/i.exec(source.value);
      if (paving) showColour(paving.index + paving[0].lastIndexOf(paving[1]));
      else if (path !== 'districts/zurich/townscape.json' || !document.body.classList.contains('workspace') || !lakeWater())
        (finder.hidden ? source : drawing).focus();
      return true;
    } catch {
      if (request === revision) report('Could not open this file. Reselect the source.');
    }
  }
  find.onclick = () => {
    // Recompute offsets after any hand edits. Never rewrite the selected source.
    for (const match of drawings(source.value)) {
      if (match[1] !== drawing.value) continue;
      if (__WORKSPACE__) source.closest('details')?.setAttribute('open', '');
      reveal(match.index + 1, drawing.value.length);
      return;
    }
    report('Drawing not found in the edited text. Check its name and place.');
  };
  colour.oninput = () => {
    if (start < 0 || !/^#[a-f\d]{6}$/i.test(colour.value)) return;
    source.setRangeText(colour.value, start, start + 7, 'select');
    describeColour();
  };
  // Free typing invalidates the indexed shortcuts, not the raw drawing finder.
  source.oninput = () => {
    clearTools();
    if (mounted && source.value === built) indexDrawings(drawing.value);
  };
  function serialize(): File {
    let line = 0;
    const text = source.value.replaceAll('\n', () => endings[line++] ?? endings[0] ?? '\n');
    return new File([bom, text], path.split('/').pop()!);
  }
  function unbuilt(): File | undefined {
    return dirty() ? serialize() : undefined;
  }
  apply.onclick = () => {
    if (!path) return;
    const file = source.textLength > sourceLimit ? undefined : serialize();
    if (!file || file.size > sourceLimit) return report('Source exceeds 64 KiB. Shorten it before building.');
    build(file);
  };
  const controls = [edit, apply, palette, slot, colour, tint, source, drawing, find];
  if (shapes) controls.push(shapes.shape);
  return {open, close, edit, dirty, unbuilt, accept, selectPaint, controls,
    selectDrawing: shapes?.selectDrawing ?? (() => false),
    height: shapes?.height ?? (() => undefined),
    stageHeight: shapes?.stageHeight ?? (() => false),
  };
}
