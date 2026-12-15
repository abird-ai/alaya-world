import {closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readSync,
  realpathSync, unlinkSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {compileCourt, CourtError, slug} from './court.ts';
export {compilerVersion, compileCourt, courtLayout, CourtError, type CourtLayout} from './court.ts';

export const operations = {
  inspect: 'Inspect an original court layout: frame, bounds, features, anchors, attribution and compiled identity.',
  validate: 'Check region, layout, reserved walking lane and tile budgets without writing an artifact.',
  build: 'Compile an original layout into an immutable local .court file in exports/. Never upload or publish.',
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
  function compile(district: string) {
    if (!slug.safeParse(district).success) throw new CourtError('Expected a district slug');
    try {
      const dir = directory(directory(root, 'districts'), district);
      return compileCourt(json(root, 'region.json'), json(dir, 'court.json'));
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
  return Object.assign(run, {compile});
}

export {createPreview, previewTools, type PreviewArgs, type PreviewState, type PreviewTool} from './preview.ts';
