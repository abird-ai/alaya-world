// Authoring metadata only. This module is not a runtime world-pack reader.
function assert(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

export const sourceLimit = 64 * 1024;

export interface SourceRegion {
  id: string;
  name: string;
  countryCode: string;
  repository: string;
  path: string;
  branch: 'main';
}
export interface RegionSource extends SourceRegion {
  schema: 1;
  kind: 'region-source';
  stage: 'planned';
  coordinateSystem: 'WGS84';
}
export interface CandidateSource {
  id: string;
  name: string;
  url: string;
  notes: string;
  status: 'candidate';
  imported: false;
  licenseReview: 'pending';
}
const referenceKeys = ['id', 'name', 'countryCode', 'repository', 'path', 'branch'];

function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  assert(value !== null && typeof value === 'object' && !Array.isArray(value), 'Expected an object');
  const result = value as Record<string, unknown>;
  assert(Object.keys(result).length === keys.length && keys.every(key => Object.hasOwn(result, key)),
    'Unexpected or missing fields');
  return result;
}

function text(value: unknown, maximum = 200): string {
  assert(typeof value === 'string' && value.length > 0 && value.length <= maximum &&
    value === value.trim() && !/[\x00-\x1f\x7f]/.test(value), 'Invalid text');
  return value;
}

function reference(value: Record<string, unknown>): SourceRegion {
  const id = text(value.id);
  assert(/^earth\/[a-z0-9]+(?:[/-][a-z0-9]+)*$/.test(id), 'Invalid region ID');
  const name = text(value.name);
  const countryCode = text(value.countryCode);
  assert(/^[A-Z]{2}$/.test(countryCode) && countryCode !== 'UK', 'Use a two-letter country code; GB for the United Kingdom');
  const repository = text(value.repository, 500);
  assert(/^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repository),
    'Expected a plain GitHub HTTPS repository URL');
  const path = text(value.path);
  assert(path === '.' || path.split('/').every(part => /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(part)),
    'Expected a safe relative source directory');
  assert(value.branch === 'main', 'The seed source branch is main');
  return {id, name, countryCode, repository, path, branch: 'main'};
}

function unique(values: string[], message: string): void {
  assert(new Set(values).size === values.length, message);
}

export function parseRegistry(value: unknown): SourceRegion[] {
  const input = record(value, ['schema', 'kind', 'regions']);
  assert(input.schema === 1 && input.kind === 'source-registry', 'Unsupported source registry');
  assert(Array.isArray(input.regions), 'Expected regions');
  const regions = input.regions.map(item => reference(record(item, referenceKeys)));
  unique(regions.map(item => item.id), 'Duplicate region ID');
  unique(regions.map(item => item.repository.toLowerCase() + '/' + item.path), 'Duplicate source location');
  return regions;
}

export function parseRegion(value: unknown): RegionSource {
  const input = record(value, [...referenceKeys, 'schema', 'kind', 'stage', 'coordinateSystem']);
  assert(input.schema === 1 && input.kind === 'region-source', 'Unsupported region source');
  assert(input.stage === 'planned', 'Seed metadata cannot claim a live or developed region');
  assert(input.coordinateSystem === 'WGS84', 'Expected geographic WGS84 input');
  return {...reference(input), schema: 1, kind: 'region-source', stage: 'planned', coordinateSystem: 'WGS84'};
}

export function matchRegion(registry: readonly SourceRegion[], region: SourceRegion): void {
  const expected = registry.find(item => item.id === region.id);
  assert(expected, 'Region is not registered');
  for (const key of referenceKeys as (keyof SourceRegion)[]) {
    assert(region[key] === expected[key], 'Region differs from source registry: ' + key);
  }
}

export function parseSources(value: unknown): CandidateSource[] {
  const input = record(value, ['schema', 'kind', 'sources']);
  assert(input.schema === 1 && input.kind === 'candidate-sources', 'Unsupported candidate sources');
  assert(Array.isArray(input.sources), 'Expected sources');
  const sources = input.sources.map(item => {
    const source = record(item, ['id', 'name', 'url', 'notes', 'status', 'imported', 'licenseReview']);
    const id = text(source.id);
    assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id), 'Invalid candidate source ID');
    const name = text(source.name), url = text(source.url, 2000), notes = text(source.notes, 2000);
    const parsed = new URL(url);
    assert(parsed.protocol === 'https:' && !parsed.username && !parsed.password, 'Expected public HTTPS reference');
    assert(source.status === 'candidate' && source.imported === false && source.licenseReview === 'pending',
      'Candidate references are not imported or approved datasets');
    return {id, name, url, notes, status: 'candidate', imported: false, licenseReview: 'pending'} as CandidateSource;
  });
  unique(sources.map(item => item.id), 'Duplicate candidate source ID');
  return sources;
}
