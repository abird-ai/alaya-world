import {sourcePath} from './folder.ts';

// Keep LF, CRLF and a missing final newline distinct. Git counts lines,
// not bytes or UTF-16 offsets. Both inputs are already valid source files.
const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
const marked = (mark: string, line: string) => mark + line + (line.endsWith('\n') ? '' : '\n\\ No newline at end of file\n');

export function sourcePatch(path: string, before: string, after: string) {
  if (!sourcePath.test(path)) throw Error('Expected a regional source path');
  if (before === after) return '';
  const a = lines(before), b = lines(after);
  const out = [`diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n`];
  // Keep distant repaints separate. If line counts change, replace the
  // middle once instead of searching for an alignment in arbitrary JSON.
  let start = 0, end = a.length, next = b.length;
  while (end && next && a[end - 1] === b[next - 1]) { end--; next--; }
  while (start < end || start < next) {
    if (start < end && start < next && a[start] === b[start]) { start++; continue; }
    const first = Math.max(0, start - 3);
    let stop = end, limit = next;
    if (end === next) {
      stop = start + 1;
      for (let i = stop; i < end && i < stop + 6; i++) if (a[i] !== b[i]) stop = i + 1;
      limit = stop;
    }
    const tail = Math.min(3, a.length - stop);
    out.push(`@@ -${first + 1},${stop + tail - first} +${first + 1},${limit + tail - first} @@\n`);
    for (let i = first; i < start; i++) out.push(marked(' ', a[i]));
    if (stop === limit) {
      for (let i = start; i < stop; i++) {
        if (a[i] === b[i]) out.push(marked(' ', a[i]));
        else out.push(marked('-', a[i]), marked('+', b[i]));
      }
    } else {
      for (let i = start; i < stop; i++) out.push(marked('-', a[i]));
      for (let i = start; i < limit; i++) out.push(marked('+', b[i]));
    }
    for (let i = stop; i < stop + tail; i++) out.push(marked(' ', a[i]));
    if (stop === end) break;
    start = stop + tail;
  }
  return out.join('');
}
