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
    }, data.district, data.kind);
    self.postMessage({draft, inputs: [...inputs].sort()}, {transfer: [draft.data.buffer]});
  } catch (error) {
    self.postMessage({error: error instanceof CourtError ? error.message.slice(0, 240) :
      'Could not read this selection. Check permissions and choose the source again.'});
  }
};
