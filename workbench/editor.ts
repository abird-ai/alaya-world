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

export function sourceEditor(build: (file: File) => void, report: (message: string) => void) {
  const panel = document.querySelector<HTMLElement>('#editor')!;
  const edit = document.querySelector<HTMLButtonElement>('#edit')!;
  const source = document.querySelector<HTMLTextAreaElement>('#source')!;
  const apply = document.querySelector<HTMLButtonElement>('#apply')!;
  const swatch = document.querySelector<HTMLLabelElement>('#swatch')!;
  const colour = document.querySelector<HTMLInputElement>('#colour')!;
  let revision = 0, path = '', crlf = false;
  function close() {
    revision++;
    panel.hidden = swatch.hidden = true;
    edit.hidden = false;
    source.value = path = '';
    colour.value = '#000000';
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
      source.focus();
      const hint = colourHint(path, source.value);
      swatch.hidden = !hint;
      if (hint) {
        swatch.querySelector('span')!.textContent = hint.label;
        colour.value = hint.value;
        source.setSelectionRange(hint.start, hint.start + 7);
      }
      report('Editing ' + path + '. Build edit to check your changes.');
    } catch {
      if (request === revision) report('Could not open this file. Reselect the source.');
    }
  }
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
  return {open, close, edit, controls: [edit, apply, colour, source]};
}
