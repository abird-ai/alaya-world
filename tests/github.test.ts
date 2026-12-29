import {expect, spyOn, test} from 'bun:test';
import {buildDraft} from '../src/browser.ts';
import {githubHead, openGitHub} from '../workbench/github.ts';
import {example, json, manifest, regions} from '../workbench/sources.ts';

const fork = 'someone/world-fork', url = 'https://github.com/' + fork;
const revision = 'a'.repeat(40), root = 'b'.repeat(40);
const api = 'https://api.github.com/repos/' + fork, raw = `https://raw.githubusercontent.com/${fork}/${revision}/`;
const sg = regions.find(region => region.id === 'earth/sg')!;
const region = json(manifest(sg));
const entry = (path: string, size: number) => ({path, size, type: 'blob', mode: '100644', sha: 'c'.repeat(40)});
const head = (sha = revision, treeSha = root) => Response.json([{sha, commit: {tree: {sha: treeSha}}}]);
const tree = (files: unknown[], truncated = false) => Response.json({sha: root, truncated, tree: files});
const http: {fetch(url: string, init?: RequestInit): Promise<Response>} = globalThis;
const open = (input = fork, signal = new AbortController().signal) => openGitHub(input, signal);

function offline() {
  return spyOn(http, 'fetch').mockImplementation(async url => { throw Error('Unexpected request: ' + url); });
}

