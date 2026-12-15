import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parseRegistry, parseRegion, parseSources, matchRegion} from '../src/source.ts';

async function json(path: string | URL): Promise<unknown> {
  const data = await readFile(path, 'utf8');
  if (Buffer.byteLength(data) > 1024 * 1024) throw Error('Metadata exceeds 1 MiB: ' + path);
  return JSON.parse(data);
}

try {
  const registry = parseRegistry(await json(new URL('../atlas/sources.json', import.meta.url)));
  console.log('Source registry: ' + registry.length + ' unique regional registrations');
  for (const directory of process.argv.slice(2)) {
    const root = resolve(directory);
    const region = parseRegion(await json(resolve(root, 'region.json')));
    matchRegion(registry, region);
    const sources = parseSources(await json(resolve(root, 'sources.json')));
    console.log(region.id + ': planned, ' + sources.length + ' candidate references (metadata only)');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
