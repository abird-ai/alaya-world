// The worker owns one snapshot. Index relative paths, not checkout names,
// and open bytes only when requested by the common regional resolver.
export function folderIndex<F extends {webkitRelativePath: string}>(files: ArrayLike<F>) {
  if (!files.length || files.length > 20000) throw new Error('Choose a regional folder with 1–20,000 files.');
  const index = new Map<string, F>(), districts: {district: string; kind: 'court' | 'city'}[] = [];
  const root = files[0].webkitRelativePath.split('/')[0];
  if (!root || root === '.' || root === '..') throw new Error('Choose a single regional folder.');
  for (let i = 0; i < files.length; i++) {
    const file = files[i], name = file.webkitRelativePath;
    if (!name.startsWith(root + '/')) throw new Error('Choose one regional folder at a time.');
    const path = name.slice(root.length + 1);
    if (path !== 'region.json' &&
        !/^(?:districts|library)\/[a-z][a-z0-9-]{0,47}\/(?:[a-z][a-z0-9-]{0,47}\/)?[a-z][a-z0-9-]{0,47}\.(?:geo)?json$/.test(path)) continue;
    if (index.has(path)) throw new Error('Duplicate source path: ' + path);
    index.set(path, file);
    const entry = /^districts\/([^/]+)\/(city|court)\.json$/.exec(path);
    if (entry) districts.push({district: entry[1], kind: entry[2] === 'court' ? 'court' : 'city'});
  }
  if (!index.has('region.json') || !districts.length)
    throw new Error('Choose the folder containing region.json and districts/<name>/city.json or court.json.');
  if (districts.length > 128) throw new Error('Too many districts. Use the CLI for this workspace.');
  districts.sort((a,b) => a.district.localeCompare(b.district) || a.kind.localeCompare(b.kind));
  return {index, districts};
}
