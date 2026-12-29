import {expect, spyOn, test} from 'bun:test';
import {verifyBranch} from '../workbench/github.ts';

const http: {fetch(url: string, init?: RequestInit): Promise<Response>} = globalThis;
const site = 'https://github.com/', api = 'https://api.github.com/repos/';
const origin = 'abird-ai/alaya-world-sg', fork = 'someone/alaya-world-sg', upstream = site + origin;
const revision = 'a'.repeat(40), head = 'b'.repeat(40), other = 'c'.repeat(40);
const path = 'districts/promontory/court.json', before = '\uFEFF{"teak":"#123456"}\r\n', after = '{"teak":"#654321"}\r\n';
const change = (before: string, text: string) => ({before, after: new File([text], 'court.json')});

function github(name = fork, branch = 'review/promontory') {
  const input = {upstream, revision, repository: site + name, branch, changes: new Map([[path, change(before, after)]])};
  const main = {full_name: origin, private: false, default_branch: 'main', fork: false};
  const repo = {...main, full_name: name, fork: true, parent: {full_name: origin}};
  const routes = new Map<string, unknown>([[api + origin, main]]);
  if (name !== origin) routes.set(api + name, repo);

  function version(project: string, branch: string, sha: string, text: string) {
    const git = api + project + '/git/', id = (n: number) => sha.slice(0, 39) + n;
    const ref = {ref: 'refs/heads/' + branch, object: {type: 'commit', sha}};
    const commit = {sha, tree: {sha: id(1)}, parents: sha === head ? [{sha: revision}] : []};
    const readme = {path: 'README.md', type: 'blob', mode: '100644', sha: 'd'.repeat(40), size: 10};
    const tree = {sha: id(1), truncated: false, tree: [
      readme,
      {path: 'districts', type: 'tree', mode: '040000', sha: id(2)},
      {path: 'districts/promontory', type: 'tree', mode: '040000', sha: id(3)},
      {path, type: 'blob', mode: '100644', sha: id(4), size: Buffer.byteLength(text)},
      {path: 'region.json', type: 'blob', mode: '100644', sha: 'e'.repeat(40), size: 300},
    ]};
    const raw = `https://raw.githubusercontent.com/${project}/${sha}/${path}`;
    routes.set(git + 'ref/heads/' + branch, ref);
    routes.set(git + 'commits/' + sha, commit);
    routes.set(git + 'trees/' + tree.sha + '?recursive=1', tree);
    routes.set(raw, text);
    return {ref, commit, tree, readme, raw};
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
  const verify = (signal = new AbortController().signal) => verifyBranch(input, signal);
  return {input, repo, base, topic, routes, offline, verify};
}

async function refused(git: ReturnType<typeof github>, afterFiles?: () => void) {
  using requests = git.offline(afterFiles);
  await expect(git.verify()).rejects.toThrow();
  for (const [url, options] of requests.mock.calls) {
    expect(git.routes.has(url)).toBe(true);
    expect(options?.method ?? 'GET').toBe('GET');
  }
}

test('compare the exact reviewed commit on upstream or a direct public fork using only anonymous reads', async () => {
  for (const [name, branch, target] of [[origin, 'foo', 'foo'], [fork, 'review/promontory', 'someone:review/promontory']]) {
    const git = github(name, branch);
    using requests = git.offline();
    expect(await git.verify()).toEqual({head, compare: `${upstream}/compare/main...${target}?expand=1`});
    const urls = requests.mock.calls.map(([url]) => url);
    expect(urls).toContain(api + name);
    expect(urls).toContain(git.base.raw);
    expect(urls).toContain(git.topic.raw);
    for (const [, options] of requests.mock.calls) {
      expect(options?.method ?? 'GET').toBe('GET');
      expect(options).toMatchObject({credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer'});
      expect(options?.headers).toBeUndefined();
      expect(options?.body).toBeUndefined();
    }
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
    git.input.changes.set(path, edit);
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

test('abort during verification and do not start another read with a cancelled signal', async () => {
  const git = github(), controller = new AbortController(), reason = Error('Cancelled');
  using requests = git.offline(() => controller.abort(reason));
  await expect(git.verify(controller.signal)).rejects.toBe(reason);
  const reads = requests.mock.calls.length;
  await expect(git.verify(controller.signal)).rejects.toBe(reason);
  expect(requests).toHaveBeenCalledTimes(reads);
});
