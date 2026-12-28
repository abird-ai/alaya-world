import {sourceLimit} from '../src/source.ts';

// A shortcut to a single literal in the displayed source. The compiler,
// not the editor, decides what that source means and whether it is valid.
function colourHint(path: string, text: string) {
  const [label, match] = path === 'districts/singapore/city.json' ?
    ['Promontory paving', /"promontoryWalk"\s*:\s*\{[^{}]*?"tile"\s*:\s*"(#[a-f\d]{6})"/i.exec(text)] as const :
    path === 'districts/san-francisco/city.json' ?
    ['Golden Gate toll plaza', /"gatePlaza"\s*:\s*\{[^{}]*?"red"\s*:\s*"(#[a-f\d]{6})"/i.exec(text)] as const :
    ['Paving', /"paving"\s*:\s*(?:\[\s*)?"(#[a-f\d]{6})"/i.exec(text)] as const;
  if (match) return {label, value: match[1], start: match.index + match[0].lastIndexOf(match[1])};
}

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
  const swatch = document.querySelector<HTMLLabelElement>('#swatch')!;
  const colour = document.querySelector<HTMLInputElement>('#colour')!;
  let revision = 0, path = '', crlf = false;
  function close() {
    revision++;
    panel.hidden = swatch.hidden = finder.hidden = true;
    drawing.replaceChildren();
    edit.hidden = false;
    source.value = path = '';
    colour.value = '#000000';
  }
  function reveal(start: number, length: number) {
    // Selection alone doesn't scroll a textarea in Chromium. Measure the
    // wrapped prefix without disturbing the user's text or undo history.
    const prefix = document.createElement('textarea');
    prefix.inert = true;
    prefix.value = source.value.slice(0, start + length);
    source.after(prefix);
    const top = prefix.scrollHeight > prefix.clientHeight ? prefix.scrollHeight - source.clientHeight / 2 : 0;
    prefix.remove();
    source.setSelectionRange(start, start + length);
    source.focus();
    source.scrollTop = top;
  }
  async function open(key: string, file: File) {
    const request = ++revision;
    try {
      if (file.size > sourceLimit) throw Error();
      const text = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
      if (request !== revision) return;
      path = key;
      crlf = text.includes('\r\n');
      source.value = text;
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
      const hint = colourHint(path, source.value);
      swatch.hidden = !hint;
      if (hint) {
        swatch.querySelector('span')!.textContent = hint.label;
        colour.value = hint.value;
        reveal(hint.start, 7);
      } else (finder.hidden ? source : drawing).focus();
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
    const hint = colourHint(path, source.value);
    if (hint) source.setRangeText(colour.value, hint.start, hint.start + 7, 'select');
  };
  source.oninput = () => { swatch.hidden = true; };
  apply.onclick = () => {
    if (!path) return;
    const file = new File([crlf ? source.value.replaceAll('\n', '\r\n') : source.value], path.split('/').pop()!);
    if (file.size > sourceLimit) return report('Source exceeds 64 KiB. Shorten it before building.');
    build(file);
  };
  return {open, close, edit, controls: [edit, apply, colour, source, drawing, find]};
}
