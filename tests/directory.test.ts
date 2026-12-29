import {afterEach, expect, test} from 'bun:test';
import {directorySupported, pickDirectory, SaveConflict} from '../workbench/directory.ts';
import {json, manifest, regions} from '../workbench/sources.ts';

const prior = Object.getOwnPropertyDescriptor(globalThis, 'window');
afterEach(() => {
  if (prior) Object.defineProperty(globalThis, 'window', prior);
  else Reflect.deleteProperty(globalThis, 'window');
});

function folder(name: string, ...entries: {name: string; kind: string}[]) {
  async function find(key: string) {
    const entry = entries.find(item => item.name === key);
    if (!entry) throw new DOMException('Missing', 'NotFoundError');
    return entry;
  }
  return {name, kind: 'directory', getDirectoryHandle: find, getFileHandle: find,
    async isSameEntry(other: unknown) { return this === other; }, async *values() { yield* entries; }};
}

const path = 'districts/pond/court.json', before = '\uFEFF{}\r\n';
const file = (text: string) => new File([text], 'court.json', {lastModified: 42});
function editor() {
  const disk = {file: file(before), permission: 'granted', modes: [] as string[], replaced: false,
    duringRead() {}, duringWrite() {}, afterClose() {}};
  const source = {
    name: 'court.json', kind: 'file', async getFile() { disk.duringRead(); return disk.file; },
    async isSameEntry(other: unknown) { return other === this && !disk.replaced; },
    async requestPermission({mode}: {mode: string}) { disk.modes.push(mode); return disk.permission; },
    async createWritable({mode}: {mode: string}) {
      disk.modes.push(mode);
      let staged: File;
      return {
        async write(edit: File) { staged = edit; disk.duringWrite(); },
        async close() { disk.file = staged; disk.afterClose(); },
        async abort() { disk.modes.push('abort'); },
      };
    },
  };
  const region = {name: 'region.json', kind: 'file', async getFile() { return new File([json(manifest(regions[0]))], this.name); }};
  const root = folder('fork', region, folder('districts', folder('pond', source,
    {kind: 'directory', name: '.git'}, {kind: 'file', name: 'script.js'}, folder('art', {kind: 'directory', name: 'deep'}))));
  const page = {
    isSecureContext: true, origin: 'https://editor.example', get top(): unknown { return this; },
    navigator: {userActivation: {isActive: true}},
    startIn: undefined as typeof root | undefined,
    async showDirectoryPicker({mode, startIn}: {mode: string; startIn?: typeof root}) {
      disk.modes.push(mode);
      this.startIn = startIn;
      return root;
    },
  };
  Object.defineProperty(globalThis, 'window', {value: page, configurable: true});
  return {disk, page, root};
}

async function conflict(save: Promise<void>, reason: SaveConflict['reason'], baseline = before) {
  const error = await save.catch(error => error);
  expect(error).toBeInstanceOf(SaveConflict);
  expect(error).toMatchObject({reason, baseline});
  expect(error.message).toContain(reason === 'unverified' ? 'verify' : reason);
}

test('only a separate Save can write an indexed input, against exact original then last saved bytes', async () => {
  const {page, disk} = editor();
  page.origin = 'null';
  expect(directorySupported()).toBe(false);
  await expect(pickDirectory()).rejects.toThrow();
  page.origin = 'https://editor.example';
  const {save, snapshot, saves} = await pickDirectory();
  expect([...snapshot.index.keys()]).toEqual(['region.json', path]);
  const edit = file('\uFEFF[1]\r\n');
  await expect(save('region.json', before, edit)).rejects.toThrow();
  await expect(save('districts/new/court.json', before, edit)).rejects.toThrow();
  page.navigator.userActivation.isActive = false;
  await expect(save(path, before, edit)).rejects.toThrow();
  page.navigator.userActivation.isActive = true;
  expect(disk.modes).toEqual(['read']);
  expect(saves.size).toBe(0);
  await save(path, before, edit);
  expect(saves.get(path)).toEqual({original: before, text: '\uFEFF[1]\r\n'});
  expect(disk.modes).toEqual(['read', 'readwrite', 'exclusive']);
  const saved = '\uFEFF[2]\r\n';
  await save(path, before, file(saved));
  expect(await snapshot.index.get(path)!.bytes()).toEqual(await file(before).bytes());
  disk.file = file('[2]\r\n');
  await conflict(save(path, before, edit), 'changed', saved);
  expect(await disk.file.text()).toBe('[2]\r\n');
  disk.file = file(saved);
  disk.afterClose = () => { throw new DOMException('Revoked', 'NotAllowedError'); };
  await conflict(save(path, before, edit), 'unverified', saved);
  expect(saves.get(path)).toEqual({original: before, text: saved});
  await expect(save(path, before, edit)).rejects.toThrow(/successful build/);
});

