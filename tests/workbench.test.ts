import {expect, test} from 'bun:test';
import {buildEntry, buildViewer} from '../workbench/profile.ts';

const origin = 'https://alaya.town', path = `/build/preview/${'af'.repeat(32)}/index.html`;

test('Build pins one canonical origin and an exact preview document', () => {
  for (const site of [origin, 'https://preview.test:4443', 'http://127.0.0.1:4290'])
    expect(buildViewer(site, path)).toBe(site + path);
  for (const site of [origin + '/', origin + ':443', 'https://ALAYA.town', 'https://user@alaya.town',
    'https://*.test', 'https://a;b.test', 'http://localhost:4290', 'http://127.0.0.1:80', 'http://127.0.0.1:04290'])
    expect(() => buildViewer(site, path)).toThrow();
  for (const other of [path.replace('af', 'AF'), path.replace('af', 'a'), origin + path, path + '?solo=1', path + '#'])
    expect(() => buildViewer(origin, other)).toThrow();
});

test('only the two Build URLs and the pinned game controller are admitted', () => {
  const entry = origin + '/build';
  expect(buildEntry(origin, entry, null)).toBe(true);
  expect(buildEntry(origin, entry + '/index.html', {scriptURL: origin + '/sw.js'})).toBe(true);
  for (const href of [entry + '/', entry + '?', entry + '/index.html#', origin + path, 'https://other.test/build'])
    expect(buildEntry(origin, href, undefined)).toBe(false);
  for (const scriptURL of [entry + '/sw.js', origin + '/sw.js?v=1', 'https://other.test/sw.js'])
    expect(buildEntry(origin, entry, {scriptURL})).toBe(false);
});