function expectAnonymous(options?: RequestInit) {
  expect(options?.method ?? 'GET').toBe('GET');
  expect(options).toMatchObject({credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', mode: 'cors', cache: 'no-store'});
  expect(options?.headers).toBeUndefined();
  expect(options?.signal).toBeDefined();
}

test('head checks read only commit metadata for upstream main and the fork default', async () => {
  using requests = offline();
  const signal = new AbortController().signal, upstream = 'd'.repeat(40);
  requests.mockResolvedValueOnce(head(upstream)).mockResolvedValueOnce(head());
  expect(await githubHead(sg.repository, sg.branch, signal)).toBe(upstream);
  expect(await githubHead(url, undefined, signal)).toBe(revision);
  expect(requests.mock.calls.map(([address]) => address)).toEqual([
    'https://api.github.com/repos/abird-ai/alaya-world-sg/commits?per_page=1&sha=main',
    api + '/commits?per_page=1',
  ]);
  for (const [, options] of requests.mock.calls) expectAnonymous(options);
});

test('head checks reject pins, other branches and unverifiable commit metadata', async () => {
  using requests = offline();
  const signal = new AbortController().signal;
  await expect(githubHead(fork, undefined, signal)).rejects.toThrow(/https/);
  await expect(githubHead(url + '@' + revision, undefined, signal)).rejects.toThrow(/unpinned/);
  await expect(githubHead(url, 'next', signal)).rejects.toThrow(/branch/);
  expect(requests).not.toHaveBeenCalled();
  for (const response of [Response.json([]), head('main'), head(revision, 'bad-tree')]) {
    requests.mockResolvedValueOnce(response);
    await expect(githubHead(url, undefined, signal)).rejects.toThrow(/revision/);
  }
  requests.mockResolvedValueOnce(new Response(new Uint8Array(65537)));
  await expect(githubHead(url, undefined, signal)).rejects.toThrow(/size/);
});

test('head checks refuse private access and propagate cancellation without retrying', async () => {
  using requests = offline();
  const controller = new AbortController();
  requests.mockResolvedValueOnce(new Response(null, {status: 401}));
  await expect(githubHead(url, undefined, controller.signal)).rejects.toThrow(/private/);
  requests.mockImplementationOnce(async () => { controller.abort(); return head(); });
  await expect(githubHead(url, undefined, controller.signal)).rejects.toBe(controller.signal.reason);
  await expect(githubHead(url, undefined, controller.signal)).rejects.toBe(controller.signal.reason);
  expect(requests).toHaveBeenCalledTimes(2);
});

test('a public fork uses its own pinned bytes, the registered upstream and only resolver dependencies', async () => {
  const files = new Map(Object.entries({
    'region.json': region,
    'districts/orchard/court.json': json(example(sg)),
    'districts/city/city.json': json({layout: 'layout.json', art: {details: 'art/details.json'}}),
    'districts/city/places.json': '[]',
    'districts/city/art/details.json': json({trim: {model: 'library/row/trim.json'}}),
    'library/row/trim.json': '{}',
    'districts/city/layout.json': json({estate: 'apex', airport: 'east/airport.json'}),
    'districts/city/east/airport.json': json({atrium: 'east/atrium.json'}),
    'districts/city/east/atrium.json': '{}',
    'districts/city/walks.json': json({districts: {apex: 'estate'}, notices: {mapData: 'Map', scope: 'Test'}}),
    'districts/estate/court.json': json({kind: 'residential-layout', family: 'house'}),
    'districts/estate/osm.geojson': '{}',
    'districts/estate/garden.json': '{}',
    'library/house/family.json': '{}',
    'library/house/exterior.json': '{}',
  }));
  const entries = Array.from(files, ([path, text]) => entry(path, Buffer.byteLength(text)));
  entries.push(entry('districts/city/study/places.json', 90000), entry('districts/other/study/city.json', 30),
    entry('library/unused/model.json', 20), entry('districts/city/../court.json', 10), entry('build.js', 5));
  using requests = offline();
  requests.mockImplementation(async address => {
    if (address === api + '/commits?per_page=1') return head();
    if (address === api + '/git/trees/' + root + '?recursive=1') return tree(entries);
    const body = address.startsWith(raw) && files.get(address.slice(raw.length));
    if (!body) throw Error('Unexpected read: ' + address);
    return new Response(body);
  });
  const result = await open(url + '.git/');
  expect(result.repository).toBe(url);
  expect(result.revision).toBe(revision);
  const {snapshot} = result;
  expect(snapshot.region.repository).toBe(sg.repository);
  expect(snapshot.folder).toBe(true);
  expect(snapshot.districts.map(d => d.district)).toEqual(['city', 'estate', 'orchard']);
  expect([...snapshot.index.keys()].sort()).toEqual([...files.keys()].sort());
  expect(requests).toHaveBeenCalledTimes(files.size + 2);
  for (const [, options] of requests.mock.calls) expectAnonymous(options);
  const bytes = new Map(await Promise.all([...snapshot.index].map(async ([path, file]) => [path, await file.bytes()] as const)));
  expect((await buildDraft(path => bytes.get(path)!, 'orchard', 'court')).destination).toBe('sg-orchard');
});

test('only plain public names and full immutable revisions get through', async () => {
  using requests = offline();
  for (const input of ['https://github.com.evil.test/' + fork, 'https://user@github.com/' + fork, 'http://github.com/' + fork,
    fork + '?token=secret', fork + '/tree/main', 'someone/..', 'someone/%2e%2e', 'someone/repo/../other'])
    await expect(open(input)).rejects.toThrow(/owner\/repo/);
  expect(requests).not.toHaveBeenCalled();
  const pin = 'd'.repeat(40);
  requests.mockResolvedValueOnce(head());
  await expect(open(url + '/tree/' + pin)).rejects.toThrow(/revision/);
  expect(requests.mock.calls[0][0]).toBe(api + '/commits?per_page=1&sha=' + pin);
});

test('reject incomplete trees, links, ambiguous paths and oversized batches before downloading them', async () => {
  using requests = offline();
  const metadata = entry('region.json', Buffer.byteLength(region));
  const courts = (count: number) => Array.from({length: count}, (_, i) => entry(`districts/test${i}/court.json`, 65536));
  for (const [response, reason] of [
    [tree([metadata], true), /truncated/], [tree(Array(20001).fill(null)), /20,000/],
    [tree([metadata, metadata]), /Duplicate/], [tree([{...metadata, mode: '120000'}]), /regular/],
    [tree([entry('region.json', 65537)]), /64 KiB/], [tree([metadata, ...courts(129)]), /districts/],
  ] as const) {
    requests.mockResolvedValueOnce(head()).mockResolvedValueOnce(response);
    await expect(open()).rejects.toThrow(reason);
  }
  requests.mockResolvedValueOnce(head()).mockResolvedValueOnce(tree([metadata, ...courts(64)]))
    .mockResolvedValueOnce(new Response(region));
  await expect(open()).rejects.toThrow(/4 MiB/);
});

test('bound the actual stream, propagate cancellation and explain anonymous access failures', async () => {
  using requests = offline();
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new Uint8Array(3)); },
    cancel() { cancelled = true; },
  });
  requests.mockResolvedValueOnce(head()).mockResolvedValueOnce(tree([entry('region.json', 2)]))
    .mockResolvedValueOnce(new Response(body));
  await expect(open()).rejects.toThrow(/size/);
  expect(cancelled).toBe(true);
  requests.mockResolvedValueOnce(new Response(null, {status: 404})).mockResolvedValueOnce(new Response(null, {status: 429}));
  await expect(open()).rejects.toThrow(/private/);
  await expect(open()).rejects.toThrow(/rate limit/);
  const controller = new AbortController();
  requests.mockImplementationOnce(async () => { controller.abort(); return head(); });
  await expect(open(fork, controller.signal)).rejects.toBe(controller.signal.reason);
  await expect(open(fork, controller.signal)).rejects.toBe(controller.signal.reason);
  expect(requests).toHaveBeenCalledTimes(6);
});
