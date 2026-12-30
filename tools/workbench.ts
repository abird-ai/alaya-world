import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {buildViewer, loopback} from '../workbench/profile.ts';
import {example, manifest, regions} from '../workbench/sources.ts';
import {compilerVersion} from '../src/compiler.ts';
import {compileCourt} from '../src/court/compile.ts';
import {guestOrigin} from '../src/preview/session.ts';

const [file, flag, origin, target, ...options] = Bun.argv.slice(2);
const usage = 'Use Bun 1.4.5: bun --no-env-file --no-install tools/workbench.ts <new-output.html>' +
  ' [--city-preview <dedicated-origin> | --build <origin> <previewPath> |' +
  ' --workspace <editor-origin> <viewer-origin> [--zurich] [--assist <origin>]]';
if (!file || !file.endsWith('.html') || Bun.version !== '1.4.5') throw Error(usage);
const hosted = flag === '--build';
const workspace = hosted ? {editor: origin, viewer: buildViewer(origin, target), zurich: false} :
  flag === '--workspace' && {editor: origin, viewer: target, zurich: options[0] === '--zurich'};
let assistOrigin: string | undefined;
if (hosted) {
  if (options.length) throw Error(usage);
} else if (workspace) {
  const {viewer} = workspace;
  if (!origin || !viewer || origin === viewer || !loopback(origin) || !loopback(viewer))
    throw Error('--workspace requires distinct canonical http://127.0.0.1:<port> origins with non-default ports');
  if (workspace.zurich) options.shift();
  if (options.length) {
    if (options.length !== 2 || options[0] !== '--assist') throw Error(usage);
    assistOrigin = options[1];
    if (!loopback(assistOrigin, 1024) || assistOrigin === origin || assistOrigin === viewer)
      throw Error('--assist requires a distinct canonical http://127.0.0.1:<port> origin with port 1024–65535');
  }
} else if (flag !== undefined) {
  if (flag !== '--city-preview' || !origin || target !== undefined) throw Error(usage);
  if (!loopback(origin)) guestOrigin(origin);
}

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

const worker = await bundle('worker.ts', {__WORKSPACE__: JSON.stringify(!!workspace)});
const script = await bundle('main.ts', {
  __WORKER__: JSON.stringify(worker),
  __CITY_PREVIEW__: JSON.stringify(hosted ? '' : workspace ? workspace.viewer : origin ?? ''),
  __HOSTED_BUILD__: JSON.stringify(hosted),
  __WORKSPACE__: JSON.stringify(workspace),
  __ASSIST__: JSON.stringify(assistOrigin ?? ''),
});
if (/<\/script/i.test(script)) throw Error('Unsafe script terminator');
let template = await read('workbench/index.html');
// Hosted Solo is embedded only. Remove the separate city and guest viewer links.
if (hosted) template = new HTMLRewriter().on('a[href*="?solo="], #cityPreview', {
  element(link) { link.remove(); },
}).transform(template);
if (workspace) {
  const policy = template.match(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/)?.[0];
  if (!policy?.includes("connect-src 'none';")) throw Error('Expected the portable workbench CSP');
  const sources = ['https://api.github.com', 'https://raw.githubusercontent.com'];
  if (assistOrigin) sources.push(assistOrigin);
  const network = `connect-src ${sources.join(' ')}; frame-src ${workspace.viewer};`;
  template = template.replace(policy, [
    policy.replace("connect-src 'none';", network),
    `<meta name="alaya-editor" content="${workspace.editor}">`,
    `<meta name="alaya-viewer" content="${workspace.viewer}">`,
    ...(workspace.zurich ? ['<meta name="alaya-lake" content="zurich">'] : []),
  ].join('\n'));
}
const style = template.match(/<style>([^<]+)<\/style>/)![1];
for (const region of regions) compileCourt(manifest(region), example(region));
const notices = await read('LICENSE') + '\nZod\n' + await read('node_modules/zod/LICENSE');
const html = template.replace('@VERSION@', compilerVersion).replace('@STYLE_HASH@', hash(style))
  .replace('@SCRIPT_HASH@', hash(script))
  .replace('@NOTICES@', () => Bun.escapeHTML(notices)).replace('@SCRIPT@', () => script);
await writeFile(file, html, {flag: 'wx'});
console.log(file, Buffer.byteLength(html), 'bytes');
