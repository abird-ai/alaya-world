import {z} from 'zod';
import type {Activities} from '../packages/sdk/src/activities.ts';
import {activityPartLimit, joinActivities} from '../packages/sdk/src/join-activities.ts';
import {sourceLimit} from './source.ts';
import {CourtError, slug} from './compiler.ts';
import {drawCourt} from './court/compile.ts';
import {drawResidential} from './court/residential.ts';
import {drawWaterfront} from './court/waterfront.ts';

const walkSources = z.strictObject({
  districts: z.record(slug, slug),
  notices: z.strictObject({mapData: z.string().min(1).max(512), scope: z.string().min(1).max(512)}),
});

export {sourceLimit};

// Only this resolver constructs paths. Each adapter opens regular data from
// one selected regional root, never an import, command or remote reference.
export function regionalSource(read: (path: string) => Uint8Array) {
  function folder(district: string) {
    if (!slug.safeParse(district).success) throw new CourtError('Expected a district slug');
    return 'districts/' + district;
  }
  function bytes(path: string) {
    const data = read(path);
    if (data.length > sourceLimit) throw new CourtError(path + ': expected at most 64 KiB');
    return data;
  }
  function json(dir: string, file: string, subdir?: string): unknown {
    const path = (dir ? dir + '/' : '') + (subdir ? subdir + '/' : '') + file;
    try {
      return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes(path)));
    } catch {
      throw new CourtError(path + ': expected local UTF-8 JSON up to 64 KiB');
    }
  }
  function court(district: string) {
    const dir = folder(district), region = json('', 'region.json'), layout = json(dir, 'court.json');
    if (layout && typeof layout === 'object' && 'kind' in layout) {
      if (layout.kind === 'waterfront-layout')
        return {kind: 'waterfront' as const, region, district, layout, map: bytes(dir + '/osm.geojson')};
      if (layout.kind === 'residential-layout') {
        const family = slug.safeParse('family' in layout && layout.family);
        if (!family.success) throw new CourtError('Expected a regional library slug');
        return {kind: 'residential' as const, region, district, layout, map: bytes(dir + '/osm.geojson'),
          family: family.data, model: json('library', 'family.json', family.data)};
      }
    }
    return {kind: 'court' as const, region, district, layout};
  }
  function walkFiles(district:string) {
    const parsed = walkSources.safeParse(json(folder(district), 'walks.json'));
    if (!parsed.success) throw new CourtError('Expected walk districts and notices in walks.json');
    return parsed.data;
  }
  function city(district: string) {
    const dir = folder(district);
    // Only declared slots can read a file. Even nested components resolve
    // from the district root, never relative to the including file.
    function fields(value: unknown): Record<string,unknown> {
      return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
    }
    function component(slot: string, file: unknown) {
      const match = typeof file === 'string' && /^(?:([a-z][a-z0-9-]{0,47})\/)?([a-z][a-z0-9-]{0,47}\.json)$/.exec(file);
      if (!match) throw new CourtError(slot + ': expected file.json or folder/file.json');
      return json(dir, match[2], match[1]);
    }
    function components(parent: unknown, ...slots: string[]) {
      const record = fields(parent);
      for (const slot of slots) {
        const file = record[slot];
        if (typeof file === 'string') record[slot] = component(slot, file);
      }
    }
    function activityFile(file: unknown) {
      const plan = component('activities', file);
      if (!plan || typeof plan !== 'object' || Array.isArray(plan)) throw new CourtError('Expected an activity plan in ' + file);
      return plan as Activities;
    }
    const source = json(dir, 'city.json');
    const layout = 'layout' in fields(source) ? json(dir, 'layout.json') : undefined;
    const art=fields(fields(source).art);
    components(art,'drawings','waterfront','skypark','details','walls','rotundas','rows','masonry','horizon','landmarks','localHeights','scenic','fleet','waterscape','stands','overlooks','marquees','gateways','squares','gatherings','cover','streetcar','bayTour','upperBay','overpass','parade','railway','river','streetLife','tram','civic','oldTown','harbour','fabric','boulevard','precinct','townscape',
      'depot','greenway','exposition','conservatory','skyrail','roadstead','memorial','leisure');
    const activities = art.activities;
    if (Array.isArray(activities)) {
      if (!activities.length || activities.length > activityPartLimit)
        throw new CourtError('Expected 1–' + activityPartLimit + ' activity files');
      const parts = activities.map(activityFile);
      try { art.activities = joinActivities(parts); }
      catch (error) { throw new CourtError('art.activities: ' + String(error)); }
    } else if (typeof activities === 'string') art.activities = activityFile(activities);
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
      fields(entry).model=json('library',match[2],match[1]);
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
    components(fields(layout).marketHall,'flags');
    // Resolve both companions from the selected walk, never from a second
    // district or family path supplied by the city.
    let estate;
    if (fields(layout).estate==='apex') {
      const id=walkFiles(district).districts.apex, walk=court(id);
      if (walk.kind!=='residential') throw new CourtError('Expected residential walk');
      estate={walk,exterior:json('library','exterior.json',walk.family),garden:json(folder(id),'garden.json')};
    }
    return {region: json('', 'region.json'), district, source, entries: json(dir, 'places.json'), layout, estate};
  }
  return {court, city, walkFiles};
}

type CourtInput = ReturnType<ReturnType<typeof regionalSource>['court']>;
export function draw(input: CourtInput, mapDigest: string) {
  const {region, district, layout} = input;
  switch (input.kind) {
    case 'waterfront': return drawWaterfront(region, district, layout, input.map, mapDigest);
    case 'residential': return drawResidential(region, district, layout, input.map, input.model, mapDigest);
    case 'court': return drawCourt(region, layout);
  }
}
