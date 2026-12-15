import {McpServer} from '@modelcontextprotocol/server';
import {serveStdio, StdioServerTransport} from '@modelcontextprotocol/server/stdio';
import {z} from 'zod';
import {compilerVersion, slug} from './court.ts';
import {CourtError, operations, type Operation, type workspace} from './index.ts';

const inputSchema = z.strictObject({district: slug.describe('Local directory name under districts/')});

export function serve(run: ReturnType<typeof workspace>) {
  return serveStdio(() => {
    const server = new McpServer({name: 'alaya-world', version: compilerVersion});
    for (const operation of Object.keys(operations) as Operation[]) {
      server.registerTool('world_' + operation, {
        description: operations[operation], inputSchema,
        annotations: {readOnlyHint: operation !== 'build', destructiveHint: false, idempotentHint: true, openWorldHint: false},
      }, ({district}) => {
        try {
          const result = run(operation, district);
          return {structuredContent: result, content: [{type: 'text', text: JSON.stringify(result)}]};
        } catch (error) {
          const text = error instanceof CourtError ? error.message : 'Court operation failed';
          return {isError: true, content: [{type: 'text', text}]};
        }
      });
    }
    return server;
  }, {transport: new StdioServerTransport(process.stdin, process.stdout, {maxBufferSize: 65536})});
}
