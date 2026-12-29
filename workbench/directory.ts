import {sourceLimit} from '../src/source.ts';
import {entryLimit, folderFile, sourcePath} from './folder.ts';
import {repository, type Snapshot} from './sources.ts';

export class SaveConflict extends Error {
  constructor(readonly reason: 'changed' | 'replaced' | 'unverified', readonly baseline: string, options?: ErrorOptions) {
    super(reason === 'changed' ? 'File changed on disk. Reopen the folder.' :
      reason === 'replaced' ? 'File moved or replaced. Reopen the folder.' :
      'Could not verify the save. Check the file on disk and reopen the folder.', options);
    this.name = 'SaveConflict';
  }
}

export interface LocalProject {
  readonly snapshot: Snapshot;
  reopen(): Promise<LocalProject>;
  readonly saves: ReadonlyMap<string, {original: string; text: string}>;
  // Successful builds pin consumed originals in snapshot.index before offering Save.
  save(path: string, before: string, after: File, isCurrent?: () => boolean): Promise<void>;
}

// File System Access extensions aren't in the shared Bun and DOM types.
interface SourceHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  isSameEntry(other: SourceHandle): Promise<boolean>;
  requestPermission(options: {mode: 'readwrite'}): Promise<string>;
  createWritable(options: {mode: 'exclusive'}): Promise<{
    write(file: File): Promise<void>;
    close(): Promise<void>;
    abort(): Promise<void>;
  }>;
}
interface Directory {
  kind: 'directory';
  name: string;
  isSameEntry(other: Directory): Promise<boolean>;
  values(): AsyncIterable<Directory | SourceHandle>;
  getDirectoryHandle(name: string): Promise<Directory>;
  getFileHandle(name: string): Promise<SourceHandle>;
}
declare const window: {
  top: unknown;
  origin: string;
  isSecureContext: boolean;
  navigator: {userActivation: {isActive: boolean}};
  showDirectoryPicker(options: {mode: 'read'; startIn?: Directory}): Promise<Directory>;
};

export function directorySupported() {
  return typeof window !== 'undefined' && window.isSecureContext && window.top === window &&
    window.origin !== 'null' && typeof window.showDirectoryPicker === 'function' &&
    typeof window.navigator?.userActivation?.isActive === 'boolean';
}

function requireClick() {
  if (!directorySupported()) throw Error('Open the editor in a secure tab with folder access, or use downloads.');
  if (!window.navigator.userActivation.isActive) throw Error('Choose Open or Save again.');
}

// Fatal UTF-8 with the BOM retained is one-to-one with the worker's source bytes.
const utf8 = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
export async function sourceText(file: File) {
  if (file.size > sourceLimit) return;
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength !== file.size) return;
  try { return utf8.decode(bytes); } catch { return; }
}

async function fileHandle(root: Directory, path: string, signal?: AbortSignal) {
  const parts = path.split('/'), name = parts.pop()!;
  for (const part of parts) {
    root = await root.getDirectoryHandle(part);
    signal?.throwIfAborted();
  }
  return root.getFileHandle(name);
}

async function check(root: Directory, path: string, handle: SourceHandle, expected: string, modified?: number) {
  const current = await fileHandle(root, path);
  if (!await handle.isSameEntry(current)) throw new SaveConflict('replaced', expected);
  const file = await current.getFile();
  if ((modified !== undefined && modified !== file.lastModified) || await sourceText(file) !== expected)
    throw new SaveConflict('changed', expected);
  return file.lastModified;
}

type FolderFile = ReturnType<typeof folderFile>;

async function indexDirectory(root: Directory) {
  const files: FolderFile[] = [];
  const targets = new Map<string, {handle: SourceHandle; modified: number}>();
  let remaining = entryLimit;
  async function add(path: string, handle: SourceHandle) {
    const file = await handle.getFile();
    files.push(folderFile(path, file));
    if (path !== 'region.json') targets.set(path, {handle, modified: file.lastModified});
  }
  async function scan(dir: Directory, prefix: string, depth: number) {
    for await (const entry of dir.values()) {
      if (--remaining < 0) throw Error('Too many folder entries. Use the CLI for this workspace.');
      const path = prefix + '/' + entry.name;
      if (entry.kind === 'directory') {
        if (depth < 2 && /^[a-z][a-z0-9-]{0,47}$/.test(entry.name)) await scan(entry, path, depth + 1);
      } else if (sourcePath.test(path)) await add(path, entry);
    }
  }
  await add('region.json', await root.getFileHandle('region.json').catch(error => {
    if (error.name === 'NotFoundError') throw Error('Choose the repository root containing region.json.');
    throw error;
  }));
  for (const name of ['districts', 'library']) {
    const dir = await root.getDirectoryHandle(name).catch(error => {
      if (error.name !== 'NotFoundError') throw error;
    });
    if (dir) await scan(dir, name, 0);
  }
  const snapshot = await repository(files);
  if (!snapshot.districts.length) targets.clear();
  return {snapshot, targets};
}

