#!/usr/bin/env bun
import {createInterface} from 'node:readline';
import {setTimeout as delay} from 'node:timers/promises';
import {areaLimit} from '../packages/sdk/src/areas.ts';
import {cityAreas, cityCatalog, cityCells, cityPackage, type compileCity, compilerVersion, CourtError, createPreview, operations, workspace, type Operation} from './index.ts';
import {pinnedGuestOrigin, type PreviewTool} from './preview/session.ts';

export * from './index.ts';

const usage = `alaya-world ${compilerVersion}
  alaya-world [--workspace <region>] inspect|validate|build <district>
  alaya-world [--workspace <region>] city|areas|package <district>
  alaya-world [--workspace <region>] cells <district> <level>
  alaya-world [--workspace <region>] assemble|sectors <district> <geography> <new-directory>
  alaya-world [--workspace <region>] rejoin <district> <candidate> <new-directory>
  alaya-world catalog <region> <district> [<region> <district> ...]
  alaya-world [--workspace <region>] mcp [--activities | --preview <loopback-origin>]
  alaya-world mcp --assist <editor-origin> <port>
  alaya-world [--workspace <region>] preview <loopback-origin> [--watch <district>]` +
  (pinnedGuestOrigin ? `\n  Pinned guest alternative to <loopback-origin>: ${pinnedGuestOrigin}` : '');
const errorText = (error: unknown) => error instanceof CourtError ? error.message : 'Court operation failed';

function cityJSON({places,layout,...map}: ReturnType<typeof compileCity>) {
  // One row per stop keeps location edits reviewable in selected snapshots.
  const fields = Object.entries(map).filter(([,v]) => v !== undefined).map(([key,value]) => '  '+JSON.stringify(key)+': '+JSON.stringify(value));
  if (layout) {
    const parts = Object.entries(layout).filter(([,v]) => v !== undefined)
      .map(([key,value]) => '    '+JSON.stringify(key)+': '+JSON.stringify(value));
    fields.push('  "layout": {\n'+parts.join(',\n')+'\n  }');
  }
  fields.push('  "places": [\n'+places.map(p => '    '+JSON.stringify(p)).join(',\n')+'\n  ]');
  return '{\n'+fields.join(',\n')+'\n}';
}

async function interactive(preview: ReturnType<typeof createPreview>) {
  const lines = createInterface({input:process.stdin});
  try {
    console.log(JSON.stringify(await preview.call('status', {})));
    for await (const line of lines) {
      const [tool, ...rest] = line.trim().split(' ');
      const input = rest.join(' ');
      try {
        const result = tool === 'read' ? preview.read(input) : await preview.call(tool as PreviewTool, JSON.parse(input || '{}'));
        console.log(JSON.stringify(result));
        if (tool === 'close') break;
      } catch (error) { console.log(JSON.stringify({error:errorText(error)})); }
    }
  } finally { lines.close(); preview.close(); }
}

