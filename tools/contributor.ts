import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {isBuiltin} from 'node:module';
import {join, resolve} from 'node:path';
import {compilerVersion} from '../src/compiler.ts';
import {guestOrigin} from '../src/preview/session.ts';

if (Bun.version !== '1.4.5') throw Error('Contributor packaging requires Bun 1.4.5');
const [directory, origin, ...extra] = Bun.argv.slice(2);
if (!directory || extra.length)
  throw Error('Usage: bun --no-env-file --no-install tools/contributor.ts <fresh-dir> [dedicated-https-origin]');

const root = resolve(import.meta.dir, '..');
const {outputs, metafile} = await Bun.build({
  root, entrypoints: [join(root, 'src/cli.ts')], target: 'bun', minify: true, metafile: true,
  packages: 'bundle', allowUnresolved: [], env: 'disable',
  define: {__ALAYA_GUEST_ORIGIN__: origin === undefined ? 'undefined' : JSON.stringify(guestOrigin(origin))},
});
if (!metafile || outputs.length !== 1 || outputs[0].kind !== 'entry-point')
  throw Error('Expected one standalone contributor command');

// Only imports surviving in the output require a runtime dependency.
for (const {imports} of Object.values(metafile.outputs))
  for (const {path} of imports)
    if (!isBuiltin(path) && path !== 'bun' && !path.startsWith('bun:')) throw Error('Unbundled import: ' + path);
const packages = new Set<string>();
for (const input of Object.keys(metafile.inputs)) {
  const name = input.replaceAll('\\', '/').match(/(?:^|.*\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1];
  if (name) packages.add(name);
}

async function text(path: string) {
  const value = await readFile(join(root, path), 'utf8');
  if (!value.trim()) throw Error('Empty distribution file: ' + path);
  return value;
}

// Include notices from source headers as well as the package licences.
const credits = new Map([
  ['@modelcontextprotocol/core', ''],
  ['@modelcontextprotocol/server', 'Includes content-type 1.0.5, Copyright(c) 2015 Douglas Christopher Wilson, MIT (see LICENSE for terms).\n'],
  ['@opentelemetry/api', 'Copyright The OpenTelemetry Authors\n'],
  ['zod', ''],
]);
if (packages.size !== credits.size || [...packages].some(name => !credits.has(name)))
  throw Error('Review bundled dependency notices: ' + [...packages].join(', '));
const notices = [];
for (const [name, credit] of credits) {
  const pkg = JSON.parse(await text(`node_modules/${name}/package.json`));
  notices.push(`${name}@${pkg.version} · ${pkg.license}\n${credit}\n${await text(`node_modules/${name}/LICENSE`)}`);
}

const files = {
  LICENSE: await text('LICENSE'),
  // Schema links refer to the source checkout, not files in this portable kit.
  'docs/COURTS.md': (await text('docs/COURTS.md')).replace(/\[([^\]]+)\]\(\.\.\/(src\/[^)]+)\)/g, '$1 (`$2`)'),
  'THIRD-PARTY-NOTICES.txt': notices.join('\n\n'),
  'alaya-world.js': new Uint8Array(await outputs[0].arrayBuffer()),
};
await mkdir(directory);
await mkdir(join(directory, 'docs'));
for (const [name, data] of Object.entries(files)) await writeFile(join(directory, name), data, {flag: 'wx'});
console.log(`alaya-world ${compilerVersion} · SHA-256`);
for (const [name, data] of Object.entries(files)) console.log(`${createHash('sha256').update(data).digest('hex')}  ${name}`);
