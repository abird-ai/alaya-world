import {expect, test} from 'bun:test';
import {formatNote, parseNote} from '../workbench/note.ts';

const upstream = 'https://github.com/abird-ai/alaya-world-sg';
const base = 'a'.repeat(40), head = 'b'.repeat(40), original = 'c'.repeat(64), root = 'd'.repeat(64);
const branch = {url: 'https://github.com/someone/alaya-world-sg/tree/review/paint.v1',
  path: 'districts/singapore/city.json', upstream, base, head, root};
const pull = {url: upstream + '/pull/7', path: 'districts/promontory/court.json', upstream, base, head, original, root};
const lamp = {...branch, path: 'districts/singapore/art/details.json'};
const us = 'https://github.com/abird-ai/alaya-world-us';
const canopy = {...pull, url: us + '/pull/7', upstream: us, path: 'districts/san-francisco/art/details.json'};

test('copy the public link first and reopen a whole note with local or compared roots', () => {
  for (const note of [branch, {...branch, original}, pull, lamp, canopy]) {
    const text = formatNote(note);
    expect(text.startsWith(note.url + '\n\n')).toBe(true);
    expect(text).toContain(`\nLayout: ${note.path}\n`);
    expect(text).toContain('paste the whole note into “Open from public GitHub” and choose “Check and open note”');
    expect(text).toContain('paste only the first line');
    expect(parseNote(text)).toEqual(note);
    expect(parseNote(text.replaceAll('\n', '\r\n') + '\r\n')).toEqual(note);
  }
});

test('paired notes require dev.158, whole-note checking and both listed files, with no first-line fallback', () => {
  for (const note of [{...branch, drawing: lamp.path},
    {...canopy, path: 'districts/san-francisco/city.json', drawing: canopy.path}]) {
    const {drawing, ...single} = note;
    const text = formatNote(note), line = `Drawing: ${drawing}\n`;
    expect(text).toContain('requires dev.158 or later');
    expect(text).toContain('paste the whole note into “Open from public GitHub” and choose “Check and open note”');
    expect(text).not.toContain('first line');
    expect(text).toContain('“View source change” must show both listed files.');
    expect(text).toContain(`\nLayout: ${note.path}\n${line}Base: `);
    expect(parseNote(text.replaceAll('\n', '\r\n'))).toEqual(note);
    expect(() => parseNote(text.replace(line, ''))).toThrow();
    expect(() => parseNote(formatNote(single).replace('Base: ', line + 'Base: '))).toThrow();
  }
});

test('reject reversed, unsupported or mismatched pairs and edited pair directions', () => {
  const text = formatNote({...branch, drawing: lamp.path});
  for (const input of [
    text.replace(branch.path, 'districts/singapore/court.json'), text.replace(lamp.path, canopy.path),
    text.replaceAll('districts/singapore/', 'districts/promontory/'), text.replace(upstream, us),
    text.replace('dev.158', 'dev.157'), text.replace('Drawing: ', `Drawing: ${lamp.path}\nDrawing: `),
  ]) expect(() => parseNote(input)).toThrow();
  expect(() => formatNote({...lamp, drawing: branch.path})).toThrow();
  expect(() => formatNote({...branch, drawing: ''})).toThrow();
});

test('only accept the exact drawing path for the registered upstream', () => {
  const text = formatNote(lamp);
  for (const path of [canopy.path, 'districts/promontory/art/details.json', 'districts/singapore/details.json',
    'districts/singapore/art/walls.json', 'library/singapore/art/details.json']) {
    expect(() => parseNote(text.replace(lamp.path, path))).toThrow();
  }
  expect(() => formatNote({...canopy, path: lamp.path})).toThrow();
});

test('read the exact dev.146 instructions and metadata for both handoffs', () => {
  const guide = `In the private Ālaya Build workspace, paste the first line into “Open from public GitHub”.
If a walk starts, choose Review. Then choose “Compare proposed layout”.
Check “View source change” and “Commits and build roots”.
Stop if comparison fails or any revision, layout or root differs.`;
  const pins = `Base: ${upstream} main @ ${base}\nHead: ${head}`;
  const local = `${branch.url}\n\n${guide}\n\nLayout: ${branch.path}\n${pins}\nExpected proposed root (contributor’s local build): ${root}`;
  const compared = `${pull.url}\n\n${guide}\n\nLayout: ${pull.path}\n${pins}\nOriginal root: ${original}\nProposed root: ${root}`;
  expect(parseNote(local)).toEqual(branch);
  expect(parseNote(compared + '\n')).toEqual(pull);
  expect(() => parseNote(local.replace('Stop if', 'Continue if'))).toThrow();
  expect(() => parseNote(local.replace('Base: ', `Drawing: ${lamp.path}\nBase: `))).toThrow();
});

test('reject changed instructions, injected fields, extra text and noncanonical spacing', () => {
  const text = formatNote(pull);
  for (const input of [
    text.replace('Check and open note', 'Open from GitHub'), text.replace('Head:', `Head: ${head}\nHead:`),
    text.replace('Layout:', 'Extra: value\nLayout:'), text + '\nMore', text + '\n\n', ' ' + text,
    text.replace('Base: ', 'Base:\t'), text.replace('main @ ', 'main @  '), text.replace('Head:', 'Head:\u200b'),
    text.replace('\n\n', '\r\r\n\n'), text + ' '.repeat(2048),
  ]) expect(() => parseNote(input)).toThrow();
});

test('require a canonical review target, registered main, one layout and full lowercase pins', () => {
  const text = formatNote(pull), local = formatNote(branch);
  for (const input of [
    local.replace(branch.url, pull.url), local.replace(branch.url, branch.url + '/'),
    local.replace(branch.url, upstream + '/tree/' + head), local.replace(upstream, upstream + '-copy'),
    text.replace(pull.url, upstream.replace('-sg', '-us') + '/pull/7'), text.replace(' main @ ', ' dev @ '),
    text.replace(pull.path, 'districts/../court.json'), text.replace('court.json', 'parts/city.json'),
    text.replace('court.json', 'layout.json'), text.replace(base, ''), text.replace(head, ''),
    text.replace(head, head.toUpperCase()), text.replace(original, original.slice(1)), local.replace(root, root + '0'),
  ]) expect(() => parseNote(input)).toThrow();
  expect(() => formatNote({...branch, url: pull.url})).toThrow();
  expect(() => formatNote({...branch, path: branch.path + '\nExtra: value'})).toThrow();
});
