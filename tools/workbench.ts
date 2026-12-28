import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {example, manifest, regions} from '../workbench/sources.ts';
import {compilerVersion} from '../src/compiler.ts';
import {compileCourt} from '../src/court/compile.ts';
import {guestOrigin} from '../src/preview/session.ts';

const [file, flag, origin, ...extra] = Bun.argv.slice(2);
if (!file || extra.length || !file.endsWith('.html') || Bun.version !== '1.4.5' ||
    flag !== undefined && (flag !== '--city-preview' || !origin))
  throw Error('Use Bun 1.4.5: bun --no-env-file --no-install tools/workbench.ts <new-output.html> [--city-preview <dedicated-origin>]');
if (origin && (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) || URL.parse(origin)?.origin !== origin))
  guestOrigin(origin);

const root = resolve(import.meta.dir, '..');
const read = (path: string) => readFile(join(root, path), 'utf8');
const hash = (source: string) => createHash('sha256').update(source).digest('base64');

async function bundle(name: string, define?: Record<string, string>) {
  const {outputs, metafile} = await Bun.build({
    root, entrypoints: [join(root, 'workbench', name)], target: 'browser', format: 'iife',
    minify: true, env: 'disable', allowUnresolved: [], metafile: true, define,
  });
  if (!metafile || outputs.length !== 1 || Object.values(metafile.outputs).some(o => o.imports.length))
    throw Error('Expected a self-contained browser script');
  for (const path of Object.keys(metafile.inputs))
    if (path.includes('node_modules/') && !path.includes('node_modules/zod/'))
      throw Error('Review dependency notices: ' + path);
  return outputs[0].text();
}

// One portable page for HTTPS or file:; no remote compiler or source fetch.
const worker = await bundle('worker.ts');
const script = await bundle('main.ts', {__WORKER__: JSON.stringify(worker), __CITY_PREVIEW__: JSON.stringify(origin ?? '')});
if (/<\/script/i.test(script)) throw Error('Unsafe script terminator');
const template = await read('workbench/index.html');
const style = template.match(/<style>([^<]+)<\/style>/)![1];
for (const region of regions) compileCourt(manifest(region), example(region));
const notices = await read('LICENSE') + '\nZod\n' + await read('node_modules/zod/LICENSE');
const html = template.replace('@VERSION@', compilerVersion).replace('@STYLE_HASH@', hash(style))
  .replace('@SCRIPT_HASH@', hash(script))
  .replace('@NOTICES@', () => Bun.escapeHTML(notices)).replace('@SCRIPT@', () => script);
await writeFile(file, html, {flag: 'wx'});
console.log(file, Buffer.byteLength(html), 'bytes');
