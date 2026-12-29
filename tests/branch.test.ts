import {expect, spyOn, test} from 'bun:test';
import {incomingLayout, verifyBranch} from '../workbench/github.ts';
import {json, manifest, regions, type Snapshot} from '../workbench/sources.ts';

const http: {fetch(url: string, init?: RequestInit): Promise<Response>} = globalThis;
const site = 'https://github.com/', api = 'https://api.github.com/repos/';
const origin = 'abird-ai/alaya-world-sg', fork = 'someone/alaya-world-sg', upstream = site + origin;
const revision = 'a'.repeat(40), head = 'b'.repeat(40), other = 'c'.repeat(40);
const court = 'districts/promontory/court.json', before = '\uFEFF{"teak":"#123456"}\r\n', after = '{"teak":"#654321"}\r\n';
const region = regions.find(entry => entry.repository === upstream)!;
const metadata = new File([json(manifest(region))], 'region.json');
const change = (before: string, text: string) => ({before, after: new File([text], 'court.json')});

function github(name = fork, branch = 'review/promontory', path = court) {
  const input = {upstream, revision, repository: site + name, branch, changes: new Map([[path, change(before, after)]])};
  const main = {full_name: origin, private: false, default_branch: 'main', fork: false};
  const repo = {...main, full_name: name, fork: true, parent: {full_name: origin}};
  const routes = new Map<string, unknown>([[api + name, name === origin ? main : repo]]);

  function version(project: string, branch: string, sha: string, text: string) {
    const git = api + project + '/git/', id = (n: number) => sha.slice(0, 39) + n;
    const ref = {ref: 'refs/heads/' + branch, object: {type: 'commit', sha}};
    const commit = {sha, tree: {sha: id(1)}, parents: sha === head ? [{sha: revision}] : []};
    const readme = {path: 'README.md', type: 'blob', mode: '100644', sha: 'd'.repeat(40), size: 10};
    const layout = {path, type: 'blob', mode: '100644', sha: id(5), size: Buffer.byteLength(text)};
    const tree = {sha: id(1), truncated: false, tree: [
      readme,
      {path: 'districts', type: 'tree', mode: '040000', sha: id(2)},
      layout,
      {path: 'region.json', type: 'blob', mode: '100644', sha: 'e'.repeat(40), size: metadata.size},
    ]};
    const parts = path.split('/');
    for (let i = 2; i < parts.length; i++)
      tree.tree.push({path: parts.slice(0, i).join('/'), type: 'tree', mode: '040000', sha: id(i + 1)});
    const raw = `https://raw.githubusercontent.com/${project}/${sha}/${path}`;
    const refUrl = git + 'ref/heads/' + branch;
    routes.set(refUrl, ref);
    routes.set(git + 'commits/' + sha, commit);
    routes.set(git + 'trees/' + tree.sha + '?recursive=1', tree);
    routes.set(raw, text);
    return {ref, refUrl, commit, tree, readme, layout, raw};
  }

  const base = version(origin, 'main', revision, before), topic = version(name, branch, head, after);
  function offline(afterFiles?: () => void) {
    const pending = new Set([base.raw, topic.raw]);
    return spyOn(http, 'fetch').mockImplementation(async url => {
      const body = routes.get(url);
      if (body === undefined) throw Error('Unexpected request: ' + url);
      if (pending.delete(url) && !pending.size) afterFiles?.();
      return typeof body === 'string' ? new Response(body) : Response.json(body);
    });
  }
  function reads(calls: [string, RequestInit?][]) {
    return calls.map(([url, options]) => {
      expect(routes.has(url)).toBe(true);
      expect(options?.method ?? 'GET').toBe('GET');
      expect(options).toMatchObject({credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer'});
      expect(options?.headers).toBeUndefined();
      expect(options?.body).toBeUndefined();
      return url;
    });
  }
  const verify = (signal = new AbortController().signal) => verifyBranch(input, signal);
  return {input, repo, base, topic, routes, offline, reads, verify};
}

async function refused(git: ReturnType<typeof github>, afterFiles?: () => void) {
  using requests = git.offline(afterFiles);
  await expect(git.verify()).rejects.toThrow();
  git.reads(requests.mock.calls);
}

test('compare the exact reviewed commit on upstream or a direct public fork using only anonymous reads', async () => {
  for (const [name, branch, target] of [[origin, 'foo', 'foo'], [fork, 'review/promontory', 'someone:review/promontory']]) {
    const git = github(name, branch);
    using requests = git.offline();
    expect(await git.verify()).toEqual({head, compare: `${upstream}/compare/main...${target}?expand=1`});
    const urls = git.reads(requests.mock.calls);
    expect(urls).toContain(api + name);
    expect(urls).toContain(git.base.raw);
    expect(urls).toContain(git.topic.raw);
  }
});

test('refuse a stale open or either ref moving after the pinned file reads', async () => {
  const stale = github();
  stale.input.revision = other;
  await refused(stale);
  for (const side of ['base', 'topic'] as const) {
    const git = github();
    await refused(git, () => { git[side].ref.object.sha = other; });
  }
});

test('require one direct child and a complete tree with no unrelated edits, even mode changes', async () => {
  const wrong = github(), merge = github(), partial = github(), extra = github(), mode = github();
  wrong.topic.commit.parents = [{sha: other}];
  merge.topic.commit.parents.push({sha: other});
  partial.topic.tree.truncated = true;
  extra.topic.readme.sha = other;
  mode.topic.readme.mode = '100755';
  for (const git of [wrong, merge, partial, extra, mode]) await refused(git);
});

test('match both byte sequences, including same-size substitutions and UTF-8 BOMs', async () => {
  for (const edit of [change(before.replace('1', '9'), after), change(before, after.replace('6', '9')),
    change(before.slice(1), after), change(before, '\uFEFF' + after)]) {
    const git = github();
    git.input.changes.set(court, edit);
    await refused(git);
  }
});

test('require canonical unpinned URLs, a direct public fork and a non-default topic', async () => {
  const pin = github(), shorthand = github(), copy = github(), indirect = github(), hidden = github();
  pin.input.upstream += '@' + revision;
  shorthand.input.repository = fork;
  copy.repo.fork = false;
  indirect.repo.parent.full_name = 'another/alaya-world-sg';
  hidden.repo.private = true;
  const main = github(fork, 'main'), current = github();
  main.repo.default_branch = 'trunk';
  current.repo.default_branch = current.input.branch;
  for (const git of [pin, shorthand, copy, indirect, hidden, main, current, github('someone/renamed')]) await refused(git);
});

function branchProject(kind: 'court' | 'city' = 'court', district = 'promontory', file = kind + '.json') {
  const path = `districts/${district}/${file}`;
  const git = github('someone/renamed-fork', 'review/paint.v1', path);
  const {repository, branch} = git.input;
  const source = {repository, branch, revision: head};
  const snapshot: Snapshot = {region, folder: true, districts: [{district, kind}],
    index: new Map([['region.json', metadata], [path, new File([after], file.split('/').pop()!)]])};
  const incoming = (tree = git.topic.tree.sha, build = () => {}, expectedBase?: string) =>
    incomingLayout(source, snapshot, tree, new AbortController().signal, async layout => {
      build();
      return layout;
    }, expectedBase);
  return {...git, path, source, snapshot, incoming};
}

test('incoming branch review brackets pinned reads and preserves the exact main layout bytes', async () => {
  for (const kind of ['court', 'city'] as const) {
    const git = branchProject(kind);
    git.repo.default_branch = git.source.branch; // Default branches can be read, not offered for submission.
    const places = 'districts/promontory/places.json', walls = 'districts/promontory/walls.json';
    const original = kind === 'court' ? before : '{"art":{"walls":"walls.json"}}';
    if (kind === 'city') {
      for (const side of [git.topic, git.base]) {
        for (const path of [places, walls]) side.tree.tree.push({path, type: 'blob', mode: '100644', size: 2, sha: other});
      }
      git.base.layout.size = original.length;
      git.routes.set(git.base.raw, original);
      git.routes.set(git.base.raw.replace(git.path, walls), '{}');
      git.snapshot.index.set(places, new File(['[]'], 'places.json'));
    }
    using requests = git.offline();
    const layout = await git.incoming();
    expect(layout).toMatchObject({base: revision, path: git.path, district: 'promontory', kind});
    expect(await layout.files.get(git.path)!.bytes()).toEqual(new TextEncoder().encode(original));
    if (kind === 'city') {
      expect(await layout.files.get(walls)!.text()).toBe('{}');
      expect(git.snapshot.index.has(walls)).toBe(false);
    }
    const urls = git.reads(requests.mock.calls);
    expect(new Set(urls)).toEqual(new Set(git.routes.keys()));
    for (const {refUrl} of [git.base, git.topic]) {
      for (const {raw} of [git.base, git.topic]) {
        expect(urls.indexOf(refUrl)).toBeLessThan(urls.indexOf(raw));
        expect(urls.lastIndexOf(refUrl)).toBeGreaterThan(urls.indexOf(raw));
      }
    }
  }
});

function drawingProject(paired = false) {
  const git = branchProject('city', 'singapore', 'art/details.json');
  const city = 'districts/singapore/city.json', places = 'districts/singapore/places.json';
  const original = json({art: {details: 'art/details.json'}, paint: '#123456'});
  const proposed = paired ? original.replace('#123456', '#654321') : original;
  git.snapshot.index.set(city, new File([proposed], 'city.json'));
  git.snapshot.index.set(places, new File(['[]'], 'places.json'));
  for (const side of [git.base, git.topic]) {
    const text = side === git.base ? original : proposed;
    const sha = paired ? side.layout.sha.slice(0, 39) + '6' : 'f'.repeat(40);
    side.tree.tree.push({...side.layout, path: city, sha, size: Buffer.byteLength(text)},
      {...side.layout, path: places, sha: other, size: 2});
    if (paired) git.routes.set(side.raw.replace(git.path, city), text);
  }
  return {...git, city, original, proposed};
}

test('resolve a changed drawing through its city without replacing the opened drawing or the city input', async () => {
  const git = drawingProject();
  using requests = git.offline();
  const layout = await git.incoming();
  expect(layout).toMatchObject({base: revision, path: git.path, district: 'singapore', kind: 'city'});
  expect(layout.drawing).toBeUndefined();
  expect(await layout.files.get(git.path)!.bytes()).toEqual(new TextEncoder().encode(before));
  expect(layout.files.get(git.city)).toBe(git.snapshot.index.get(git.city));
  expect(await git.snapshot.index.get(git.path)!.text()).toBe(after);
  expect(new Set(git.reads(requests.mock.calls))).toEqual(new Set(git.routes.keys()));
});

test('read both pinned versions of a city and its drawing in either tree order, keeping the opened head intact', async () => {
  for (const cityFirst of [false, true]) {
    const git = drawingProject(true);
    (cityFirst ? git.base : git.topic).tree.tree.reverse();
    using requests = git.offline();
    const layout = await git.incoming();
    expect(layout).toMatchObject({base: revision, path: git.city, drawing: git.path, district: 'singapore', kind: 'city'});
    const urls = git.reads(requests.mock.calls);
    for (const [path, start, end] of [[git.city, git.original, git.proposed], [git.path, before, after]]) {
      expect(urls).toContain(git.base.raw.replace(git.path, path));
      expect(urls).toContain(git.topic.raw.replace(git.path, path));
      expect(await layout.files.get(path)!.bytes()).toEqual(new TextEncoder().encode(start));
      expect(await git.snapshot.index.get(path)!.text()).toBe(end);
    }
  }
});

test('refuse same-size drift in either paired file or an unchanged drawing behind a different tree ID', async () => {
  const git = drawingProject(true);
  using requests = git.offline();
  for (const [path, text] of [[git.city, git.proposed], [git.path, after]]) {
    const url = git.topic.raw.replace(git.path, path);
    git.routes.set(url, text.replace('6', '9'));
    await expect(git.incoming()).rejects.toThrow(/pinned head/);
    git.routes.set(url, text);
  }
  git.base.layout.size = Buffer.byteLength(after);
  git.routes.set(git.base.raw, after);
  await expect(git.incoming()).rejects.toThrow(/identical/);
  git.reads(requests.mock.calls);
});

test('reject unused drawings, mismatched cities and extra changes before reading file bytes', async () => {
  const details = 'art/details.json', mixed = drawingProject(), extra = drawingProject(true);
  for (const unused of [drawingProject(), drawingProject(true)]) {
    unused.snapshot.index.delete(unused.path);
    using requests = unused.offline();
    await expect(unused.incoming()).rejects.toThrow(/does not use this drawing/);
    for (const url of unused.reads(requests.mock.calls)) expect(url).not.toContain('raw.githubusercontent.com');
  }
  for (const side of [mixed.base, mixed.topic]) side.tree.tree.push({...side.layout, path: 'districts/promontory/city.json'});
  for (const side of [extra.base, extra.topic]) side.tree.tree.push({...side.layout, path: 'districts/singapore/art/walls.json'});
  for (const git of [mixed, extra, branchProject('court', 'singapore', details), branchProject('city', 'san-francisco', details),
    branchProject('city', 'singapore', 'art/walls.json')]) {
    using requests = git.offline();
    await expect(git.incoming()).rejects.toThrow(/one existing/);
    for (const url of git.reads(requests.mock.calls)) expect(url).not.toContain('raw.githubusercontent.com');
  }
});

test('refuse a stale reviewer note before reading commits or building a valid topic on current main', async () => {
  const git = branchProject();
  using requests = git.offline();
  let built = false;
  await expect(git.incoming(undefined, () => { built = true; }, other)).rejects.toThrow(/base changed/i);
  expect(built).toBe(false);
  const urls = git.reads(requests.mock.calls);
  expect(urls).toContain(git.base.refUrl);
  for (const url of urls) expect(url).not.toMatch(/commits|trees|raw\.githubusercontent/);
});

test('refuse a stale opened branch, a different head tree or same-size drift from the opened file', async () => {
  const git = branchProject();
  using requests = git.offline();
  await expect(git.incoming(other)).rejects.toThrow();
  git.source.revision = other;
  await expect(git.incoming()).rejects.toThrow();
  git.source.revision = head;
  git.routes.set(git.topic.raw, after.replace('6', '9'));
  await expect(git.incoming()).rejects.toThrow();
  git.reads(requests.mock.calls);
});

test('require a public direct child, existing files and stable refs through the read', async () => {
  const hidden = branchProject(), wrong = branchProject(), extra = branchProject(), added = branchProject();
  hidden.repo.private = true;
  wrong.topic.commit.parents = [{sha: other}];
  extra.topic.readme.sha = other;
  added.base.tree.tree = added.base.tree.tree.filter(entry => entry.path !== added.path);
  for (const git of [hidden, wrong, extra, added]) {
    using requests = git.offline();
    await expect(git.incoming()).rejects.toThrow();
    git.reads(requests.mock.calls);
  }
  for (const side of ['base', 'topic'] as const) {
    const git = branchProject();
    using requests = git.offline();
    await expect(git.incoming(undefined, () => { git[side].ref.object.sha = other; })).rejects.toThrow(/moved/);
    git.reads(requests.mock.calls);
  }
});

test('abort during verification and do not start another read with a cancelled signal', async () => {
  const git = github(), controller = new AbortController(), reason = Error('Cancelled');
  using requests = git.offline(() => controller.abort(reason));
  await expect(git.verify(controller.signal)).rejects.toBe(reason);
  const reads = requests.mock.calls.length;
  await expect(git.verify(controller.signal)).rejects.toBe(reason);
  expect(requests).toHaveBeenCalledTimes(reads);
});
