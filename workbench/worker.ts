import {z} from 'zod';
import {buildDraft} from '../src/browser.ts';
import {CourtError} from '../src/compiler.ts';
import {sourceLimit} from '../src/regional.ts';

z.config({jitless: true});
export interface Selection {
  files: Map<string, File>;
  district: string;
  kind: 'court' | 'city';
}

// Chromium's opaque blob worker lacks Web Crypto. Use its owning secure
// document, not a second hashing implementation or a network service.
function pageDigest(bytes: Uint8Array<ArrayBuffer>) {
  return new Promise<ArrayBuffer>(resolve => {
    const {port1, port2} = new MessageChannel();
    port1.onmessage = ({data}) => { port1.close(); resolve(data); };
    self.postMessage({digest: bytes}, {transfer: [port2]});
  });
}

self.onmessage = async ({data}: MessageEvent<Selection>) => {
  try {
    const reader = new FileReaderSync();
    // Bound total decoded inputs, including repeated references.
    let remaining = 4 * 1024 * 1024;
    const inputs = new Set<string>();
    const draft = await buildDraft(path => {
      if (path !== 'region.json') inputs.add(path);
      const file = data.files.get(path);
      if (!file || file.size > sourceLimit || (remaining -= file.size) < 0)
        throw new CourtError('Missing or oversized input: ' + path);
      const bytes = new Uint8Array(reader.readAsArrayBuffer(file));
      if (bytes.length !== file.size) throw new CourtError('File changed. Choose the source again.');
      return bytes;
    }, data.district, data.kind, crypto.subtle ? undefined : pageDigest);
    self.postMessage({draft, inputs: [...inputs].sort()}, {transfer: [draft.data.buffer]});
  } catch (error) {
    self.postMessage({error: error instanceof CourtError ? error.message.slice(0, 240) :
      'Could not read this selection. Check permissions and choose the source again.'});
  }
};
