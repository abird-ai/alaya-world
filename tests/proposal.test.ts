import {expect, test} from 'bun:test';
import {suggestionTarget} from '../workbench/places.ts';
import {reviewedPaint} from '../workbench/paint.ts';
import {prepareBrief, proposedColour, proposedHeight, replyLimit} from '../workbench/proposal.ts';

const context = {
  region: 'earth/sg', district: 'singapore', root: 'a'.repeat(64), path: 'districts/singapore/city.json',
  selection: 'plaza.petals[1]', colour: '#aBc123',
};
const request = 'Make the petals warmer.';
const requestId = crypto.randomUUID();
const brief = prepareBrief(context, request, requestId)!;
const paint = brief.paint!;
const reply = {...paint, after: '#E07142'};

test('a file-free suggestion names a public detail, never an arbitrary or private selection', () => {
  expect(suggestionTarget('singapore', 'tile')).toBe('Singapore · Promontory promenade paving');
  expect(suggestionTarget('singapore', 'red')).toBeUndefined();
  expect(suggestionTarget('san-francisco')).toBeUndefined();
  expect(suggestionTarget('zurich', 'lake')).toBeUndefined();
  expect(suggestionTarget('orchard', 'orchard')).toBeUndefined();
});

test('incoming paint identifies the exact swatch or named colour in the swappable city palette', () => {
  const city = (colour: string) => '\uFEFF{\r\n  "art":{"palettes":{"promontoryWalk":{"pet\\u0061ls":["#aBc123","' + colour + '"]}}}}\r\n';
  expect(reviewedPaint(context.region, context.path, city('#aBc123'), city('#E07142'))).toEqual({
    selection: 'promontoryWalk.petals[1]', before: '#aBc123', after: '#E07142',
  });
  const sf = '{"art":{"palettes":{"gatePlaza":{"oxide":"#777777"}}}}';
  expect(reviewedPaint('earth/us', 'districts/san-francisco/city.json', sf, sf.replace('#777777', '#778877')))
    .toEqual({selection: 'gatePlaza.oxide', before: '#777777', after: '#778877'});
});

test('incoming paint requires one literal RGB change and otherwise identical, unambiguous city source', () => {
  const {region, path} = context;
  const before = '{"art":{"palettes":{"promontoryWalk":{"tile":"#abc123","edge":"#111111"},"other":{"tile":"#222222"}},"details":{"color":"#333333"}}}';
  const after = before.replace('#abc123', '#abcdef');
  expect(reviewedPaint('earth/us', path, before, after)).toBeUndefined();
  expect(reviewedPaint(region, 'districts/singapore/art/details.json', before, after)).toBeUndefined();
  for (const other of [before, before.replace('#abc123', '#ABC123'), after.replace('#abcdef', '#abcdeg'),
    after.replace('#111111', '#444444'), after + '\n', before.replace('#222222', '#444444'), before.replace('#333333', '#444444')])
    expect(reviewedPaint(region, path, before, other)).toBeUndefined();
  for (const bad of [before.replace('"tile":', '"t\\u0069le":"#000000","tile":'), before.replace('#333333', '\\q')])
    expect(reviewedPaint(region, path, bad, bad.replace('#abc123', '#abcdef'))).toBeUndefined();
});

test('only a named paint gets a reply template for this request', () => {
  expect(paint).toEqual({requestId, root: context.root, path: context.path, selection: context.selection, before: context.colour});
  expect(brief.text).toContain(JSON.stringify({...paint, after: '#rrggbb'}));
  expect(proposedColour(JSON.stringify(reply, null, 2), paint)).toBe(reply.after);
  const refined = prepareBrief(context, request, crypto.randomUUID())!;
  expect(proposedColour(JSON.stringify(reply), refined.paint!)).toBeUndefined();
  for (const change of [{colour: undefined}, {colour: '#abc'}, {selection: undefined}]) {
    const manual = prepareBrief({...context, ...change}, request, requestId)!;
    expect(manual.text).toContain(request);
    expect(manual.paint).toBeUndefined();
    expect(manual.scope).toBeUndefined();
    expect(prepareBrief({...context, ...change}, request, requestId, true)).toBeUndefined();
  }
});

test('paint scope is offered locally and only added to the request by consent', () => {
  const scope = brief.scope!;
  expect(scope.trim()).not.toBe('');
  expect(brief.intent).toBe(request);
  expect(brief.text).not.toContain(scope);
  const scoped = prepareBrief(context, request, requestId, true)!;
  expect(scoped.scope).toBe(scope);
  expect(scoped.intent).toContain(request);
  expect(scoped.intent).toContain(scope);
  expect(scoped.text).toContain(scoped.intent);
  expect(scoped.paint).toEqual(paint);

  const suffix = scoped.intent.slice(request.length);
  const limit = 'x'.repeat(500 - suffix.length);
  expect(prepareBrief(context, limit, requestId, true)?.intent).toBe(limit + suffix);
  expect(prepareBrief(context, limit + 'x', requestId, true)).toBeUndefined();
  expect(prepareBrief(context, ' \n ', requestId, true)).toBeUndefined();
});

