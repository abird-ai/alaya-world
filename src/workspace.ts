import {closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readSync,
  realpathSync, unlinkSync, watch, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {CourtError, slug} from './compiler.ts';
import {compileCourt} from './court/compile.ts';
import {readNetwork} from './city/streets/service.ts';
import {checkElevation} from './city/streets/survey.ts';
import {compileSectors} from './sectors/compile.ts';
import {digest, type ObjectRef} from './sectors/builder.ts';
import {joinAreas} from '../packages/sdk/src/areas.ts';
import {z} from 'zod';
import {compileCity, cityPackage} from './city/compile.ts';
import {compileWaterfront} from './court/waterfront.ts';
import {compileResidential} from './court/residential.ts';

const walkSources = z.strictObject({
  districts: z.record(slug, slug),
  notices: z.strictObject({mapData: z.string().min(1).max(512), scope: z.string().min(1).max(512)}),
});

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

function json(dir: string, file: string, folder?: string) {
  try {
    const bytes = read(join(folder ? directory(dir, folder) : dir, file), 64 * 1024);
    return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)) as unknown;
  } catch {
    throw new CourtError((folder ? folder + '/' : '') + file + ': expected local UTF-8 JSON up to 64 KiB');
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
  function walkFiles(district:string) {
    const parsed = walkSources.safeParse(json(districtDirectory(district), 'walks.json'));
    if (!parsed.success) throw new CourtError('Expected walk districts and notices in walks.json');
    return parsed.data;
  }
  function city(district: string) {
    const dir = districtDirectory(district);
    // Only declared slots can read a file. Even nested components resolve
    // from the district root, never relative to the including file.
    function fields(value: unknown): Record<string,unknown> {
      return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
    }
    function components(parent: unknown, ...slots: string[]) {
      const record = fields(parent);
      for (const slot of slots) {
        const file = record[slot];
        if (typeof file !== 'string') continue;
        const match = /^(?:([a-z][a-z0-9-]{0,47})\/)?([a-z][a-z0-9-]{0,47}\.json)$/.exec(file);
        if (!match) throw new CourtError(slot + ': expected file.json or folder/file.json');
        record[slot] = json(dir, match[2], match[1]);
      }
    }
    const source = json(dir, 'city.json');
    const layout = 'layout' in fields(source) ? json(dir, 'layout.json') : undefined;
    const art=fields(fields(source).art);
    components(art,'drawings','waterfront','skypark','details','walls','rotundas','rows','masonry','horizon','landmarks','localHeights','scenic','fleet','waterscape','stands','overlooks','marquees','gateways','squares','gatherings','cover','streetcar','bayTour','overpass','parade','railway','river','streetLife','tram','civic','oldTown','harbour','fabric','boulevard','precinct','townscape',
      'depot','greenway','exposition','conservatory','skyrail','roadstead','memorial','leisure');
    for(const slot of ['civic','harbour']){
      const drawings=fields(fields(art[slot]).drawings);
      if(Object.keys(drawings).length>20)throw new CourtError('Too many '+slot+' drawings');
      components(drawings,...Object.keys(drawings));
    }
    components(art.tram,'tracks','spans');
    components(art.roofProfiles,'profiles');
    components(art.ridges,'bands');
    components(art.landmarks,'walls','buildings');
    // One explicit region-local library member, never an include chain.
    const entries=Object.values(fields(art.details));
    if(entries.length>32)throw new CourtError('Too many details');
    for(const entry of entries){
      const model=fields(entry).model;
      if(typeof model!=='string')continue;
      const match=/^library\/([a-z][a-z0-9-]{0,47})\/([a-z][a-z0-9-]{0,47}\.json)$/.exec(model);
      if(!match)throw new CourtError('Expected library/family/model.json');
      fields(entry).model=json(directory(root,'library'),match[2],match[1]);
    }
    components(layout,'airport','shopfront','coast','inland','marina','downtown','botanic','fort','lakeside');
    const shops=fields(fields(layout).shopfronts);
    if(Object.keys(shops).length>32)throw new CourtError('Too many shopfronts');
    components(shops,...Object.keys(shops));
    for(const shop of Object.values(shops))components(shop,'fittings');
    components(fields(layout).airport,'atrium','fitout');
    components(fields(layout).marina,'parkway','shoppes');
    components(fields(layout).peninsula,'span','survey','terrain');
    components(fields(fields(layout).peninsula).span,'toll');
    components(fields(fields(layout).peninsula).skyline,'buildings');
    components(layout,'elevation','parkland','borders','service','marketHall');
    // Resolve both companions from the selected walk, never from a second
    // district or family path supplied by the city.
    let estate;
    if (fields(layout).estate==='apex') {
      const id=walkFiles(district).districts.apex, walk=compile(id);
      if (walk.summary.reader!==3) throw new CourtError('Expected residential walk');
      const family=slug.parse(JSON.parse(walk.payload).family.id);
      const library=directory(directory(root,'library'),family);
      estate={walk,exterior:json(library,'exterior.json'),garden:json(districtDirectory(id),'garden.json')};
    }
    return compileCity(json(root, 'region.json'), district, source, json(dir, 'places.json'), layout,estate);
  }
  // The CLI caller owns both paths. A region supplies only data, never
  // commands, filenames or URLs to fetch during assembly.
  function prepare(district: string, geography: string, format: 'files' | 'objects' = 'files') {
    const source = city(district), body = cityPackage(source);
    const inputs = directory(geography, '.');
    const files = new Map<string, Uint8Array>();
    function input(part: ObjectRef, name: string, folder?: string) {
      const path = format === 'objects' ? join(inputs,part.sha256) : join(folder ? directory(inputs,folder) : inputs,name);
      const bytes = read(path,part.bytes);
      if (bytes.length !== part.bytes || digest(bytes) !== part.sha256) {
        const kind = folder ? 'guide picture' : name === 'walks.json' ? 'walk map' : 'geography';
        throw new CourtError('Unexpected '+kind+': '+name);
      }
      files.set(folder ? folder+'/'+name : name,bytes);
    }
    for (const [role, part] of Object.entries(source.packs)) {
      if (part) input(part,role+'.bin');
    }
    if(source.layout?.service)readNetwork(files.get('buses.bin')!,source.layout.service.runs);
    const survey=source.layout?.elevation??source.layout?.peninsula?.terrain;
    if (survey) {
      const bytes=files.get('relief.bin')!;
      checkElevation(new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),survey.grid);
    }
    const pictures = new Set(source.places.flatMap(({id, story}) =>
      story?.image ? [story.image === true ? id : story.image] : []));
    if (pictures.size !== Object.keys(source.images ?? {}).length)
      throw new CourtError('Expected one image identity per guide picture');
    let total = 0;
    for (const key of pictures) {
      const part = source.images?.[key];
      if (!part || part.bytes > 1024*1024 || (total += part.bytes) > 16*1024*1024)
        throw new CourtError('Missing or oversized guide picture: ' + key);
      input(part,key+'.jpg','places');
    }
    let walks: string | undefined;
    if (source.walks.length) {
      const {districts, notices} = walkFiles(district);
      const destinations: Record<string, string> = source.layout?.estuary?.walks ?? {};
      if (Object.keys(districts).length !== source.walks.length) throw new CourtError('Wrong walk count');
      const entries = source.walks.map(role => {
        const {summary, payload} = compile(districts[role] ?? '');
        if (role==='apex' && source.layout?.estate && source.layout.estate.root!==summary.root)
          throw new CourtError('Changed estate walk during assembly');
        if (summary.region !== source.region || summary.destination !== destinations[role] || summary.reader === 1)
          throw new CourtError('Unexpected walk: ' + role);
        return [role, {root:summary.root, body:JSON.parse(payload)}];
      });
      const originalMetadata = new TextDecoder('utf-8', {fatal:true}).decode(read(join(root, 'LICENSE'), 8192));
      const data = Buffer.from(JSON.stringify({...Object.fromEntries(entries), notices:{...notices, originalMetadata}}) + '\n');
      walks = digest(data);
      if (format === 'objects') input({sha256:walks,bytes:data.length},'walks.json');
      else files.set('walks.json',data);
    }
    return {source,body,files,walks};
  }
  // Reserve a fresh directory after validation. Write the entry point
  // last; a partial write cannot produce a selectable package.
  function reserve(output: string) {
    try { mkdirSync(output); } catch { throw new CourtError('Expected a fresh output directory'); }
  }
  function assemble(district: string, geography: string, output: string) {
    return writeAssembly(prepare(district,geography),output);
  }
  function writeAssembly({source,body,files,walks}: ReturnType<typeof prepare>, output: string) {
    reserve(output);
    if (source.images && Object.keys(source.images).length) mkdirSync(join(output,'places'));
    files.set('city.json', body);
    for (const [name, bytes] of files) writeFileSync(join(output, name), bytes, {flag:'wx'});
    return {key:source.key, sha256:digest(body), walks};
  }
  function sectors(district: string, geography: string, output: string) {
    const {source,body,files} = prepare(district,geography);
    const candidate = compileSectors(source,files,digest(body));
    reserve(output);
    mkdirSync(join(output,'objects'));
    for (const [id,bytes] of candidate.objects) writeFileSync(join(output,'objects',id),bytes,{flag:'wx'});
    writeFileSync(join(output,'sectors.json'),candidate.body,{flag:'wx'});
    return candidate.summary;
  }
  async function rejoin(district: string, candidate: string, output: string) {
    const root = directory(candidate,'.'), inputs = directory(root,'objects');
    const selection = prepare(district,inputs,'objects');
    // Reproduce the expected graph locally. Never resolve paths or sizes
    // supplied by the candidate, even for the deepest page or sector.
    const {body,objects,directory: manifest} = compileSectors(selection.source,selection.files,digest(selection.body));
    if (!read(join(root,'sectors.json'),body.length).equals(body)) throw new CourtError('Unexpected sector directory');
    const assets = new Set(Object.values(manifest.assets).map(ref => ref.sha256));
    for (const [id,expected] of objects) {
      if (assets.has(id)) continue; // Already read and checked by prepare.
      const bytes = read(join(inputs,id),expected.length);
      if (!bytes.equals(expected)) throw new CourtError('Unexpected sector object: '+id);
      objects.set(id,bytes);
    }
    const decoder = new TextDecoder('utf-8',{fatal:true});
    const decode = (ref: ObjectRef) => JSON.parse(decoder.decode(objects.get(ref.sha256)!));
    const city = await joinAreas(decode(manifest.base),async key =>
      decode(manifest.areas[key.slice(selection.source.key.length+1)]!));
    const joined = Buffer.from(JSON.stringify(city));
    if (!joined.equals(selection.body)) throw new CourtError('Rejoined city does not match selection');
    return writeAssembly({...selection,body:joined},output);
  }
  return Object.assign(run, {compile, watchDistrict, city, assemble, sectors, rejoin});
}
