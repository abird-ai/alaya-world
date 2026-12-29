import {afterEach, expect, test} from 'bun:test';
import {directorySupported, pickDirectory} from '../workbench/directory.ts';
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
  return {name, kind: 'directory', getDirectoryHandle: find, getFileHandle: find, async *values() { yield* entries; }};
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
    async showDirectoryPicker({mode}: {mode: string}) { disk.modes.push(mode); return root; },
  };
  Object.defineProperty(globalThis, 'window', {value: page, configurable: true});
  return {disk, page};
}

test('only a separate Save can write an indexed input, against exact original then last saved bytes', async () => {
  const {page, disk} = editor();
  page.origin = 'null';
  expect(directorySupported()).toBe(false);
  await expect(pickDirectory()).rejects.toThrow();
  page.origin = 'https://editor.example';
  const {save, snapshot} = await pickDirectory();
  expect([...snapshot.index.keys()]).toEqual(['region.json', path]);
  const edit = file('\uFEFF[1]\r\n');
  await expect(save('region.json', before, edit)).rejects.toThrow();
  await expect(save('districts/new/court.json', before, edit)).rejects.toThrow();
  page.navigator.userActivation.isActive = false;
  await expect(save(path, before, edit)).rejects.toThrow();
  page.navigator.userActivation.isActive = true;
  expect(disk.modes).toEqual(['read']);
  await save(path, before, edit);
  expect(disk.modes).toEqual(['read', 'readwrite', 'exclusive']);
  await save(path, before, file('\uFEFF[2]\r\n'));
  expect(await snapshot.index.get(path)!.bytes()).toEqual(await file(before).bytes());
  disk.file = file('[2]\r\n');
  await expect(save(path, before, edit)).rejects.toThrow(/changed/);
  expect(await disk.file.text()).toBe('[2]\r\n');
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
  await expect(write()).rejects.toThrow(/replaced/);
  expect(disk.modes).not.toContain('exclusive');
  disk.replaced = false;
  disk.duringWrite = () => { throw new DOMException('Revoked', 'NotAllowedError'); };
  await expect(write()).rejects.toThrow(/access lost/);
  expect(disk.modes.at(-1)).toBe('abort');
  disk.duringWrite = () => { disk.file = file('[9]'); };
  await expect(write()).rejects.toThrow(/changed/);
  expect(disk.modes.at(-1)).toBe('abort');
  expect(await disk.file.text()).toBe('[9]');
  disk.file = file(before);
  disk.duringWrite = () => {};
  disk.afterClose = () => { disk.file = file('[3]'); };
  await expect(write()).rejects.toThrow(/verify/);
});
