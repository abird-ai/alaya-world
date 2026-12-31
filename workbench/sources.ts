import registry from '../atlas/sources.json';
import {matchRegion, parseRegion, parseRegistry, sourceLimit, type SourceRegion} from '../src/source.ts';
import {folderIndex, type SourceIndex} from './folder.ts';
import court from './orchard.json';

export const regions = parseRegistry(registry).sort((a,b) => a.name.localeCompare(b.name, 'en'));

// Public proposal destinations, not a list of buildable or live districts.
// Repository URLs and region identities always come from the registry.
const places: Record<string, string[]> = {
  CH: ['zurich'], CN: ['guangzhou'], DE: ['berlin'], ES: ['barcelona'],
  GB: ['edinburgh', 'london', 'oxford'], IE: ['dublin'],
  IN: ['ayodhya', 'badrinath', 'bengaluru', 'chandigarh', 'chennai', 'kedarnath', 'madurai',
    'mumbai', 'new-delhi', 'puri', 'somnath', 'thiruchendur', 'tirumala', 'tirunelveli', 'vaishno-devi', 'varanasi'],
  JP: ['osaka', 'tokyo'], KR: ['jeju', 'seoul'], SG: ['singapore', 'promontory', 'toa-payoh-apex'],
  US: ['chicago', 'new-london', 'new-york', 'san-francisco'],
};
const labels = new Map([['orchard', 'Orchard Court'], ['zurich', 'Zürich'], ['promontory', 'The Promontory'], ['new-london', 'New London, CT']]);
export function placeName(id: string) {
  return labels.get(id) ?? id.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}
export function targets(region: SourceRegion) { return places[region.countryCode] ?? []; }

export function manifest(region: SourceRegion) {
  return {...region, schema: 1, kind: 'region-source', stage: 'planned', coordinateSystem: 'WGS84'};
}
export function example(region: SourceRegion) {
  return {...court, region: region.id, destination: region.countryCode.toLowerCase() + '-orchard'};
}
export function json(value: unknown) { return JSON.stringify(value, null, 2) + '\n'; }

async function header(file: File) {
  if (file.size > sourceLimit) throw Error('Choose a JSON source up to 64 KiB.');
  try {
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength !== file.size) throw Error();
    const data: unknown = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    // Compile the bytes we identified, even if the disk-backed File expires.
    if (data && typeof data === 'object' && !Array.isArray(data))
      return {input: data as Record<string, unknown>, file: new File([bytes], file.name)};
  } catch { /* Invalid or unavailable snapshot. */ }
  throw Error('Choose a readable UTF-8 JSON manifest or layout.');
}
function identify(value: unknown) {
  const region = parseRegion(value);
  matchRegion(regions, region);
  return region;
}

export type Snapshot = SourceIndex<File> & {region: SourceRegion; folder?: true; orchard?: boolean};
export async function repository(files: ArrayLike<File & {webkitRelativePath: string}>): Promise<Snapshot> {
  const folder: SourceIndex<File> = folderIndex(files);
  const {input, file} = await header(folder.index.get('region.json')!);
  folder.index.set('region.json', file);
  return {...folder, folder: true, region: identify(input)};
}

// One flat district only. Never guess subdirectories, search a previous
// checkout for missing files, or replace an explicitly supplied manifest.
export async function looseFiles(list: ArrayLike<File>, pending?: File): Promise<Snapshot> {
  if (!list.length || list.length > 128) throw Error('Choose 1–128 files, or open the repository folder.');
  const files = Array.from(list), parts = new Map<string, File>();
  for (const file of files) {
    if (parts.has(file.name)) throw Error('Duplicate file name. Open the folder to preserve paths.');
    if (file.size > sourceLimit || !/\.(?:geo)?json$/i.test(file.name)) throw Error('Choose JSON or GeoJSON files up to 64 KiB each.');
    parts.set(file.name, file);
  }
  const metadata = parts.get('region.json') ?? pending;
  parts.delete('region.json');
  const entry = files.length === 1 ? files[0] : parts.size === 1 ? parts.values().next().value :
    parts.get('city.json') ?? parts.get('court.json');
  if (!entry || (parts.has('city.json') && parts.has('court.json')))
    throw Error('Choose one city.json or court.json and its companions.');
  const {input, file} = await header(entry);
  if (files.length === 1 && (entry.name === 'region.json' || input.kind === 'region-source'))
    return {region: identify(input), index: new Map([['region.json', file]]), districts: []};
  const supplied = metadata && await header(metadata);
  const region = supplied ? identify(supplied.input) : regions.find(r => r.id === input.region);
  if (!region || region.id !== input.region) throw Error('Use a layout for the same registered region as the manifest.');
  const {destination} = input;
  const kind = typeof destination === 'string' ? 'court' : 'city';
  const prefix = region.countryCode.toLowerCase() + '-';
  const district = typeof destination === 'string' && destination.startsWith(prefix) ? destination.slice(prefix.length) : input.id;
  if (typeof district !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(district))
    throw Error('Choose a city or court layout. For individual components, first build the matching folder.');
  const dir = 'districts/' + district + '/';
  const index = new Map([['region.json', supplied?.file ?? new File([json(manifest(region))], 'region.json')],
    [dir + kind + '.json', file]]);
  parts.delete(entry.name);
  for (const [name, file] of parts) {
    if (!/^[a-z][a-z0-9-]{0,47}\.(?:geo)?json$/.test(name)) throw Error('Use original file names or open the folder.');
    index.set(dir + name, file);
  }
  // Only the standalone fictional starter, never a repository named after it.
  const frame = input.frame;
  const orchard = !metadata && files.length === 1 && input.kind === 'court-layout' &&
    region.id === 'earth/us' && destination === 'us-orchard' && !!frame && typeof frame === 'object' &&
    'id' in frame && frame.id === 'orchard-v1';
  return {region, index, districts: [{district, kind}], orchard};
}