export async function pickOriginal(paths: Iterable<string>, signal: AbortSignal): Promise<Snapshot> {
  signal.throwIfAborted();
  requireClick();
  const requested = new Set<string>();
  for (const path of paths) {
    if (requested.size >= entryLimit) throw Error('Too many original files. Use the CLI for this workspace.');
    if (typeof path !== 'string' || (path !== 'region.json' && !sourcePath.test(path)))
      throw Error('Invalid original source path.');
    if (requested.has(path)) throw Error('Duplicate source path: ' + path);
    requested.add(path);
  }
  if (!requested.has('region.json')) throw Error('The original inputs must include region.json.');

  signal.throwIfAborted();
  const root = await window.showDirectoryPicker({mode: 'read'});
  signal.throwIfAborted();
  const files: FolderFile[] = [];
  for (const path of requested) {
    try {
      const handle = await fileHandle(root, path, signal);
      signal.throwIfAborted();
      const file = await handle.getFile();
      signal.throwIfAborted();
      files.push(folderFile(path, file));
    } catch {
      signal.throwIfAborted();
      throw Error(`Could not read ${path}. Choose the original repository folder.`);
    }
  }
  const snapshot = await repository(files);
  signal.throwIfAborted();
  return snapshot;
}

export async function pickDirectory(): Promise<LocalProject> {
  requireClick();
  return openDirectory(await window.showDirectoryPicker({mode: 'read'}));
}

async function openDirectory(root: Directory): Promise<LocalProject> {
  const {snapshot, targets} = await indexDirectory(root);
  // A shared file can outlive the layout it was saved from.
  const saves = new Map<string, {original: string; text: string}>();
  async function reopen() {
    requireClick();
    const selected = await window.showDirectoryPicker({mode: 'read', startIn: root});
    if (!await root.isSameEntry(selected)) throw Error('Choose the same folder to reopen this project.');
    return openDirectory(selected);
  }
  let saving = false;
  async function save(path: string, before: string, after: File, isCurrent?: () => boolean) {
    function requireCurrent() {
      if (isCurrent && !isCurrent()) throw Error('Save cancelled.');
    }
    requireClick();
    const target = targets.get(path), original = snapshot.index.get(path);
    if (!target || !original || typeof before !== 'string' || after?.name !== target.handle.name ||
      original.size > sourceLimit || after.size > sourceLimit) throw Error('Choose a source edit from a successful build.');
    if (saving) throw Error('Wait for the current save to finish.');
    const {handle, modified} = target;
    const baseline = saves.get(path)?.text ?? before;
    let closing = false;
    saving = true;
    try {
      if (typeof handle.requestPermission !== 'function' || typeof handle.createWritable !== 'function' ||
        typeof handle.isSameEntry !== 'function')
        throw Error('This browser cannot save to the folder. Use the file download instead.');
      requireCurrent();
      if (await handle.requestPermission({mode: 'readwrite'}) !== 'granted')
        throw Error('Write permission denied. Use the file download instead.');
      requireCurrent();
      const next = await sourceText(after);
      requireCurrent();
      if (next === undefined) throw Error('Choose a readable UTF-8 source edit.');
      await check(root, path, handle, baseline, modified);
      requireCurrent();
      if (await sourceText(original) !== before) throw Error('Original input changed. Reopen the folder.');
      requireCurrent();
      // Older browsers may ignore exclusive mode. A native writer can still race close().
      const stream = await handle.createWritable({mode: 'exclusive'});
      try {
        requireCurrent();
        await stream.write(after);
        requireCurrent();
        await check(root, path, handle, baseline, modified);
        requireCurrent();
        closing = true;
        await stream.close();
      } catch (error) {
        await stream.abort().catch(() => {});
        throw error;
      }
      target.modified = await check(root, path, handle, next);
      saves.set(path, {original: before, text: next});
    } catch (error) {
      // Once close starts even a permission or abort error leaves the disk state uncertain.
      if (closing) {
        targets.delete(path);
        throw new SaveConflict('unverified', baseline);
      }
      if (error instanceof DOMException) {
        if (error.name === 'NoModificationAllowedError') throw Error('File busy. Close other writers and try again.');
        if (error.name === 'NotAllowedError' || error.name === 'SecurityError')
          throw Error('File access lost. Reopen the folder or use the file download.');
        if (error.name === 'AbortError') throw Error('Save cancelled.');
        if (error.name === 'NotFoundError' || error.name === 'TypeMismatchError')
          throw new SaveConflict('replaced', baseline, {cause: error});
        throw Error('Save failed. Check the file on disk and reopen the folder.');
      }
      throw error;
    } finally { saving = false; }
  }
  return {snapshot, save, reopen, saves};
}
