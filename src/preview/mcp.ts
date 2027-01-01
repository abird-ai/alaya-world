import {McpServer, ResourceTemplate} from '@modelcontextprotocol/server';
import {serveStdio, StdioServerTransport} from '@modelcontextprotocol/server/stdio';
import {z} from 'zod';
import {compilerVersion, CourtError, slug} from '../compiler.ts';
import {sourceLimit} from '../source.ts';
import {operations, type Operation, type workspace} from '../workspace.ts';
import {previewTools, type createPreview, type PreviewTool} from './session.ts';

const inputSchema = z.strictObject({district: slug.describe('Local directory name under districts/')});

// Explicit opt-in only. The activity tool receives no workspace, path,
// preview or save handle.
type ActivityCommand = (args: string[], source?: string) => string;
export function activitySourceTool(command: ActivityCommand) {
  const text = z.string().min(1).max(sourceLimit);
  const binding = {frame:z.string().min(1).max(128), walk:z.string().min(1).max(128)};
  const read = {...binding, source:text.describe('Exact Activities 1 JSON text')};
  const change = {...read, base:z.string().regex(/^[a-f0-9]{64}$/), id:slug};
  const inputSchema = z.strictObject({request:z.discriminatedUnion('action', [
    z.strictObject({action:z.literal('discover')}),
    z.strictObject({action:z.literal('compose'), ...binding,
      at:z.strictObject({x:z.number(),z:z.number(),angle:z.number()}).optional()}),
    z.strictObject({action:z.enum(['validate','inspect']), ...read}),
    z.strictObject({action:z.literal('revise'), ...change, fields:text.describe('JSON object text replacing named fields')}),
    z.strictObject({action:z.literal('remove'), ...change}),
  ])});
  function call({request}: z.output<typeof inputSchema>) {
    const args: string[] = [request.action];
    if ('frame' in request) args.push(request.frame, request.walk);
    if ('at' in request && request.at) args.push(String(request.at.x), String(request.at.z), String(request.at.angle));
    if ('base' in request) args.push(request.base, request.id);
    if ('fields' in request) args.push(request.fields);
    try {
      const output = command(args, 'source' in request ? request.source : undefined);
      const result = 'base' in request || request.action === 'compose' ? {source:output} : JSON.parse(output);
      return {structuredContent:result, content:[{type:'text' as const, text:JSON.stringify(result)}]};
    } catch (error) {
      const text = error instanceof Error ? error.message.slice(0,256) : 'Activity source refused';
      return {isError:true, content:[{type:'text' as const, text}]};
    }
  }
  return ['world_activity_source', {
    description:'Discover, inspect or propose local Activities 1 JSON. No files, execution, preview or publication.', inputSchema,
    annotations:{readOnlyHint:true, destructiveHint:false, idempotentHint:true, openWorldHint:false},
  }, call] as const;
}

export function serve(run: ReturnType<typeof workspace>, preview?: ReturnType<typeof createPreview>, activities?: ActivityCommand) {
  if (preview) process.stdin.once('end', preview.close);
  return serveStdio(() => {
    const server = new McpServer({name: 'alaya-world', version: compilerVersion});
    if (activities) server.registerTool(...activitySourceTool(activities));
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