test('cancellation during the final disk check aborts the staged edit before close', async () => {
  const {disk} = editor();
  const {save} = await pickDirectory();
  const original = disk.file;
  let current = true;
  disk.duringWrite = () => {
    disk.duringRead = () => { current = false; };
  };
  await expect(save(path, before, file('[1]'), () => current)).rejects.toThrow(/cancelled/);
  expect(disk.modes).toEqual(['read', 'readwrite', 'exclusive', 'abort']);
  expect(disk.file).toBe(original);
});

test('denial, replacement, an intervening edit and failed readback never acknowledge a save', async () => {
  const {disk} = editor();
  const {save} = await pickDirectory();
  const write = () => save(path, before, file('[1]'));
  disk.permission = 'denied';
  await expect(write()).rejects.toThrow(/denied/);
  disk.permission = 'granted';
  disk.replaced = true;
  await conflict(write(), 'replaced');
  expect(disk.modes).not.toContain('exclusive');
  disk.replaced = false;
  disk.duringWrite = () => { throw new DOMException('Revoked', 'NotAllowedError'); };
  await expect(write()).rejects.toThrow(/access lost/);
  expect(disk.modes.at(-1)).toBe('abort');
  disk.duringWrite = () => { disk.file = file('[9]'); };
  await conflict(write(), 'changed');
  expect(disk.modes.at(-1)).toBe('abort');
  expect(await disk.file.text()).toBe('[9]');
  disk.file = file(before);
  disk.duringWrite = () => {};
  disk.afterClose = () => { disk.file = file('[3]'); };
  await conflict(write(), 'unverified');
});

test('unreadable UTF-8, oversized content and a missing source refuse the write', async () => {
  const {disk} = editor();
  const {save} = await pickDirectory();
  const write = () => save(path, before, file('[1]'));
  disk.file = new File([Uint8Array.of(0xff)], 'court.json', {lastModified: 42});
  await conflict(write(), 'changed');
  disk.file = file(' '.repeat(65537));
  await conflict(write(), 'changed');
  disk.duringRead = () => { throw new DOMException('Moved', 'NotFoundError'); };
  await conflict(write(), 'replaced');
  expect(disk.modes).not.toContain('exclusive');
});

test('reopen requires a new read gesture and checks the original root before indexing fresh handles', async () => {
  const original = editor();
  const project = await pickDirectory();
  await project.save(path, before, file('[1]'));
  const selected = editor();
  selected.page.navigator.userActivation.isActive = false;
  await expect(project.reopen()).rejects.toThrow(/again/);
  expect(selected.disk.modes).toEqual([]);
  selected.page.navigator.userActivation.isActive = true;
  selected.root.isSameEntry = async () => true;
  let reads = 0;
  selected.disk.duringRead = () => { reads++; };
  await expect(project.reopen()).rejects.toThrow(/same folder/);
  expect(selected.page.startIn).toBe(original.root);
  expect(reads).toBe(0);
  original.root.isSameEntry = async other => other === selected.root;
  selected.disk.file = file('[2]');
  const fresh = await project.reopen();
  expect(selected.disk.modes).toEqual(['read', 'read']);
  expect(await fresh.snapshot.index.get(path)!.text()).toBe('[2]');
  await fresh.save(path, '[2]', file('[3]'));
  expect(await selected.disk.file.text()).toBe('[3]');
  expect(await original.disk.file.text()).toBe('[1]');
});
