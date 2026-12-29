import {sourceLimit} from '../src/source.ts';
import {paintOffsets} from './paint.ts';

// Navigation only. A differently formatted library still opens as plain JSON.
function drawings(text: string) {
  return text.matchAll(/"([a-z][a-z0-9-]{0,47})"\s*:\s*\{\s*"place"\s*:\s*"([a-z][a-z0-9-]{0,47})"/g);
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
  let revision = 0, path = '', bom = '';
  let endings: string[] = [];
  let groups = new Map<string, Map<string, number>>();
  let start = -1;
  function clearPaints() {
    start = -1;
    groups.clear();
    palette.replaceChildren();
    slot.replaceChildren();
    swatch.hidden = paints.hidden = true;
    swatch.querySelector('span')!.textContent = '';
    colour.value = '#000000';
  }
  function close() {
    revision++;
    clearPaints();
    panel.hidden = finder.hidden = true;
    drawing.replaceChildren();
    edit.hidden = false;
    source.value = path = bom = '';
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
  palette.onchange = () => pickPalette();
  slot.onchange = pickSlot;
  async function open(key: string, file: File | string) {
    const request = ++revision;
    try {
      const text = typeof file === 'string' ? file :
        new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(await file.arrayBuffer());
      if (request !== revision) return;
      path = key;
      // The textarea normalizes line breaks. Don't turn a repaint into a file rewrite.
      bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
      endings = text.match(/\r\n?|\n/g) ?? [];
      source.value = text.slice(bom.length);
      panel.hidden = false;
      edit.hidden = true;
      if (path.endsWith('/art/details.json')) {
        let group: HTMLOptGroupElement | undefined;
        for (const [, id, place] of drawings(source.value)) {
          if (group?.label !== place) {
            group = document.createElement('optgroup');
            group.label = place;
            drawing.append(group);
          }
          group.append(new Option(id, id));
        }
      }
      finder.hidden = !drawing.length;
      if (path.endsWith('/city.json')) {
        try { groups = paintOffsets(source.value); } catch { /* Keep malformed JSON editable. */ }
      }
      const paving = /"paving"\s*:\s*(?:\[\s*)?"(#[a-f\d]{6})"/i.exec(source.value);
      if (groups.size) {
        const first = groups.has('promontoryWalk') ? 'promontoryWalk' : 'gatePlaza';
        palette.replaceChildren(...[...groups.keys()].sort().map(key => new Option(key, key)));
        paints.hidden = false;
        if (groups.has(first)) palette.value = first;
        pickPalette(first === 'promontoryWalk' ? 'tile' : 'red');
        palette.focus();
      } else if (paving) showColour(paving.index + paving[0].lastIndexOf(paving[1]));
      else (finder.hidden ? source : drawing).focus();
      report('Editing ' + path + '. Build edit to check your changes.');
    } catch {
      if (request === revision) report('Could not open this file. Reselect the source.');
    }
  }
  find.onclick = () => {
    // Recompute offsets after any hand edits. Never rewrite the selected source.
    for (const match of drawings(source.value)) {
      if (match[1] !== drawing.value) continue;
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
  // Fixed-width swatch edits keep every offset valid. Free typing does not.
  source.oninput = clearPaints;
  apply.onclick = () => {
    if (!path) return;
    let line = 0;
    const text = source.value.replaceAll('\n', () => endings[line++] ?? endings[0] ?? '\n');
    const file = new File([bom, text], path.split('/').pop()!);
    if (file.size > sourceLimit) return report('Source exceeds 64 KiB. Shorten it before building.');
    build(file);
  };
  return {open, close, edit, controls: [edit, apply, palette, slot, colour, source, drawing, find]};
}
