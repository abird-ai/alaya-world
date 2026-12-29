import {expect, spyOn, test} from 'bun:test';
import {buildDraft} from '../src/browser.ts';
import {checkBranch, githubHead, openGitHub, reopenReview, reviewLink, verifyBranch} from '../workbench/github.ts';
import {folderFile} from '../workbench/folder.ts';
import {reopenFolder} from '../workbench/review-source.ts';
import {example, json, manifest, regions, repository} from '../workbench/sources.ts';

const fork = 'someone/world-fork', url = 'https://github.com/' + fork;
const revision = 'a'.repeat(40), root = 'b'.repeat(40);
const api = 'https://api.github.com/repos/' + fork, raw = `https://raw.githubusercontent.com/${fork}/${revision}/`;
const sg = regions.find(region => region.id === 'earth/sg')!;
const region = json(manifest(sg));
const branch = 'review/paint.v1', link = url + '/tree/' + branch, ref = api + '/git/ref/heads/' + branch;
const tip = (sha = revision) => Response.json({ref: 'refs/heads/' + branch, object: {type: 'commit', sha}});
const court = 'districts/orchard/court.json', orchard = new Map([['region.json', region], [court, json(example(sg))]]);
const pinnedReads = [api + '/commits?per_page=1&sha=' + revision, api + '/git/trees/' + root + '?recursive=1',
  raw + 'region.json', raw + court];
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

function reads(requests: ReturnType<typeof offline>) {
  return requests.mock.calls.map(([address, options]) => {
    expectAnonymous(options);
    return address;
  });
}

