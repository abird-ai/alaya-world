import {closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readSync,
  realpathSync, unlinkSync, watch, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileCourt, CourtError, slug} from './court.ts';
import {compileCity} from './city.ts';
export {compileCity, cityCatalog, cityPackage} from './city.ts';
import {compileWaterfront} from './waterfront.ts';
import {compileResidential} from './residential.ts';
export {compileResidential, residentialLayout, residentialFamily} from './residential.ts';
export {compileWaterfront, waterfrontLayout} from './waterfront.ts';
export {svy21} from './singapore.ts';
export {compilerVersion, compileCourt, courtLayout, CourtError, type CourtLayout} from './court.ts';

export const operations = {
  inspect: 'Inspect a district preview: frame, bounds, features, anchors, attribution and compiled identity.',
  validate: 'Check region, layout, source and geometry budgets without writing an artifact.',
  build: 'Compile a district preview into an immutable local .court file in exports/. Never upload or publish.',
};
export type Operation = keyof typeof operations;

function directory(parent: string, name: string) {
  const path = join(parent, name);
  if (!lstatSync(path).isDirectory()) throw new CourtError('Expected a local directory, not a link');
  return path;
}

// The process owner selects the workspace. Tool calls choose one district
// slug, never arbitrary paths. Do not run repository scripts or follow links.
function read(path: string, limit: number) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > limit) throw new CourtError('Expected a bounded regular file');
    const bytes = Buffer.alloc(limit + 1);
    let length = 0;
    while (length <= limit) {
      const n = readSync(fd, bytes, length, bytes.length - length, null);
      if (!n) break;
      length += n;
    }
    if (length !== stat.size) throw new CourtError('File changed during read; try again');
    return bytes.subarray(0, length);
  } finally {
    closeSync(fd);
  }
}

function json(dir: string, file: string) {
  try {
    const bytes = read(join(dir, file), 64 * 1024);
    return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)) as unknown;
  } catch {
    throw new CourtError(file + ': expected local UTF-8 JSON up to 64 KiB');
  }
}

function save(root: string, name: string, bundle: Buffer) {
  try { mkdirSync(join(root, 'exports')); }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
  const out = directory(root, 'exports');
  const path = join(out, name), temp = join(out, '.' + crypto.randomUUID());
  const fd = openSync(temp, 'wx', 0o600);
  try {
    try { writeFileSync(fd, bundle); } finally { closeSync(fd); }
    // Only complete bytes become visible. Never replace a conflicting file.
    try { linkSync(temp, path); }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      if (!read(path, bundle.length).equals(bundle)) throw new CourtError('Existing artifact differs; check exports/');
    }
  } finally { unlinkSync(temp); }
  return 'exports/' + name;
}

export function workspace(path: string) {
  const root = realpathSync(path);
  function districtDirectory(district: string) {
    if (!slug.safeParse(district).success) throw new CourtError('Expected a district slug');
    return directory(directory(root, 'districts'), district);
  }
  function compile(district: string) {
    try {
      const dir = districtDirectory(district);
      const region = json(root, 'region.json'), layout = json(dir, 'court.json');
      if (layout && typeof layout === 'object' && 'kind' in layout) {
        const map = () => read(join(dir, 'osm.geojson'), 64 * 1024);
        if (layout.kind === 'waterfront-layout') return compileWaterfront(region, district, layout, map());
        if (layout.kind === 'residential-layout') {
          const family = slug.safeParse('family' in layout && layout.family);
          if (!family.success) throw new CourtError('Expected a regional library slug');
          const library = directory(directory(root, 'library'), family.data);
          return compileResidential(region, district, layout, map(), json(library, 'family.json'));
        }
      }
      return compileCourt(region, layout);
    } catch (error) {
      if (error instanceof CourtError) throw error;
      throw new CourtError('Check the local district and file permissions');
    }
  }
  function run(operation: Operation, district: string) {
    const court = compile(district);
    try {
      switch (operation) {
        case 'inspect': return court.inspection;
        case 'validate': return court.summary;
        case 'build': return {...court.summary, artifact: save(root, court.summary.root + '.court', court.bundle)};
        default: throw new CourtError('Unknown operation');
      }
    } catch (error) {
      if (error instanceof CourtError) throw error;
      throw new CourtError('Check the local artifact and file permissions');
    }
  }
  // Watch the directory, not an inode that editors replace on save.
  function watchDistrict(district: string, changed: () => void) {
    return watch(districtDirectory(district), (_, name) => {
      if (!name || name === 'court.json' || name === 'osm.geojson') changed();
    });
  }
  function city(district: string) {
    const dir = districtDirectory(district);
    const source = json(dir, 'city.json');
    let layout = source && typeof source === 'object' && 'layout' in source ? json(dir, 'layout.json') : undefined;
    // Explicit bounded survey companions. Never follow a supplied path.
    if (layout && typeof layout === 'object') {
      if ('airport' in layout && layout.airport==='airport.json') layout.airport=json(dir,'airport.json');
      if ('coast' in layout && layout.coast==='coast.json') layout.coast=json(dir,'coast.json');
      if ('inland' in layout && layout.inland==='inland.json') layout.inland=json(dir,'inland.json');
    }
    return compileCity(json(root, 'region.json'), district, source, json(dir, 'places.json'), layout);
  }
  return Object.assign(run, {compile, watchDistrict, city});
}

export {createPreview, previewTools, type PreviewArgs, type PreviewState, type PreviewTool} from './preview.ts';
