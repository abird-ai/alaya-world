export interface SourceIndex<F> {
  index: Map<string, F>;
  districts: {district: string; kind: 'court' | 'city'}[];
}

export const entryLimit = 20000;
export const sourceBudget = 4 * 1024 * 1024;
export const sourcePath = /^(?:districts|library)\/[a-z][a-z0-9-]{0,47}\/(?:[a-z][a-z0-9-]{0,47}\/)?[a-z][a-z0-9-]{0,47}\.(?:geo)?json$/;

// Match a directory input without copying file contents.
export function folderFile(path: string, file: File) {
  Object.defineProperty(file, 'webkitRelativePath', {value: 'root/' + path});
  return file as File & {webkitRelativePath: string};
}

// Index relative paths, not checkout names. Read only the manifest here;
// the worker opens the selected district's declared data dependencies.
export function folderIndex<F extends {webkitRelativePath: string}>(files: ArrayLike<F>): SourceIndex<F> {
  if (!files.length || files.length > entryLimit) throw new Error('Choose a regional folder with 1–20,000 files.');
  const index = new Map<string, F>(), districts: SourceIndex<F>['districts'] = [];
  const root = files[0].webkitRelativePath.split('/')[0];
  if (!root || root === '.' || root === '..') throw new Error('Choose a single regional folder.');
  for (let i = 0; i < files.length; i++) {
    const file = files[i], name = file.webkitRelativePath;
    if (!name.startsWith(root + '/')) throw new Error('Choose one regional folder at a time.');
    const path = name.slice(root.length + 1);
    if (path !== 'region.json' && !sourcePath.test(path)) continue;
    if (index.has(path)) throw new Error('Duplicate source path: ' + path);
    index.set(path, file);
    const entry = /^districts\/([^/]+)\/(city|court)\.json$/.exec(path);
    if (entry) districts.push({district: entry[1], kind: entry[2] === 'court' ? 'court' : 'city'});
  }
  const manifest = index.get('region.json');
  if (!manifest) throw new Error('Choose the repository root containing region.json.');
  if (!districts.length) return {index: new Map([['region.json', manifest]]), districts};
  if (districts.length > 128) throw new Error('Too many districts. Use the CLI for this workspace.');
  districts.sort((a,b) => a.district.localeCompare(b.district) || a.kind.localeCompare(b.kind));
  return {index, districts};
}