test('head checks read only commit metadata for upstream main and the fork default', async () => {
  using requests = offline();
  const signal = new AbortController().signal, upstream = 'd'.repeat(40);
  requests.mockResolvedValueOnce(head(upstream)).mockResolvedValueOnce(head());
  expect(await githubHead(sg.repository, sg.branch, signal)).toBe(upstream);
  expect(await githubHead(url, undefined, signal)).toBe(revision);
  expect(reads(requests)).toEqual([
    'https://api.github.com/repos/abird-ai/alaya-world-sg/commits?per_page=1&sha=main',
    api + '/commits?per_page=1',
  ]);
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

function publicFork(files: ReadonlyMap<string, string>, pin?: string, extra: ReturnType<typeof entry>[] = [],
  readRef?: () => Response) {
  const entries = Array.from(files, ([path, text]) => entry(path, Buffer.byteLength(text)));
  entries.push(...extra);
  return offline().mockImplementation(async address => {
    if (address === ref && readRef) return readRef();
    if (address === api + '/commits?per_page=1' + (pin ? '&sha=' + pin : '')) return head();
    if (address === api + '/git/trees/' + root + '?recursive=1') return tree(entries);
    const body = address.startsWith(raw) && files.get(address.slice(raw.length));
    if (!body) throw Error('Unexpected read: ' + address);
    return new Response(body);
  });
}

test('a named branch brackets pinned source reads with the exact ref; explicit checks read only that ref', async () => {
  using requests = publicFork(orchard, revision, [], tip);
  const signal = new AbortController().signal, opened = await open(link, signal), topic = opened.topic!;
  expect(opened).toMatchObject({repository: url, revision, tree: root});
  expect(opened.pull).toBeUndefined();
  expect(topic).toEqual({repository: url, branch, revision});
  expect(reviewLink(topic)).toBe(link);
  expect(await opened.snapshot.index.get(court)!.text()).toBe(orchard.get(court)!);
  expect(reads(requests)).toEqual([ref, ...pinnedReads, ref]);

  requests.mockClear();
  expect(await checkBranch(topic, signal)).toBe('unchanged');
  requests.mockResolvedValueOnce(tip('d'.repeat(40)));
  expect(await checkBranch(topic, signal)).toBe('amended');
  requests.mockResolvedValueOnce(new Response(null, {status: 404}));
  await expect(checkBranch(topic, signal)).rejects.toThrow();
  expect(topic.revision).toBe(revision);
  expect(reads(requests)).toEqual([ref, ref, ref]);
});

test('refuse a branch that moved during download or is unavailable, without fallback', async () => {
  using requests = publicFork(orchard, revision, [], () => tip('d'.repeat(40)));
  requests.mockResolvedValueOnce(tip());
  await expect(open(link)).rejects.toThrow();
  expect(reads(requests)).toEqual([ref, ...pinnedReads, ref]);

  const wrong = Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: revision}});
  for (const response of [wrong, new Response(null, {status: 404})]) {
    requests.mockClear();
    requests.mockResolvedValueOnce(response);
    await expect(open(link)).rejects.toThrow();
    expect(reads(requests)).toEqual([ref]);
  }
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
  using requests = publicFork(files, undefined, [entry('districts/city/study/places.json', 90000),
    entry('districts/other/study/city.json', 30), entry('library/unused/model.json', 20),
    entry('districts/city/../court.json', 10), entry('build.js', 5)]);
  const result = await open(url + '.git/');
  expect(result.repository).toBe(url);
  expect(result.topic).toBeUndefined();
  expect(result.revision).toBe(revision);
  expect(result.tree).toBe(root);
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

const city = 'districts/city/city.json', places = 'districts/city/places.json';
const before = '\uFEFF{"colour":"blue"}\r\n', after = '\uFEFF{"colour":"gold"}';
const sources = new Map([['region.json', region], [city, before], [places, '[1]\n'], ['library/row/trim.json', '{}']]);
const review = {repository: url, revision, tree: root, upstream: sg.repository, region: sg.id, kind: 'city' as const,
  district: 'city', inputs: new Map([...sources].map(([path, text]) => [path, new File([text], path)])),
  changes: new Map([[city, {before, after: new File([after], 'city.json')}]])};

async function expectReviewedInputs(selection: Awaited<ReturnType<typeof reopenReview>>) {
  expect(selection).toMatchObject({district: 'city', kind: 'city'});
  expect([...selection.files.keys()]).toEqual([...sources.keys()]);
  expect([...selection.edits.keys()]).toEqual([city]);
  expect([...selection.before]).toEqual([[city, before]]);
  const encoder = new TextEncoder();
  for (const [path, file] of selection.files) {
    expect(file).not.toBe(review.inputs.get(path));
    expect(await file.bytes()).toEqual(encoder.encode(sources.get(path)!));
  }
  expect(await selection.edits.get(city)!.bytes()).toEqual(encoder.encode(after));
}

test('reopen only the pinned fork inputs and overlay the exact reviewed hunks', async () => {
  using requests = publicFork(sources, revision, [entry('districts/other/court.json', 2)]);
  await expectReviewedInputs(await reopenReview(review, new AbortController().signal));
  expect(requests).toHaveBeenCalledTimes(sources.size + 2);
  for (const [, options] of requests.mock.calls) expectAnonymous(options);
});

test('reopen only reviewed folder inputs offline and refuse same-size drift or missing files', async () => {
  using requests = offline();
  const folder = new Map([...sources, ...orchard]), signal = new AbortController().signal;
  async function reopen() {
    const files = Array.from(folder, ([path, text]) => folderFile(path, new File([text], path.split('/').pop()!)));
    return reopenFolder(review, await repository(files), signal);
  }
  await expectReviewedInputs(await reopen());
  folder.set(city, before.replace('blue', 'grey'));
  await expect(reopen()).rejects.toThrow(/districts\/city\/city\.json/);
  folder.set(city, before);
  folder.set('region.json', region.trimEnd() + ' ');
  await expect(reopen()).rejects.toThrow(/region\.json/);
  folder.set('region.json', region);
  folder.set(places, '[2]\n');
  await expect(reopen()).rejects.toThrow(/districts\/city\/places\.json/);
  folder.delete(places);
  await expect(reopen()).rejects.toThrow(/districts\/city\/places\.json/);
  expect(requests).not.toHaveBeenCalled();
});

test('refuse mismatched review identity, stale before text and same-size drift in an unedited input', async () => {
  const files = new Map(sources), signal = new AbortController().signal;
  using requests = publicFork(files, revision);
  await expect(reopenReview({...review, revision: 'main'}, signal)).rejects.toThrow(/commit/);
  expect(requests).not.toHaveBeenCalled();
  const stale = new Map([[city, {before: before.replace('blue', 'grey'), after: new File([after], 'city.json')}]]);
  await expect(reopenReview({...review, changes: stale}, signal)).rejects.toThrow(/edit/);
  await expect(reopenReview({...review, tree: 'd'.repeat(40)}, signal)).rejects.toThrow(/tree/);
  await expect(reopenReview({...review, upstream: url}, signal)).rejects.toThrow(/upstream/);
  await expect(reopenReview({...review, region: 'earth/us'}, signal)).rejects.toThrow(/region/);
  await expect(reopenReview({...review, kind: 'court'}, signal)).rejects.toThrow(/district/);
  const unchanged = new Map([[city, {before, after: new File([before], 'city.json')}]]);
  await expect(reopenReview({...review, changes: unchanged}, signal)).rejects.toThrow(/changed source/);
  files.set('region.json', region.trimEnd() + ' ');
  await expect(reopenReview(review, signal)).rejects.toThrow(/region\.json/);
  files.set('region.json', region);
  files.set(places, '[2]\n');
  await expect(reopenReview(review, signal)).rejects.toThrow(/places\.json/);
});

test('only canonical named tree links can open branches, not project or verification inputs', async () => {
  using requests = offline();
  const signal = new AbortController().signal;
  for (const input of ['github.com/' + fork + '/tree/' + branch, link.replace('https:', 'http:'), ' ' + link,
    link + '?token=secret', link + '#files', url + '@' + branch, url + '/commit/' + branch, url + '/tree/review%2Fpaint.v1',
    url + '/tree/review/../main', url + '/tree/review//paint', url + '/tree/review.lock/paint',
    url + '/tree/HEAD/districts', url + '/tree/' + revision + '/districts/orchard', sg.repository + '/pull/7/tree/' + branch])
    await expect(open(input)).rejects.toThrow();
  for (const branch of ['HEAD', 'HEAD/districts', '-paint', revision, revision.toUpperCase() + '/paint'])
    expect(reviewLink({repository: url, branch})).toBeUndefined();
  await expect(githubHead(link, undefined, signal)).rejects.toThrow();
  await expect(reopenReview({...review, repository: link}, signal)).rejects.toThrow();
  await expect(verifyBranch({...review, repository: sg.repository, branch}, signal)).rejects.toThrow();
  await expect(verifyBranch({...review, repository: sg.repository + '/tree/' + branch, branch: 'paint'}, signal)).rejects.toThrow();
  expect(requests).not.toHaveBeenCalled();
});

test('ordinary repository names and full SHA pins do not resolve named branches', async () => {
  using requests = publicFork(orchard, revision);
  for (const input of ['https://github.com.evil.test/' + fork, 'https://user@github.com/' + fork, 'http://github.com/' + fork,
    fork + '?token=secret', fork + '/tree/main', 'someone/..', 'someone/%2e%2e', 'someone/repo/../other'])
    await expect(open(input)).rejects.toThrow(/owner\/repo/);
  expect(requests).not.toHaveBeenCalled();
  const pin = 'd'.repeat(40);
  requests.mockResolvedValueOnce(head());
  await expect(open(url + '/tree/' + pin)).rejects.toThrow(/revision/);
  expect(requests.mock.calls[0][0]).toBe(api + '/commits?per_page=1&sha=' + pin);
  requests.mockClear();
  const opened = await open(url + '/tree/' + revision);
  expect(opened.revision).toBe(revision);
  expect(opened.topic).toBeUndefined();
  expect(reads(requests)).toEqual(pinnedReads);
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
