import {areaLimit} from '../../packages/sdk/src/areas.ts';
import {cityAreas, type compileCity} from '../city/compile.ts';
import {CourtError} from '../compiler.ts';
import {objectStore, sectorBuilder} from './builder.ts';
import {enclose, include, localCover, streetCover, type Box, type Cover} from './street-cover.ts';
import type {Point} from '../earth/frame.ts';

type City = ReturnType<typeof compileCity>;

// Compiled surveys have two encodings: offsets from the first vertex (cm)
// or incremental displacements (steps). Preserve the complete directed path.
function survey(shape: {foot: Point} & ({steps: number[]} | {cm: number[]})) {
  const {foot} = shape, steps = 'steps' in shape;
  const b = enclose([foot]), offsets = steps ? shape.steps : shape.cm;
  let x = 0, z = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    x = (steps ? x : 0)+offsets[i]; z = (steps ? z : 0)+offsets[i+1];
    include(b,foot.x+x/100,foot.z+z/100);
  }
  return b;
}

// Keep existing whole assemblies as the unit of admission. Bind by typed
// source field, never the spelling of a district, area or destination.
function assemblies(city: City, walks: Uint8Array | undefined, cover: Cover) {
  const owners = new Map<string,string>(), resident = new Set(Object.keys(city.areas ?? {}));
  for (const [area,fields] of Object.entries(city.areas ?? {})) for (const field of fields) owners.set(field,area);
  // Selection tests a wall's first vertex, not its full footprint. An
  // arbitrarily long edge can remain visible beyond the selection box.
  const fixed=new Set(['art.rows','art.masonry','art.horizon','art.waterscape','art.scenic','layout.parkland'].map(field=>owners.get(field)));
  // Claims and physical mounts are checked together across every site.
  for(const [field,area] of owners)if(field==='art.activities'||field.startsWith('art.activities.'))fixed.add(area);
  // A skyline may draw well outside the local footprint window.
  for(const {survey,palette} of city.art.structures??[])if(survey){
    fixed.add(owners.get('art.structures'));
    if(palette)fixed.add(owners.get('art.palettes.'+palette));
  }
  function place(field: string, box: Box, pad: number) {
    const name = owners.get(field);
    if (!name || fixed.has(name)) return; // Root or always-resident area.
    cover({kind:'area',name},box,pad);
    resident.delete(name);
  }
  const layout = city.layout;
  for (const [id,{model,instances}] of Object.entries(city.art.details ?? {})) {
    if (!instances) continue;
    const [x,,z,u,,v]=model.bounds;
    const radius=Math.hypot(Math.max(-x,u),Math.max(-z,v));
    for (const pose of instances) place('art.details.'+id,enclose([pose]),radius);
  }
  for(const kind of ['launches','crews','dinghies'] as const){
    const lap=city.art.fleet?.[kind];
    if(!lap)continue;
    const box=enclose(lap.path);
    place('art.fleet',box,48);
    place('art.fleet.'+kind,box,48);
  }
  for(const {focus,range,survey:way} of layout?.borders?.sites??[]){
    place('layout.borders',enclose([focus]),range);
    place('layout.borders',survey(way),way.half+64);
  }
  for(const key of ['squares','stands','overlooks'] as const){
    for(const {focus,range,model} of city.art[key]?.sites??[]){
      const box=enclose([focus]);
      place('art.'+key,box,range);
      place('art.details.'+model,box,range);
    }
  }
  for(const {focus,range,plaque,lanterns} of city.art.gateways?.sites??[]){
    const box=enclose([focus]);
    place('art.gateways',box,range);
    if(plaque)place('art.details.'+plaque.model,box,range);
    if(lanterns)place('art.details.'+lanterns.model,box,range);
  }
  for(const {center,range,crest} of city.art.marquees?.sites??[]){
    const box=enclose([center]);
    place('art.marquees',box,range);
    if(crest)place('art.details.'+crest.model,box,range);
  }
  for (const {sites,layers} of city.art.walls?.groups ?? []) for (const site of sites) {
    const box=survey(site);
    place('art.walls',box,5);
    for(const id of new Set(layers.map(layer=>layer.id)))place('art.details.'+id,box,5);
  }
  for(const wall of city.art.localHeights?.walls??[])place('art.localHeights',survey(wall),40);
  for(const site of city.art.rotundas?.sites??[]){
    const box=survey(site);
    place('art.rotundas',box,5);
    place('art.details.'+site.eaves,box,5);
  }
  if (layout?.landing) place('layout.landing',enclose([layout.landing.start,layout.landing.end]),40);
  if (layout?.airport) {
    const {extent,origin,east,detail} = layout.airport;
    const corners = [extent.west,extent.east].flatMap(u => [extent.north,extent.south].map(v =>
      ({x:origin.x+east.x*u-east.z*v,z:origin.z+east.z*u+east.x*v})));
    const box = enclose(corners);
    // The terminal drawing anchors the finish when the survey stays in the root
    // or in a different area. A combined selection still has just one envelope.
    place('layout.airport',box,detail);
    if (owners.get('art.drawings.terminal') !== owners.get('layout.airport'))
      place('art.drawings.terminal',box,detail);
  }
  if (layout?.coast) {
    const c = layout.coast;
    place('layout.coast',survey(c.park),120);
    place('layout.coast',survey(c.shore),Math.max(...c.anchorage.rows.map(row => row.depth+row.spread)));
    place('layout.coast',enclose(c.jetty.line),64);
  }
  if (layout?.downtown) {
    const d = layout.downtown;
    place('layout.downtown',d.chinatown,d.detail);
    for (const site of [d.ion,...d.stations]) place('layout.downtown',survey(site),d.detail);
  }
  if (layout?.inland) {
    const {hill,botanic,reservoir} = layout;
    if (reservoir) place('layout.reservoir',reservoir.bounds,120);
    for (const park of layout.inland.parks) {
      const same = (p?: Point) => p && p.x === park.foot.x && p.z === park.foot.z;
      if (same(hill?.park)) place('layout.hill',survey(park),120);
      if (same(botanic?.park)) place('layout.botanic',survey(park),120);
    }
  }
  if (layout?.marina) {
    const m = layout.marina;
    for (const [group,fronts] of Object.entries(m.fronts))
      for (const front of fronts) place('layout.marina.fronts.'+group,survey(front),60);
    place('layout.marina.gardens',enclose(m.gardens.boundary),100);
    place('layout.marina.gardens',enclose([m.gardens.court,m.gardens.sign.start,m.gardens.sign.end]),32);
    place('layout.marina.grove',enclose(m.grove.skyway.path),64);
    for (const path of m.grove.paths) place('layout.marina.grove',enclose(path.line),32);
    for (const ring of m.grove.rings) place('layout.marina.grove',survey(ring),32);
    for (const pier of m.quay.piers) place('layout.marina.quay',enclose(pier.line),48);
    place('layout.marina.terrace',m.terrace.section.bounds,48);
    place('layout.marina.shoppes',m.shoppes.bounds,80);
    place('layout.marina.shoppes',enclose(m.shoppes.bridge.path),80);
    const {quay,sweep,arms,approach} = m.helix;
    place('layout.marina.helix',enclose([...quay,...sweep.spine,...arms.map(a => a.end)]),approach.width);
    place('layout.marina.shore',m.shore.bounds,100);
    for(const kind of ['launches','crews','dinghies'] as const){
      const lap='coverage' in m.water?undefined:m.water[kind];
      if(lap)place('layout.marina.water.'+kind,enclose(lap.path),48);
    }
  }
  if (layout?.peninsula) {
    const p = layout.peninsula, bay = new Set(layout.groups.bayBridge);
    // Trace both banks and the connecting decks, including ramps, toll lanes
    // and the walk to the overlook. The sight range is not the deck width.
    for (const way of p.survey.ways)
      place(bay.has(way.way) ? 'layout.peninsula.bay' : 'layout.peninsula.span',survey(way),way.half+64);
    for (const way of p.survey.roads??[]) place('layout.peninsula.span',survey(way),way.half+64);
    const anchors=[p.span.south,p.span.north];
    if(p.span.toll)anchors.push(p.span.toll.plaza);
    place('layout.peninsula.span',enclose(anchors),160);
    if(p.bay)place('layout.peninsula.bay',enclose([p.bay.start,p.bay.end]),120);
    const {districts:d,harbor} = p;
    const wallRange=d?d.range:p.span.wallRange!;
    for (const wall of p.survey.walls)
      place(p.skyline?'layout.peninsula.skyline':'layout.peninsula.span',survey(wall),wallRange);
    if(d){
      for (const point of [d.pier?.center,d.wharf?.center,d.gate?.center,d.column?.center,d.bends,d.flags?.focus])
        if(point)place('layout.peninsula.districts',enclose([point]),d.range);
      if(d.tram)place('layout.peninsula.districts',enclose([d.tram.center,d.tram.focus]),d.tram.range);
    }
    if (harbor) {
      const {floats}=harbor;
      place('layout.peninsula.harbor',enclose([floats.start]),floats.interval*floats.count+floats.width);
      for (const fleet of harbor.fleets) for (const {start,step,sway} of fleet.rows) {
        const end = {x:start.x+step.x*(fleet.count-1),z:start.z+step.z*(fleet.count-1)};
        place('layout.peninsula.harbor',enclose([start,end]),64+Math.abs(sway?.amplitude ?? 0));
      }
    }
  }
  if (walks && city.grid.projection === 'svy21') {
    // Only bodies just compiled by the regional walk readers, never arbitrary input.
    const map = JSON.parse(new TextDecoder().decode(walks));
    for (const role of city.walks) {
      const {frame,reader,blocks,walk,route} = map[role].body;
      const points: Point[] = reader === 3 ? [...walk,...blocks.flatMap((b: {points: Point[]}) => b.points)] : route;
      const box = enclose(points.map(p => ({x:p.x+frame.east-city.grid.x,z:p.z+city.grid.z-frame.north})));
      place(reader === 3 ? 'art.drawings.estate' : 'layout.marina.promontory',box,100);
      if (reader === 3 && layout?.estate) place('layout.estate',box,100);
    }
  }
  // No guessed placement for an unrecognized contribution.
  return [...resident].sort();
}

