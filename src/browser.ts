import {buildCity, cityAreas, cityPackage} from './city/compile.ts';
import {CourtError} from './compiler.ts';
import {envelope} from './court/compile.ts';
import {draw, regionalSource} from './regional.ts';

const encoder = new TextEncoder();
const digest = (bytes: Uint8Array<ArrayBuffer>) => crypto.subtle.digest('SHA-256', bytes);

export async function buildDraft(read: (path: string) => Uint8Array, district: string, kind: 'court' | 'city',
  hash = digest, inspectLayout?: (layout: ReturnType<typeof buildCity>['layout'], shared: ReadonlySet<string>) => void) {
  const source = regionalSource(read);
  async function sha256(bytes: Uint8Array<ArrayBuffer>) {
    return Array.from(new Uint8Array(await hash(bytes)), n => n.toString(16).padStart(2, '0')).join('');
  }
  async function walk(input: ReturnType<typeof source.court>) {
    const drawing = draw(input, input.map ? await sha256(new Uint8Array(input.map)) : '');
    return envelope(drawing, await sha256(encoder.encode(drawing.body)));
  }
  if (kind === 'court') {
    const {summary, bundle} = await walk(source.court(district));
    return {kind, ...summary, data: encoder.encode(bundle)};
  }
  if (kind !== 'city') throw new CourtError('Choose a city or a court.');
  const input = source.city(district), {region, entries, layout, estate} = input;
  const compiled = estate && await walk(estate.walk);
  const shared = inspectLayout && new Set<string>();
  const city = buildCity(region, district, input.source, entries, layout, estate && compiled &&
    {...estate, walk: compiled, payloadRoot: compiled.summary.root}, shared);
  if (inspectLayout && shared) inspectLayout(city.layout, shared);
  const areas = new Map<string, {sha256: string; bytes: number}>();
  for (const [key, part] of cityAreas(city)) areas.set(key, {sha256: await sha256(part), bytes: part.length});
  const data = cityPackage(city);
  return {kind, region: city.region, destination: city.id, root: await sha256(data), data,
    places: city.places.map(p => p.name), areas};
}
