import {test, expect} from 'bun:test';
import {parseRegistry, parseRegion, parseSources, matchRegion} from '../src/source.ts';
import registryJSON from '../atlas/sources.json';

const registry = parseRegistry(registryJSON);
const gb = registry.find(item => item.countryCode === 'GB')!;
const planned = {...gb, schema: 1, kind: 'region-source', stage: 'planned', coordinateSystem: 'WGS84'};

test('the Earth registry uses one root per country', () => {
  for (const {countryCode, id, repository, path} of registry) {
    const code = countryCode.toLowerCase();
    expect(id).toBe('earth/' + code);
    expect(repository).toBe('https://github.com/abird-ai/alaya-world-' + (code === 'gb' ? 'uk' : code));
    expect(path).toBe('.');
  }
});

test('planned UK repository uses GB geography and matches the registry', () => {
  const region = parseRegion(planned);
  expect(region.repository).toEndWith('/alaya-world-uk');
  expect(() => matchRegion(registry, region)).not.toThrow();
});

test('source metadata cannot claim live publication or enable arrivals', () => {
  expect(() => parseRegion({...planned, stage: 'published'})).toThrow();
  expect(() => parseRegion({...planned, arrivalEnabled: true})).toThrow();
  expect(() => parseRegion({...planned, countryCode: 'UK'})).toThrow();
});

test('duplicate authority and unsafe source paths are rejected', () => {
  expect(() => parseRegistry({...registryJSON, regions: [gb, gb]})).toThrow();
  expect(() => parseRegistry({...registryJSON, regions: [gb, {...gb, id: 'earth/gb/north'}]})).toThrow();
  expect(() => parseRegion({...planned, path: '../private'})).toThrow();
  expect(() => parseRegion({...planned, repository: 'https://user:secret@github.com/abird-ai/example'})).toThrow();
});

test('regional identity cannot silently disagree with the central source registration', () => {
  expect(() => matchRegion(registry, parseRegion({...planned, repository: 'https://github.com/example/other'}))).toThrow();
});

test('candidate references remain distinct from acquired and licensed data', () => {
  const candidate = {id: 'osm', name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright',
    notes: 'Research candidate only.', status: 'candidate', imported: false, licenseReview: 'pending'};
  expect(parseSources({schema: 1, kind: 'candidate-sources', sources: [candidate]})).toHaveLength(1);
  expect(() => parseSources({schema: 1, kind: 'candidate-sources', sources: [{...candidate, imported: true}]})).toThrow();
  expect(() => parseSources({schema: 1, kind: 'candidate-sources', sources: [{...candidate, url: 'file:///private'}]})).toThrow();
});