// Input files come from the same digest-checked preparation as assemble.
export function compileSectors(city: City, files: Map<string,Uint8Array>, cityDigest: string) {
  const store = objectStore(), builder = sectorBuilder(store), cover = localCover(city.grid,builder.add);
  const counts = streetCover(city.grid,files.get('roads.bin')!,files.get('context.bin')!,cover);
  const resident = assemblies(city,files.get('walks.json'),cover);
  const {index,stats} = builder.finish();
  const parts = cityAreas(city), base = store.put(parts.get(city.key)!);
  const areas = Object.fromEntries(Object.keys(city.areas ?? {}).sort().map(name =>
    [name,store.put(parts.get(city.key+'/'+name)!)]));
  const assets = Object.fromEntries(Array.from(files,([name,bytes]) => [name,store.put(bytes,true)]));
  const directory = {schema:1,cityDigest,frame:city.grid.frame,walkFrame:city.walkFrame,counts,base,areas,resident,assets,index};
  const body = Buffer.from(JSON.stringify(directory));
  if (body.length > areaLimit) throw new CourtError('Sector directory exceeds 512 KiB');
  const objects = store.objects;
  const bytes = (list: Iterable<Uint8Array>) => Array.from(list).reduce((sum,b) => sum+b.length,0);
  const streetBytes = bytes(Array.from(files).filter(([name]) => name.endsWith('.bin')).map(([,data]) => data));
  const summary = {key:city.key,counts,...stats,streetBytes,areaBytes:bytes(parts.values()),resident,
    objects:objects.size,totalBytes:bytes(objects.values())+body.length};
  return {body,objects,summary,directory};
}
