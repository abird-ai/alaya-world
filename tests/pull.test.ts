import {expect, spyOn, test} from 'bun:test';
import {checkPull, openGitHub, verifyPull} from '../workbench/github.ts';
import {example, json, manifest, regions} from '../workbench/sources.ts';

const http: {fetch(url: string, init?: RequestInit): Promise<Response>} = globalThis;
const site = 'https://github.com/', api = 'https://api.github.com/repos/';
const origin = 'abird-ai/alaya-world-sg', fork = 'someone/renamed-fork', upstream = site + origin;
const url = upstream + '/pull/7', branch = 'review/orchard', signal = new AbortController().signal;
const base = 'a'.repeat(40), head = 'b'.repeat(40), root = 'c'.repeat(40), amendment = 'd'.repeat(40);
const sg = regions.find(region => region.id === 'earth/sg')!, region = json(manifest(sg));
const path = 'districts/orchard/court.json', court = json(example(sg));
const revised = json({...example(sg), paving: ['#123456', '#654321']});
const ref = (name: string, sha: string) => ({ref: 'refs/heads/' + name, object: {type: 'commit', sha}});
const blob = (path: string, text: string, sha: string) => ({path, type: 'blob', mode: '100644', size: Buffer.byteLength(text), sha});

function github(name = fork, proposed = court) {
  const main = {id: 1, full_name: origin, private: false, fork: false, default_branch: 'main'};
  const topic = name === origin ? main : {...main, id: 2, full_name: name, fork: true};
  const repo = {...topic, parent: {id: main.id, full_name: origin}};
  const pull = {number: 7, id: 70, html_url: url, merged: false, state: 'open', merge_commit_sha: 'e'.repeat(40),
    base: {ref: 'main', sha: base, repo: main}, head: {ref: branch, sha: head, repo: topic as typeof main | null}};
  const target = ref('main', base), source = ref(branch, head);
  const pullUrl = api + origin + '/pulls/7', mainUrl = api + origin + '/git/ref/heads/main';
  const topicUrl = api + name + '/git/ref/heads/' + branch;
  const routes = new Map<string, unknown>([[pullUrl, pull], [mainUrl, target], [topicUrl, source]]);
  if (topic.fork) routes.set(api + name, repo);
  function pin(sha: string, tree: string, text: string, project = name) {
    const raw = `https://raw.githubusercontent.com/${project}/${sha}/`;
    const unused = blob('library/unused/model.json', '{}', '3'.repeat(40));
    routes.set(api + project + '/commits?per_page=1&sha=' + sha, [{sha, commit: {tree: {sha: tree}}}]);
    routes.set(api + project + '/git/trees/' + tree + '?recursive=1', {sha: tree, truncated: false, tree: [
      blob('region.json', region, '1'.repeat(40)), blob(path, text, tree.slice(0, 39) + '2'), unused,
    ]});
    routes.set(raw + 'region.json', region);
    routes.set(raw + path, text);
    return {raw: raw + path, unused};
  }
  const after = pin(head, root, proposed);
  function offline(afterCourt?: () => void) {
    return spyOn(http, 'fetch').mockImplementation(async (address, options) => {
      const body = routes.get(address);
      if (body === undefined || (options?.method ?? 'GET') !== 'GET') throw Error('Unexpected request: ' + address);
      if (address.endsWith('/' + path)) afterCourt?.();
      return typeof body === 'string' ? new Response(body) : Response.json(body);
    });
  }
  function reads(calls: [string, RequestInit?][]) {
    return calls.map(([address, options]) => {
      expect(routes.has(address)).toBe(true);
      expect(options?.method ?? 'GET').toBe('GET');
      expect(options).toMatchObject({credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', mode: 'cors', cache: 'no-store'});
      expect(options?.headers).toBeUndefined();
      expect(options?.body).toBeUndefined();
      return address;
    });
  }
  return {pull, repo, target, source, routes, pin, after, offline, reads, status: [pullUrl, mainUrl, topicUrl]};
}

test('open only the pinned fork head, then fetch an amendment only on explicit reopen', async () => {
  const git = github(), repository = site + fork;
  using requests = git.offline();
  const opened = await openGitHub(url, signal), pull = opened.pull!;
  expect(pull).toEqual({url, number: 7, id: 70, base, head, branch, upstream, upstreamId: 1, repository, repositoryId: 2});
  expect(opened).toMatchObject({repository, revision: head, tree: root});
  expect(opened.snapshot.region.repository).toBe(upstream);
  expect([...opened.snapshot.index.keys()]).toEqual(['region.json', path]);
  expect(new Set(git.reads(requests.mock.calls))).toEqual(new Set(git.routes.keys()));

  requests.mockClear();
  expect(await checkPull(pull, signal)).toBe('unchanged');
  git.source.object.sha = amendment; // The PR metadata may still show the old revision.
  expect(await checkPull(pull, signal)).toBe('amended');
  git.source.object.sha = head;
  git.pull.head.sha = amendment;
  expect(await checkPull(pull, signal)).toBe('amended');
  git.source.object.sha = amendment;
  for (const address of git.reads(requests.mock.calls)) expect(address).not.toMatch(/commits|trees|raw\.githubusercontent/);
  git.pin(amendment, 'f'.repeat(40), revised);
  const reopened = await openGitHub(url, signal);
  expect(reopened.revision).toBe(amendment);
  expect(reopened.pull?.head).toBe(amendment);
  expect(await reopened.snapshot.index.get(path)!.text()).toBe(revised);
  expect(pull.head).toBe(head);
  expect(await opened.snapshot.index.get(path)!.text()).toBe(court);
  git.pull.head.repo!.id = 99;
  expect(await checkPull(reopened.pull!, signal)).toBe('retargeted');
  git.pull.state = 'closed';
  git.pull.head.repo = null;
  expect(await checkPull(pull, signal)).toBe('closed');
  git.reads(requests.mock.calls);
});

test('refuse a changed reviewer note head or base before reading the same pull request tree', async () => {
  const git = github(), note = {head, base, upstream};
  using requests = git.offline();
  git.pin(amendment, root, court);
  git.pull.head.sha = git.source.object.sha = amendment;
  await expect(openGitHub(url, signal, note)).rejects.toThrow(/head changed/i);
  git.pull.head.sha = git.source.object.sha = head;
  git.pull.base.sha = git.target.object.sha = amendment;
  await expect(openGitHub(url, signal, note)).rejects.toThrow(/base changed/i);
  for (const address of git.reads(requests.mock.calls)) expect(address).not.toMatch(/trees|raw\.githubusercontent/);
});

test('distinguish main drift, simultaneous changes, retargeting and closure on an upstream topic', async () => {
  const git = github(origin);
  using requests = git.offline();
  const pull = (await openGitHub(url, signal)).pull!;
  expect(pull.repository).toBe(upstream);
  git.pull.base.sha = git.target.object.sha = '9'.repeat(40);
  expect(await checkPull(pull, signal)).toBe('base-moved');
  git.pull.head.sha = git.source.object.sha = amendment;
  expect(await checkPull(pull, signal)).toBe('both-moved');
  git.pull.base.ref = 'release/v1+hotfix';
  expect(await checkPull(pull, signal)).toBe('retargeted');
  git.pull.base.ref = 'main';
  git.pull.state = 'closed';
  expect(await checkPull(pull, signal)).toBe('closed');
  git.reads(requests.mock.calls);
});

async function refused(git: ReturnType<typeof github>, afterCourt?: () => void) {
  using requests = git.offline(afterCourt);
  await expect(openGitHub(url, signal)).rejects.toThrow();
  git.reads(requests.mock.calls);
}

test('refuse stale pull metadata and an amendment during the pinned download', async () => {
  const stale = github(), moving = github();
  stale.target.object.sha = amendment;
  await refused(stale);
  await refused(moving, () => { moving.pull.head.sha = moving.source.object.sha = amendment; });
});

test('reject malformed or unregistered links before contacting GitHub', async () => {
  using requests = github().offline();
  for (const link of [url.replace('https:', 'http:'), url.replace('github.com', 'user@github.com'),
    url + '?token=secret', url + '/files', upstream + '/pull/0', site + fork + '/pull/7'])
    await expect(openGitHub(link, signal)).rejects.toThrow();
  expect(requests).not.toHaveBeenCalled();
});

test('refuse closed pulls, deleted heads and forks with a different parent identity', async () => {
  const closed = github(), deleted = github(), unrelated = github(), hidden = github();
  closed.pull.state = 'closed';
  deleted.pull.head.repo = null;
  unrelated.repo.parent.id = 99;
  hidden.repo.private = true;
  for (const git of [closed, deleted, unrelated, hidden]) await refused(git);
});

function review(name = fork) {
  const git = github(name, revised), tree = 'f'.repeat(40);
  const before = git.pin(base, tree, court, origin);
  const topic = {sha: head, tree: {sha: root}, parents: [{sha: base}]};
  git.routes.set(api + origin + '/git/commits/' + base, {sha: base, tree: {sha: tree}, parents: []});
  git.routes.set(api + name + '/git/commits/' + head, topic);
  const changes = new Map([[path, {before: court, after: new File([revised], 'court.json')}]]);
  const input = {upstream, revision: base, tree, url, changes};
  return {...git, input, topic, before};
}

test('check the PR and both refs before and after matching the patch on upstream or a renamed fork', async () => {
  for (const name of [origin, fork]) {
    const git = review(name);
    using requests = git.offline();
    expect(await verifyPull(git.input, signal)).toEqual({url, number: 7, id: 70, base, head, branch,
      upstream, upstreamId: 1, repository: site + name, repositoryId: name === origin ? 1 : 2});
    const urls = git.reads(requests.mock.calls);
    if (name === fork) expect(urls).toContain(api + fork);
    for (const {raw} of [git.before, git.after]) {
      expect(urls).toContain(raw);
      for (const check of git.status) {
        expect(urls.indexOf(check)).toBeLessThan(urls.indexOf(raw));
        expect(urls.lastIndexOf(check)).toBeGreaterThan(urls.indexOf(raw));
      }
    }
  }
});

test('refuse a non-PR link, a different registered upstream or no reviewed edits without reads', async () => {
  const git = review(), {input} = git;
  using requests = git.offline();
  const other = regions.find(region => region.id === 'earth/us')!.repository;
  for (const invalid of [{...input, url: upstream + '/tree/' + branch}, {...input, upstream: other},
    {...input, changes: new Map()}])
    await expect(verifyPull(invalid, signal)).rejects.toThrow();
  expect(requests).not.toHaveBeenCalled();
});

async function mismatch(git: ReturnType<typeof review>, afterCourt?: () => void) {
  using requests = git.offline(afterCourt);
  await expect(verifyPull(git.input, signal)).rejects.toThrow();
  git.reads(requests.mock.calls);
}

test('require the exact original commit and tree, a direct child and only the reviewed bytes', async () => {
  const stale = review(), changed = review(), indirect = review(), whitespace = review(), extra = review();
  stale.input.revision = amendment;
  changed.input.tree = amendment;
  indirect.topic.parents[0].sha = amendment;
  whitespace.routes.set(whitespace.after.raw, revised.replace('\n', ' '));
  extra.after.unused.sha = '4'.repeat(40);
  for (const git of [stale, changed, indirect, whitespace, extra]) await mismatch(git);
});

test('refuse PR amendments, replacement or either stale ref during verification', async () => {
  const amended = review(), replaced = review(), main = review(), topic = review(), detached = review();
  await mismatch(detached, () => { detached.repo.parent.id = 99; });
  await mismatch(amended, () => { amended.pull.head.sha = amendment; });
  await mismatch(replaced, () => { replaced.pull.id = 71; });
  await mismatch(main, () => { main.target.object.sha = amendment; });
  await mismatch(topic, () => { topic.source.object.sha = amendment; });
});

test('propagate cancellation during the pinned PR reads', async () => {
  const git = review(), stop = new AbortController(), reason = Error('Cancelled');
  using requests = git.offline(() => stop.abort(reason));
  await expect(verifyPull(git.input, stop.signal)).rejects.toBe(reason);
  expect(git.reads(requests.mock.calls).at(-1)).toBe(git.before.raw);
});