// Exclusive CLI mode. The browser and MCP cannot start a watch or choose paths.
async function watchPreview(run: ReturnType<typeof workspace>, app: string, district: string) {
  const initial = run.compile(district).summary.root;
  const preview = createPreview(run, app, process.env.ALAYA_WORLD_PAIR ?? '');
  const print = (data: object) => console.log(JSON.stringify(data));
  let watcher: ReturnType<typeof run.watchDistrict> | undefined;
  let dirty = false, pending = '', failed = false;
  try {
    print({...await preview.call('status', {}), district, root: initial});
    for (;;) {
      // Status is local. No browser traffic or compilation while idle.
      await delay(300);
      const status = await preview.call('status', {});
      if (!status.connected) {
        if ('closed' in status) return;
        continue;
      }
      const {session} = status;
      if (!watcher) {
        watcher = run.watchDistrict(district, () => { dirty = true; });
        watcher.on('error', () => { failed = true; });
        watcher.on('close', () => { failed = true; });
        // Hold the exact root shown before pairing through the initial open.
        await preview.call('open', {session, district, nextRoot: initial});
        pending = initial;
        continue;
      }
      if (failed) throw new CourtError('District watch ended; restart the preview');
      if (!pending && !dirty) continue;
      const state = await preview.call('observe', {session});
      if (state.pending) continue;
      const active = state.active;
      if (pending) {
        if (state.phase === 'ready' && active?.root !== pending) throw new CourtError('Unexpected watch selection');
        print({phase: state.phase, root: active?.root, generation: active?.generation, worker: active?.worker});
        pending = '';
      }
      if (!active) throw new CourtError('Initial preview refused');
      if (!dirty || active.visitor.moving || active.visitor.pose !== 'stand') continue;
      dirty = false;
      try {
        const nextRoot = run.compile(district).summary.root;
        if (nextRoot === active.root) continue;
        await preview.call('update', {session, district, nextRoot, root: active.root, generation: active.generation});
        pending = nextRoot;
      } catch (error) { print({error: errorText(error)}); }
    }
  } finally { watcher?.close(); preview.close(); }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--assist')) {
    if (args.length !== 4 || args[0] !== 'mcp' || args[1] !== '--assist') throw new CourtError(usage);
    const {serveAssist} = await import('./preview/assist.ts');
    serveAssist(args[2], args[3]);
    return;
  }
  const root = args[0] === '--workspace' ? args.splice(0, 2)[1] : process.cwd();
  const [command, district, ...extra] = args;
  if (!root) throw new CourtError(usage);
  if (command === '--help' || !command) {
    console.log(usage);
  } else if (command === 'city' && district && !extra.length) {
    console.log(cityJSON(workspace(root).city(district)));
  } else if (command === 'cells' && district && extra.length === 1) {
    if (!/^(0|[1-9]\d?)$/.test(extra[0]!)) throw new CourtError('Expected an integer Earth level');
    console.log(JSON.stringify(cityCells(workspace(root).city(district),Number(extra[0])),null,2));
  } else if (command === 'areas' && district && !extra.length) {
    const parts = cityAreas(workspace(root).city(district));
    const rows = Array.from(parts, ([key,{length:bytes}]) => ({key,bytes,remaining:areaLimit-bytes}));
    console.log(JSON.stringify(rows,null,2));
  } else if (command === 'package' && district && !extra.length) {
    process.stdout.write(cityPackage(workspace(root).city(district)));
  } else if ((command === 'assemble' || command === 'sectors' || command === 'rejoin') && district && extra.length === 2) {
    console.log(JSON.stringify(await workspace(root)[command](district, extra[0]!, extra[1]!)));
  } else if (command === 'catalog' && args.length > 1 && args.length <= 65 && args.length % 2 === 1) {
    const cities = [];
    for (let i = 1; i < args.length; i += 2) cities.push(workspace(args[i]!).city(args[i+1]!));
    const catalog = cityCatalog(cities);
    const entries = Object.entries(catalog.cities).map(([id,c]) =>
      '  '+JSON.stringify(id)+': '+cityJSON(c).replaceAll('\n','\n  '));
    console.log('{"schema":'+catalog.schema+',"cities":{\n'+entries.join(',\n')+'\n}}');
  } else if (command === 'mcp' && district === '--activities' && !extra.length) {
    const {serve} = await import('./preview/mcp.ts');
    const {activityCommand} = await import('../tools/activities.ts');
    serve(workspace(root), undefined, activityCommand);
  } else if (command === 'mcp' && (args.length === 1 || district === '--preview' && extra.length === 1)) {
    const {serve} = await import('./preview/mcp.ts');
    const run = workspace(root);
    serve(run, district ? createPreview(run, extra[0], process.env.ALAYA_WORLD_PAIR ?? '') : undefined);
  } else if (command === 'preview' && district && extra.length === 2 && extra[0] === '--watch') {
    await watchPreview(workspace(root), district, extra[1]);
  } else if (command === 'preview' && district && !extra.length) {
    await interactive(createPreview(workspace(root), district, process.env.ALAYA_WORLD_PAIR ?? ''));
  } else if (Object.hasOwn(operations, command) && district && !extra.length) {
    console.log(JSON.stringify(workspace(root)(command as Operation, district)));
  } else {
    throw new CourtError(usage);
  }
}

if (import.meta.main) {
  try { await main(); }
  catch (error) {
    console.error(errorText(error));
    process.exitCode = 1;
  }
}
