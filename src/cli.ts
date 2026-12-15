#!/usr/bin/env bun
import {compilerVersion, CourtError, operations, workspace, type Operation} from './index.ts';

const args = process.argv.slice(2);
const root = args[0] === '--workspace' ? args.splice(0, 2)[1] : process.cwd();
const [command, district, ...extra] = args;
const usage = 'alaya-world ' + compilerVersion + '\n  alaya-world [--workspace <region>] inspect|validate|build <district>\n  alaya-world [--workspace <region>] mcp';
try {
  if (!root) throw new CourtError(usage);
  if (command === '--help' || !command) {
    console.log(usage);
  } else if (command === 'mcp' && args.length === 1) {
    const {serve} = await import('./mcp.ts');
    serve(workspace(root));
  } else if (Object.hasOwn(operations, command) && district && !extra.length) {
    console.log(JSON.stringify(workspace(root)(command as Operation, district)));
  } else {
    throw new CourtError(usage);
  }
} catch (error) {
  console.error(error instanceof CourtError ? error.message : 'Could not start the authoring tools');
  process.exitCode = 1;
}