test('Promontory teak scope depends on region, path and slot, not the shared hex', () => {
  const teak = {...context, selection: 'promontoryWalk.teak'};
  const scope = prepareBrief(teak, request, requestId)!.scope!;
  expect(scope.trim()).not.toBe('');
  for (const change of [{region: 'earth/us'}, {path: 'districts/singapore/other.json'}, {selection: context.selection}]) {
    const other = prepareBrief({...teak, ...change}, request, requestId)!;
    expect(other.scope!.trim()).not.toBe('');
    expect(other.scope).not.toContain(scope);
  }
});

test('Orchard paint suggestions bind to one paving tile or screen group, not the colour alone', () => {
  const court = {...context, orchard: true, region: 'earth/us', district: 'orchard',
    path: 'districts/orchard/court.json', selection: 'Paving.Arrival'};
  const arrival = prepareBrief(court, request, requestId)!;
  expect(arrival.scope).toContain('arrive');
  expect(arrival.text).not.toContain(arrival.scope!);
  const other = prepareBrief({...court, selection: 'Paving.Meditation'}, request, requestId)!;
  expect(other.scope).toContain('meditation');
  expect(proposedColour(JSON.stringify({...arrival.paint, after: reply.after}), other.paint!)).toBeUndefined();
  const screen = prepareBrief({...court, selection: 'Screens.my-slats'}, request, requestId, true)!;
  expect(screen.scope).toContain('repeats');
  expect(screen.intent).toContain(screen.scope!);
  for (const change of [{selection: 'Paving.Other'}, {selection: 'Screens.'}, {colour: undefined},
    {path: 'districts/orchard/city.json'}, {region: 'earth/sg'}])
    expect(prepareBrief({...court, ...change}, request, requestId)).toBeUndefined();
});

const lamp = {region: 'earth/sg', district: 'singapore', root: context.root,
  path: 'districts/singapore/art/details.json', selection: 'crest-lamp'};
const resize = 'Change the height.';

test('lamp and canopy briefs offer only the other named height in either direction', () => {
  const canopy = {region: 'earth/us', district: 'san-francisco', root: context.root,
    path: 'districts/san-francisco/art/details.json', selection: 'toll-canopy'};
  for (const [drawing, before, after] of [[lamp, '23 cm', '73 cm'], [lamp, '73 cm', '23 cm'],
    [canopy, '27 cm', '107 cm'], [canopy, '107 cm', '27 cm']] as const) {
    const brief = prepareBrief({...drawing, height: before}, resize, requestId)!;
    const shape = brief.shape!;
    const {root, path, selection} = drawing;
    expect(brief.paint).toBeUndefined();
    expect(brief.apply).toBe('Apply shape');
    expect(shape.target).toEqual({requestId, root, path, selection, before});
    expect(shape.alternative).toBe(after);
    if (drawing === lamp) expect(shape.scope).toContain('all 20 lamps');
    const json = JSON.stringify({...shape.target, after});
    expect(brief.text).toContain(json);
    expect(proposedHeight(json, shape)).toBe(after);
  }
});

test('shape review rejects mismatched drawings, stale replies and arbitrary geometry', () => {
  const manual = prepareBrief(lamp, resize, requestId)!;
  expect(manual.text).toContain(resize);
  expect(manual.shape).toBeUndefined();
  expect(manual.paint).toBeUndefined();
  const current = {...lamp, height: '23 cm'};
  for (const change of [{region: 'earth/us'}, {district: 'orchard'}, {path: context.path},
    {selection: 'toll-canopy'}, {height: '3.45'}, {height: '27 cm'}, {colour: context.colour}])
    expect(prepareBrief({...current, ...change}, resize, requestId)).toBeUndefined();

  const shape = prepareBrief(current, resize, requestId)!.shape!;
  const reply = {...shape.target, after: shape.alternative};
  for (const change of [{requestId: crypto.randomUUID()}, {root: 'b'.repeat(64)}, {selection: 'toll-canopy'},
    {before: '73 cm'}, {after: '23 cm'}, {after: '50 cm'}, {after: '2.95'}, {after: 73}, {parts: []}])
    expect(proposedHeight(JSON.stringify({...reply, ...change}), shape)).toBeUndefined();
  expect(proposedHeight(`{"after":"50 cm",${JSON.stringify(reply).slice(1)}`, shape)).toBeUndefined();
});

test('a reply must match the exact build, file, named slot and original literal', () => {
  for (const change of [{root: 'b'.repeat(64)}, {path: 'districts/other/city.json'},
    {selection: 'plaza.petals[0]'}, {colour: '#abc123'}]) {
    const current = prepareBrief({...context, ...change}, request, requestId)!;
    expect(current.text).not.toBe(brief.text);
    expect(proposedColour(JSON.stringify(reply), current.paint!)).toBeUndefined();
  }
});

test('reject ambiguous, oversized or non-paint replies without coercion', () => {
  const json = JSON.stringify(reply);
  for (const text of ['null', `[${json}]`, json + ';run()', json.padEnd(replyLimit + 1),
    `{"after":"#ffffff",${json.slice(1)}`, JSON.stringify({...reply, root: undefined}),
    JSON.stringify({...reply, source: 'extra'}), JSON.stringify({...reply, before: [paint.before]})])
    expect(proposedColour(text, paint)).toBeUndefined();
  for (const after of [null, [reply.after], 1234567, '#fff', '#12345678', '#12345g', '#123456\n', '#ABC123'])
    expect(proposedColour(JSON.stringify({...reply, after}), paint)).toBeUndefined();
});
