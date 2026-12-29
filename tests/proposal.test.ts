import {expect, test} from 'bun:test';
import {prepareBrief, proposedColour, replyLimit} from '../workbench/proposal.ts';

const context = {
  region: 'earth/sg', district: 'singapore', root: 'a'.repeat(64), path: 'districts/singapore/city.json',
  selection: 'plaza.petals[1]', colour: '#aBc123',
};
const request = 'Make the petals warmer.';
const requestId = crypto.randomUUID();
const brief = prepareBrief(context, request, requestId)!;
const paint = brief.paint!;
const reply = {...paint, after: '#E07142'};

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
  }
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
