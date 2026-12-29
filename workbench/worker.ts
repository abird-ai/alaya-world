import {z} from 'zod';
import {buildDraft} from '../src/browser.ts';
import {CourtError} from '../src/compiler.ts';
import {sourceLimit} from '../src/regional.ts';
import {sourcePatch} from './patch.ts';
import {shapePreset} from './shape.ts';

declare const __WORKSPACE__: boolean;

z.config({jitless: true});
export interface Selection {
  files: Map<string, File>;
  edits: Map<string, File>;
  before?: Map<string, string>;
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
    const inputs = new Map<string, string>(), sources = new Map<string, File>(), changes = new Map<string, string>();
    // An edited layout may switch to a different, already available library file.
    const used = new Set<string>();
    const utf8 = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
    const folder = 'districts/' + data.district + '/';
    let citySource: Uint8Array | undefined, library: Uint8Array | undefined;
    let mounted = false;
    const draft = await buildDraft(path => {
      const original = data.files.get(path);
      const edit = path !== 'region.json' && original ? data.edits.get(path) : undefined;
      const file = edit ?? original;
      if (!file || file.size > sourceLimit || (remaining -= file.size) < 0)
        throw new CourtError('Missing or oversized input: ' + path);
      const bytes = new Uint8Array(reader.readAsArrayBuffer(file));
      if (bytes.length !== file.size) throw new CourtError('File changed. Choose the source again.');
      if (__WORKSPACE__) {
        if (data.before) used.add(path);
        if (path === folder + 'city.json') citySource = bytes;
        if (path === folder + 'art/details.json') library = bytes;
      }
      // Capture originals during the unedited build. Never reopen files on
      // disk to make a patch, or include the manifest or unused neighbours.
      if (!data.edits.size && path !== 'region.json') inputs.set(path, utf8.decode(bytes));
      if (edit && !sources.has(path)) {
        sources.set(path, new File([bytes], path.split('/').pop()!));
        if (data.before) {
          const before = data.before.get(path);
          if (before === undefined) throw new CourtError('Build the original before editing ' + path);
          const change = sourcePatch(path, before, utf8.decode(bytes));
          if (change) changes.set(path, change);
        }
      }
      return bytes;
    }, data.district, data.kind, crypto.subtle ? undefined : pageDigest, __WORKSPACE__ ? layout => {
      // A consumed library alone doesn't identify the drawing on this mount.
      if (!layout || !citySource || !library ||
          JSON.parse(new TextDecoder().decode(citySource)).art?.details !== 'art/details.json') return;
      const preset = shapePreset(folder + 'art/details.json', utf8.decode(library));
      if (preset?.id === 'toll-canopy') {
        const span = layout.peninsula?.span;
        mounted = span?.place === 'sf-golden-gate-bridge' && span.toll?.booths.canopy === preset.id;
      } else if (preset?.id === 'crest-lamp') {
        const run = layout.marina?.runs.find(r => r.way === layout.ways.barrage);
        mounted = !!run && 'detail' in run && run.detail.model === preset.id &&
          run.detail.mounts.reduce((count, row) => count + row.length, 0) === 20;
      }
    } : undefined);
    for (const path of data.edits.keys()) {
      if (!sources.has(path)) throw new CourtError('This build no longer uses ' + path + '. Check your edits.');
    }
    const paths = [...changes.keys()].sort();
    const patch = new Blob(paths.map(path => changes.get(path)!), {type: 'text/x-patch'});
    self.postMessage({draft, inputs, sources, patch, paths, mounted, used}, {transfer: [draft.data.buffer]});
  } catch (error) {
    self.postMessage({error: error instanceof CourtError ? error.message.slice(0, 240) :
      'Could not read this selection. Check permissions and choose the source again.'});
  }
};
