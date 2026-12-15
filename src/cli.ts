#!/usr/bin/env bun
import {createInterface} from 'node:readline';
import {compilerVersion, CourtError, createPreview, operations, workspace, type Operation} from './index.ts';
import type {PreviewTool} from './preview.ts';

const args = process.argv.slice(2);
const root = args[0] === '--workspace' ? args.splice(0, 2)[1] : process.cwd();
const [command, district, ...extra] = args;
const usage = `alaya-world ${compilerVersion}
  alaya-world [--workspace <region>] inspect|validate|build <district>
  alaya-world [--workspace <region>] mcp [--preview <loopback-origin>]
  alaya-world [--workspace <region>] preview <loopback-origin>`;
const errorText = (error: unknown) => error instanceof CourtError ? error.message : 'Court operation failed';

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

try {
  if (!root) throw new CourtError(usage);
  if (command === '--help' || !command) {
    console.log(usage);
  } else if (command === 'mcp' && (args.length === 1 || district === '--preview' && extra.length === 1)) {
    const {serve} = await import('./mcp.ts');
    const run = workspace(root);
    serve(run, district ? createPreview(run, extra[0], process.env.ALAYA_WORLD_PAIR ?? '') : undefined);
  } else if (command === 'preview' && district && !extra.length) {
    await interactive(createPreview(workspace(root), district, process.env.ALAYA_WORLD_PAIR ?? ''));
  } else if (Object.hasOwn(operations, command) && district && !extra.length) {
    console.log(JSON.stringify(workspace(root)(command as Operation, district)));
  } else {
    throw new CourtError(usage);
  }
} catch (error) {
  console.error(errorText(error));
  process.exitCode = 1;
}
