import {McpServer, ResourceTemplate} from '@modelcontextprotocol/server';
import {serveStdio, StdioServerTransport} from '@modelcontextprotocol/server/stdio';
import {z} from 'zod';
import {compilerVersion, CourtError, slug} from '../compiler.ts';
import {operations, type Operation, type workspace} from '../workspace.ts';
import {previewTools, type createPreview, type PreviewTool} from './session.ts';

const inputSchema = z.strictObject({district: slug.describe('Local directory name under districts/')});

export function serve(run: ReturnType<typeof workspace>, preview?: ReturnType<typeof createPreview>) {
  if (preview) process.stdin.once('end', preview.close);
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
    if (preview) {
      for (const tool of Object.keys(previewTools) as PreviewTool[]) {
        server.registerTool('preview_' + tool, previewTools[tool], async (args, ctx) => {
          try {
            const result = await preview.call(tool, args, ctx.mcpReq.signal);
            return {structuredContent:result, content:[{type:'text', text:JSON.stringify(result)}]};
          } catch (error) {
            const text = error instanceof CourtError ? error.message : 'Preview operation failed';
            return {isError:true, content:[{type:'text', text}]};
          }
        });
      }
      server.registerResource('scene', new ResourceTemplate('alaya-preview://capture/{id}', {list:undefined}),
        {mimeType:'image/jpeg', description:'Latest approved Solo scene frame, replaced on capture or disconnect.'},
        uri => ({contents:[preview.read(uri.href)]}));
    }
    return server;
  }, {transport: new StdioServerTransport(process.stdin, process.stdout, {maxBufferSize: 65536})});
}
