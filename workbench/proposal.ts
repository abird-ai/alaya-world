import {sourcePath} from './folder.ts';

export type Context = {
  region: string; district: string; root: string; path: string;
  selection?: string; colour?: string; orchard?: boolean;
};
type Paint = {requestId: string; root: string; path: string; selection: string; before: string};

function hex(value: unknown): value is string {
  return typeof value === 'string' && value.length === 7 && /^#[a-f\d]{6}$/i.test(value);
}

// Describe the named source paint, not the particular ring or the colour on screen.
export function paintScope({region, district, path, selection, colour, orchard}: Context) {
  if (!selection || !hex(colour)) return;
  if (orchard) {
    if (region !== 'earth/us' || district !== 'orchard' || path !== 'districts/orchard/court.json') return;
    if (selection === 'Paving.Arrival') return 'The paving where you arrive.';
    if (selection === 'Paving.Meditation') return 'The paving around the meditation seat.';
    if (/^Screens\.[a-z][a-z0-9-]{0,47}$/.test(selection)) return 'All repeats of this screen share its colour.';
    return;
  }
  if (path === 'districts/' + district + '/city.json') {
    if (region === 'earth/sg' && district === 'singapore') {
      if (selection === 'promontoryWalk.teak') return 'Two alternating seat slats on every Promontory bench.';
      if (selection === 'promontoryWalk.tile') return 'Promontory walkway paving. Joints and edging use separate paints.';
    }
    if (region === 'earth/us' && district === 'san-francisco' && selection === 'gatePlaza.red')
      return 'Plaza columns, guardrails and bridge landing posts. Also the canopy fascia and booths where they use this paint. Not the suspension cables.';
  }
  return 'Every surface that uses this named paint changes together.';
}

const scopeNote = (scope?: string) => scope ? '\nPaint effects: ' + scope : '';
export const intentLimit = (scope?: string) => 500 - scopeNote(scope).length;

export function prepareBrief(context: Context, request: string, requestId: string, includeScope = false) {
  const {region, district, root, path, selection, colour} = context;
  if (typeof region !== 'string' || !/^earth\/[a-z]{2}$/.test(region) ||
      typeof district !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(district) ||
      typeof root !== 'string' || !/^[a-f0-9]{64}$/.test(root) ||
      typeof path !== 'string' || !sourcePath.test(path) ||
      selection !== undefined && (typeof selection !== 'string' || !/^[a-z][a-z0-9 .:_·\[\]-]{0,159}$/i.test(selection))) return;
  const scope = paintScope(context);
  if (!scope && (context.orchard || includeScope)) return;
  if (!request.trim() || request.length > intentLimit(includeScope ? scope : undefined)) return;
  const intent = includeScope ? request + scopeNote(scope) : request;
  const paint = selection && hex(colour) ? {requestId, root, path, selection, before: colour} : undefined;
  const text = [
    context.orchard ? 'Propose a paint edit for Orchard Court, a fictional local Ālaya World layout.' :
      'Propose a minimal Ālaya World edit for review.',
    `Region: ${region}`, `District: ${district}`, `Build SHA-256: ${root}`, `Source: ${path}`,
    ...(selection ? [`Selection: ${selection}`] : []),
    `Request: ${intent}`,
    ...(paint ? [
      'Reply with only this JSON object for one named paint change. No extra keys, prose or code fences.',
      'Copy all fields exactly except after. Replace #rrggbb with a different colour (# and six hex digits).',
      JSON.stringify({...paint, after: '#rrggbb'}),
    ] : ['Suggest valid JSON for the selected change only. For paint use #rrggbb; for drawings change only model.parts.']),
    'Preserve IDs, placement, bounds, budgets, paint slots and access.' + (paint ? '' : ' Ask if unsure.'),
    'Do not run a shell, write files, commit, push or publish.',
  ].join('\n');
  return {text, paint, intent, scope, apply: context.orchard ? 'Build edit' : 'Apply colour'};
}

export const replyLimit = 1024;
const keys = ['requestId', 'root', 'path', 'selection', 'before', 'after'];

export function proposedColour(text: string, paint: Paint): string | undefined {
  if (text.length > replyLimit) return;
  let value: Record<string, unknown>;
  try { value = JSON.parse(text); } catch { return; }
  // JSON.parse collapses duplicate keys. None of the allowed values can contain quotes.
  if (!value || typeof value !== 'object' || Array.isArray(value) || text.match(/"\s*:/g)?.length !== keys.length ||
      Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) return;
  if (value.requestId !== paint.requestId || value.root !== paint.root || value.path !== paint.path || value.selection !== paint.selection ||
      value.before !== paint.before || !hex(value.before) || !hex(value.after) ||
      value.after.toLowerCase() === value.before.toLowerCase()) return;
  return value.after;
}
