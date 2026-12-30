import type {buildDraft} from '../src/browser.ts';
import type {Selection} from './worker.ts';

declare const __WORKER__: string;
export type Draft = Awaited<ReturnType<typeof buildDraft>>;
export function guestCourt(draft: Draft) {
  return draft.kind === 'court' && draft.reader === 2 && draft.destination === 'sg-promontory' &&
    draft.frame === 'sg-promontory-v1';
}

export interface BuildResult {
  draft: Draft;
  inputs: Map<string, string>;
  used: Map<string, File>;
  sources: Map<string, File>;
  patch: Blob;
  paths: string[];
  mounted: boolean;
  heightPath?: string;
  paintPath?: string;
  // One group per fully described source file, not per changed value.
  highlights: string[][];
}
type Reply = BuildResult | {error: string} | {digest: Uint8Array<ArrayBuffer>};
export class BuildSourceError extends Error {}

export function runBuild(selection: Selection, signal: AbortSignal): Promise<BuildResult> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    let url: string | undefined, worker: Worker | undefined;
    let done = false;
    const cancel = () => fail(signal.reason);
    const timer = setTimeout(() => fail(Error('Build timed out. Check the source or use the CLI.')), 30000);
    function close() {
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    }
    function fail(error: unknown) {
      if (done) return;
      close();
      reject(error);
    }
    try {
      url = URL.createObjectURL(new Blob([__WORKER__], {type: 'text/javascript'}));
      worker = new Worker(url);
      signal.addEventListener('abort', cancel);
      worker.onerror = () => fail(Error('Could not start the compiler. Try the CLI instead.'));
      worker.onmessageerror = () => fail(Error('Could not read the build. Try the CLI instead.'));
      worker.onmessage = async ({data, ports}: MessageEvent<Reply>) => {
        const port = ports?.[0];
        if (done) return port?.close();
        if ('digest' in data) {
          // Opaque workers may need the secure page's Web Crypto.
          try {
            const hash = await crypto.subtle.digest('SHA-256', data.digest);
            if (!done) port.postMessage(hash);
          } catch {
            fail(Error('Cannot verify this build. Try the CLI instead.'));
          } finally { port?.close(); }
          return;
        }
        if ('error' in data) return fail(new BuildSourceError(data.error));
        close();
        resolve(data);
      };
      worker.postMessage(selection);
    } catch { fail(Error('Cannot open this snapshot. Try the CLI instead.')); }
  });
}
