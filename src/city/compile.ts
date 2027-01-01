import {z} from 'zod';
import {validStreetLife,type StreetLife} from './streets/life.ts';
import {validGatherings,type Gatherings} from './streets/gatherings.ts';
import {readCover} from './streets/cover.ts';
import {bayTour,streetcar,upperBay} from './streets/rides.ts';
import {surveyBytes} from './streets/survey.ts';
import {selectedCircuit,selectedRiders,validCircuit,validRiders,type Circuit,type Riders} from './streets/circuit.ts';
import {validPanorama,type Panorama} from './streets/panorama.ts';
import {readWaterscape} from './streets/waterscape.ts';
import {passage} from './streets/passage.ts';
import {selectedFleet} from './streets/fleet.ts';
import {networkCoach} from './streets/service.ts';
import {fromSVY21,svy21} from '../earth/svy21.ts';
import {checkEntrance} from './streets/landing.ts';
import {checkVessels} from './coast/strand.ts';
import {readArcades} from './coast/arcades.ts';
import {checkParkRoof,readGrounds} from './coast/park.ts';
import {estuaryDrawings,peninsulaDrawings} from './drawings.ts';
import {areaParts} from '../../packages/sdk/src/index.ts';
import {earthGrid} from '../earth/grid.ts';
import {earthFrame, earthPosition, type Geographic} from '../earth/frame.ts';
import {CourtError, registered, slug} from '../compiler.ts';
import {landmarks,landmarkModels,localHeights,type SurveyedBinding} from './landmarks.ts';
import {mappedDrawing} from './perimeter.ts';
import {readHorizon} from './streets/horizon.ts';
import {readMasonry,readRows} from './streets/rows.ts';
import {wallSites} from './streets/walls.ts';
import {detailBindings,details,gateways,marquees,overlooks,rotundas,squares,stands,walls} from './details.ts';
import {palettes} from './palettes.ts';
import {facades} from './facades.ts';
import {binding, checkBindings, compact} from './structures.ts';
import {skylineModels} from './skyline.ts';
import {roofModels} from './downtown/roofs.ts';
import {scenic} from './spans.ts';
import {suspension, crossingModels} from './peninsula/spans.ts';
import {waterfrontArt,waterfrontFootprints,waterfrontModels} from './marina/waterfront.ts';
import {digest} from '../court/compile.ts';
import {readEstate} from './estate.ts';
import {readPavilion} from './inland/pavilion.ts';
import {readConcert} from './inland/concert.ts';
import {readGardenWalk} from './inland/garden-walk.ts';
import {readJourney} from './inland/journey.ts';
import {readLake} from './inland/lake-assembly.ts';
import {readHill} from './inland/hill-assembly.ts';
import {compileLayout,requiresStreetLayers} from './layout.ts';
import {seatMount} from './airport/fitout.ts';
import {skypark,skyparkModels} from './marina/terrace.ts';
import {color, group, label, riverWay, surveyedWay, way} from './shapes.ts';
import {readDepot} from './streets/depot.ts';
import {readGreenway} from './streets/greenway.ts';
import {readExposition} from './streets/exposition.ts';
import {readConservatory} from './streets/conservatory.ts';
import {readSkyrail} from './streets/skyrail.ts';
import {readRoadstead} from './streets/roadstead.ts';
import {readMemorial} from './streets/memorial.ts';
import {checkLeisure,readLeisure} from './streets/leisure.ts';
import {checkActivityBounds,readActivities} from './streets/activities.ts';
import {readRailway,type PlatformFixture} from './streets/railway.ts';
import {readRidges,readRoofProfiles,readTownscape,readTram} from './streets/townscape.ts';
import {readPrecinct} from './streets/precinct.ts';
import {readBoulevard} from './streets/boulevard.ts';
import {readFabric} from './streets/fabric.ts';
import {readHarbour} from './streets/harbour.ts';
import {readOldTown} from './streets/old-town.ts';
import {readCivic} from './streets/civic.ts';
import {readRiver} from './streets/river.ts';
import {readParade} from './streets/parade.ts';
import {readOverpass} from './streets/overpass.ts';

const lap=z.strictObject({path:z.unknown(),speed:z.number(),level:z.number(),range:z.number(),
  drawing:z.unknown(),paint:z.record(z.string(),color)});
const team=lap.extend({colors:z.array(color).min(1).max(16)});
const fleet=z.strictObject({schema:z.literal(1),launches:lap.extend({center:z.unknown(),count:z.int()}).optional(),
  crews:team.optional(),dinghies:team.optional()});

const text = z.string().min(1).max(140).regex(/^[^\x00-\x1f\x7f]+$/);
const path = z.string().max(160).regex(/^(?:\/(?!at(?:\/|$))[a-z0-9-]+)+$/);
const lat = z.number().min(-90).max(90), lon = z.number().min(-180).max(180);
const point = z.strictObject({lat, lon});
const heading = z.number().min(0).lt(360);
const view = z.strictObject({view: point, heading});
const road = z.strictObject({road: text, approach: point.optional(), heading: heading.optional()});
const shot = z.strictObject({
  pitch: z.number().min(-1.5).max(1.5), lift: z.number().min(-2).max(8),
  distance: z.number().min(1).max(30).optional(), pullBack: z.number().min(0).max(10).optional(),
  fov: z.number().min(.5).max(2).optional(),
});
const place = z.strictObject({
  id: slug, name: text, path: z.union([z.literal(''), path]),
  start: z.union([slug, view, road]).optional(), entry: slug.optional(), center: point.optional(),
  listed: z.literal(false).optional(), search: z.array(text).min(1).max(16).optional(),
  aliases: z.array(path).max(12).optional(), tags: z.array(slug).max(8).optional(), area: slug.optional(),
  icon: z.enum(['bridge','water','leaf','landmark']), caption: text.optional(),
  story: z.strictObject({image: z.union([slug,z.literal(true)]).optional(), caption: text.optional(), address: text.optional()}).optional(),
  camera: shot.extend({below: shot.extend({height: z.number()}).optional()}).optional(), portrait: heading.optional(),
});

const pack = z.strictObject({bytes: z.int().positive().max(32 * 1024 * 1024), sha256: z.string().regex(/^[a-f0-9]{64}$/)});
const grid = z.discriminatedUnion('projection', [
  z.strictObject({frame: slug, projection: z.literal('svy21'), x: z.literal(28000), z: z.literal(38000)}),
  z.strictObject({frame: slug, projection: z.literal('tangent'), x: lon, z: lat,
    east: z.number().positive().max(112000), south: z.number().positive().max(112000)}),
]);
const metres = z.number().positive().max(500);
const ids = z.array(slug).max(256);
const extent = z.number().min(100).max(200000);
const chart = z.strictObject({x: z.number(), z: z.number(), width: extent, height: extent, shore: slug.optional()});
// Independent options, not a scene preset. References resolve in this city.
const fraction = z.number().min(0).max(1);
const season = z.tuple([fraction,z.number()]).refine(([base,change]) =>
  base+change>=0 && base+change<=1,'Seasonal values must stay within 0–1');
const track = z.strictObject({
  score:z.enum(['first-light','window-seat','rain-trees','lantern-walk','sea-glass','night-ferry']),place:text,
});
const fair = z.strictObject({schema:z.literal(1),gate:slug,
  stalls:z.array(z.enum(['rings','snowballs','cocoa','gifts','waffles','chestnuts'])).length(6),
});
const position=z.tuple([z.number(),z.number()]);
const visit = z.strictObject({
  ferry:z.strictObject({schema:z.literal(1),course:z.array(position).min(1).max(32),
    ports:z.array(z.strictObject({place:slug,shore:position,head:position})).length(2)}).optional(),
  climate:z.strictObject({cloud:season,mist:season,warm:fraction,evergreen:fraction}).optional(),
  playlist:z.array(track).min(2).max(12).refine(rows=>new Set(rows.map(r=>r.score)).size===rows.length,'Duplicate track').optional(),
  range: z.number().min(500).max(12000),
  panorama: z.union([z.enum(['none','open','basin']),z.custom<Panorama>(validPanorama)]),
  trails: z.enum(['none','follow','promenade']), waters: z.enum(['none','ocean','basin']),
  coast: slug.optional(), crossing: slug.optional(), arrivalCaption: slug.optional(),
  promenade: z.strictObject({guide: slug, circuit: slug.optional()}).optional(),
  cycle:z.custom<Circuit>(validCircuit).optional(),
  riders:z.custom<Riders>(validRiders).optional(),
  winterFair:z.discriminatedUnion('schema',[fair,fair.extend({schema:z.literal(2),walk:slug})]).optional(),
  levels: slug.optional(),
});
const lines = (n:number) => z.array(label).length(n);
const lettering = z.strictObject({
  hotel:lines(1), gate:lines(2), crest:lines(3), concourse:lines(7),
  departures:lines(11), pairs:lines(4), shops:lines(5), entry:lines(1),
}).partial();
const colors=z.array(color).min(1).max(16);
const horizon=z.looseObject({
  paint:z.strictObject({roof:color,stucco:z.array(color).min(1).max(32)}),
}).transform((plan,ctx)=>{
  try{return readHorizon(plan);}
  catch(e){ctx.addIssue({code:'custom',message:String(e)});return z.NEVER;}
});
const masonry=z.looseObject({zones:z.array(z.looseObject({
  paint:z.strictObject({wall:color,coping:color,roof:color}),
})).max(16)}).transform((plan,ctx)=>{
  try{return readMasonry(plan);}
  catch(e){ctx.addIssue({code:'custom',message:String(e)});return z.NEVER;}
});
const rows=z.looseObject({
  paint:z.strictObject({homes:colors,stores:colors,awnings:colors,trim:color,roof:color,slate:color}),
  mural:z.looseObject({colors}).optional(),
}).transform((plan,ctx)=>{
  try{return readRows(plan);}
  catch(e){ctx.addIssue({code:'custom',message:String(e)});return z.NEVER;}
});

const city = z.strictObject({
  areas: z.record(slug,z.array(z.string().max(200)).min(1).max(64)).optional(),
  schema: z.literal(1), region: text, id: slug, key: slug, canonical: path, center: point,
  bounds: z.strictObject({south: lat, north: lat, west: lon, east: lon}), grid, chart,
  timeZone: text, arrival: slug, walkFrame: z.string().max(100).regex(/^[a-z0-9-]+\/[a-z0-9.-]+$/),
  traffic: z.enum(['left','right']), speed: z.enum(['km/h','mph']),
  images: z.record(slug, pack).optional(),
  packs: z.strictObject({roads: pack, context: pack, detail: pack, relief: pack.optional(), buses: pack.optional()}),
  walks: ids, highlights: ids, prominent: ids, featured: ids, labelScale: z.number().min(0).max(10),
  roadLabels: z.array(z.tuple([text,text])).max(64),
  ways: z.record(group, z.array(way).min(1).max(512)).optional(),
  landings: z.record(group,
    z.strictObject({from: z.int().nonnegative().optional(), to: z.int().nonnegative()})).optional(),
  deckCorrections: z.array(z.strictObject({way, width: metres.max(40).optional(), name: text.optional()})).max(100).optional(),
  scene: z.enum(['estuary','relief','streets','singapore','san-francisco']).default('streets'),
  visit: visit.optional(),
  layout: z.literal('layout.json').optional(),
  art: z.strictObject({drawings:z.unknown().optional(),lettering: lettering.optional(), details: details.optional(),walls:walls.optional(),rotundas:rotundas.optional(),rows:rows.optional(),
    streetLife:z.custom<StreetLife>(validStreetLife).optional(),
    gatherings:z.custom<Gatherings>(validGatherings).optional(),cover:z.unknown().optional(),
    bayTour:bayTour.optional(),upperBay:upperBay.optional(),streetcar:streetcar.optional(),
    townscape:z.unknown().optional(),precinct:z.unknown().optional(),boulevard:z.unknown().optional(),fabric:z.unknown().optional(),harbour:z.unknown().optional(),oldTown:z.looseObject({survey:z.array(surveyedWay).max(12)}).optional(),
    civic:z.unknown().optional(),tram:z.unknown().optional(),roofProfiles:z.unknown().optional(),ridges:z.unknown().optional(),
    depot:z.unknown().optional(),greenway:z.unknown().optional(),exposition:z.unknown().optional(),
    conservatory:z.unknown().optional(),skyrail:z.unknown().optional(),roadstead:z.unknown().optional(),
    memorial:z.unknown().optional(),leisure:z.unknown().optional(),activities:z.unknown().optional(),railway:z.unknown().optional(),
    parade:z.unknown().optional(),
    river:z.looseObject({survey:z.array(riverWay).min(1).max(96)}).optional(),
    overpass:z.looseObject({survey:z.array(surveyedWay).min(2).max(16)}).optional(),
    masonry:masonry.optional(),horizon:horizon.optional(),stands:stands.optional(),marquees:marquees.optional(),gateways:gateways.optional(),squares:squares.optional(),
    palettes: palettes.optional(), facades: facades.default([]), structures: z.array(binding).max(32).optional(),
    landmarks:landmarks.optional(),localHeights:localHeights.optional(),scenic:scenic.optional(),overlooks:overlooks.optional(),fleet:fleet.optional(),waterscape:z.unknown().optional(),
    waterfront: waterfrontArt.optional(), skypark: skypark.optional(), suspension: suspension.optional()}),
});

function parse<T extends z.ZodType>(schema: T, source: unknown, file: string): z.output<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new CourtError(file + ': ' + issue.path.join('.') + ': ' + issue.message);
}

interface EstateSource {
  walk:{summary:{root:string;region:string;destination:string;reader:number};payload:string};
  exterior:unknown;garden:unknown;
}

// A city describes a selection. No input can supply a module, asset URL, Live room or publication head.
export function compileCity(region: unknown, district: string, source: unknown, entries: unknown, layout?: unknown,
  design?: EstateSource) {
  return buildCity(region, district, source, entries, layout, design && {...design, payloadRoot: digest(design.walk.payload)});
}

export function buildCity(region: unknown, district: string, source: unknown, entries: unknown, layout?: unknown,
  design?: EstateSource & {payloadRoot: string}, sharedDetails?: Set<string>) {
  const owner = registered(region);
  const input = parse(city, source, 'city.json');
  const island=input.scene==='estuary'||input.scene==='singapore';
  const profiles=input.art.drawings;
  if ((profiles===undefined)!==(input.scene==='streets'))
    throw new CourtError('Incompatible scene: mismatched drawings for '+input.id);
  const drawings=profiles===undefined?undefined:parse(island?estuaryDrawings:peninsulaDrawings,profiles,'drawings.json');
  const data={...input,art:{...input.art,drawings}};
  const rows = parse(z.array(place).min(1).max(256), entries, 'places.json');
  if (data.region !== owner.id || data.id !== district || data.key === 'at' ||
    !data.canonical.startsWith('/'+owner.countryCode.toLowerCase()+'/'))
    throw new CourtError('City does not belong to this region or district');
  const byId = new Map(rows.map(p => [p.id,p]));
  if (byId.size !== rows.length || !byId.has(data.id)) throw new CourtError('Duplicate place or missing city entrance');
  if (!byId.has(data.arrival) || !data.walkFrame.startsWith(data.key+'/')) throw new CourtError('Invalid arrival or walk frame');
  try { new Intl.DateTimeFormat('en', {timeZone: data.timeZone}); }
  catch { throw new CourtError('Invalid city time zone'); }
  const {south,north,west,east} = data.bounds;
  const inside = (p: z.infer<typeof point>) => p.lat >= south && p.lat <= north && p.lon >= west && p.lon <= east;
  if (south >= north || west >= east || !inside(data.center)) throw new CourtError('Invalid city bounds');
  for (const list of [data.highlights,data.prominent,data.featured]) {
    if (new Set(list).size !== list.length || list.some(id => !byId.has(id))) throw new CourtError('Unknown or repeated guide stop');
  }
  const addresses = new Set<string>();
  const places = rows.map(({path,entry,start,center,...p}) => {
    if ((p.id === data.id) !== (path === '') || !!entry === !!start) throw new CourtError('Invalid entrance: '+p.id);
    if (p.area && (!byId.has(p.area) || p.area === p.id || byId.get(p.area)?.area)) throw new CourtError('Invalid area: '+p.id);
    const target = entry ? byId.get(entry)?.start : start;
    if (!target || (typeof target === 'string' && !data.walks.includes(target))) throw new CourtError('Invalid start: '+p.id);
    const position = typeof target === 'string' ? undefined : 'view' in target ? target.view : target.approach;
    if (position && !inside(position) || center && !inside(center)) throw new CourtError('Outside city: '+p.id);
    const canonical = data.canonical+path, short = '/'+data.key+path;
    for (const address of [canonical,short,...p.aliases??[]]) {
      if (addresses.has(address)) throw new CourtError('Duplicate address: '+address);
      addresses.add(address);
    }
    return {...p,canonical,short,start:target,center:center ?? (typeof target !== 'string' && 'view' in target && path ? target.view : undefined)};
  });
  if (data.chart.shore && !places.find(p => p.id === data.chart.shore)?.center) throw new CourtError('Missing shoreline anchor');
  const ways = Object.values(data.ways ?? {}).flat();
  if (new Set(ways).size !== ways.length || Object.keys(data.landings ?? {}).some(key => !data.ways?.[key]))
    throw new CourtError('Invalid or overlapping way group');
  const {skypark:hotel, suspension, palettes:paint} = data.art;
  if (paint && (data.scene === 'streets' || island !== ('apron' in paint)))
    throw new CourtError('Incompatible scene palettes');
  if (!data.layout && layout !== undefined) throw new CourtError('Undeclared city layout');
  const finishes=wallSites(data.art);
  const surveyed=data.art.waterfront && hotel ? [...waterfrontFootprints(data.art.waterfront),...hotel.joins] : [];
  for(const wall of finishes)surveyed.push(wall.foot);
  const inventory=data.art.landmarks;
  const footprints=inventory?[...surveyed,...inventory.walls.map(w=>w.foot)]:surveyed;
  const site = data.layout && compileLayout(layout,data.grid.frame,byId,data.ways,!!data.packs.buses,footprints,data.scene==='streets');
  if ((data.scene==='streets'||site?.peninsula)&&site?.trails?.walk&&data.visit?.trails!=='follow')
    throw new CourtError('Invalid street trail selection');
  if (data.packs.buses&&data.traffic!=='left')throw new CourtError('Service requires left traffic');
  let boats,waterscape,cover,activities,platforms:PlatformFixture[]|undefined;
  try {
    const activity=site?.estuary?.activity,closed=site?.estuary&&site.trails?.marina?.closed;
    const lap=selectedCircuit(data.visit,activity?.pace,closed);
    selectedRiders(data.visit,activity?.riders,lap,closed,!!site?.estuary&&!!site.groups.coastTrack?.length);
    if(lap){
      const start=places.find(p=>p.id===lap.place)?.start;
      if(!start||typeof start==='string'||!('view' in start))throw Error('Missing cycle start');
    }
    const water=site?.marina?.water;
    boats=selectedFleet(data.art,water,data.visit?.waters==='basin');
    waterscape=readWaterscape(data.art.waterscape,water,site?.reservoir?.view);
    if(data.art.cover!==undefined){
      if(data.scene!=='streets'||!site?.elevation)throw Error('Ground cover requires street elevation');
      cover=readCover(data.art.cover,data.grid.frame);
    }
    if(data.art.streetLife&&data.scene!=='streets')throw Error('Street life requires plain streets');
    const {tram,roofProfiles,ridges,civic,oldTown,harbour,fabric,boulevard,precinct,townscape}=data.art;
    if([townscape,data.art.river,precinct,boulevard,fabric,harbour,oldTown,civic,tram,roofProfiles,ridges].some(part=>part!==undefined)){
      if(data.scene!=='streets'||!site?.elevation||data.key!=='zurich'||data.walkFrame!=='zurich/walk-v1'||
        data.grid.frame!=='zurich-streets-v1')throw Error('Incompatible river or townscape selection');
      if(data.art.river)readRiver(data.art.river,data.grid.frame,data.walkFrame);
      if(townscape!==undefined)readTownscape(townscape,data.grid.frame,data.walkFrame,data.art);
      if(precinct!==undefined)readPrecinct(precinct,data.grid.frame,data.walkFrame);
      if(boulevard!==undefined)readBoulevard(boulevard,data.grid.frame,data.walkFrame);
      if(fabric!==undefined)readFabric(fabric,data.grid.frame,data.walkFrame);
      if(harbour!==undefined)readHarbour(harbour,data.grid.frame,data.walkFrame);
      if(oldTown!==undefined)readOldTown(oldTown,data.grid.frame,data.walkFrame);
      if(civic!==undefined)readCivic(civic,data.grid.frame,data.walkFrame);
      if(tram!==undefined)readTram(tram,data.grid.frame,data.walkFrame);
      if(roofProfiles!==undefined)readRoofProfiles(roofProfiles,data.grid.frame);
      if(ridges!==undefined)readRidges(ridges,data.grid.frame);
    }
    if(data.art.leisure!==undefined)checkLeisure(readLeisure(data.art.leisure,data.grid.frame,data.walkFrame),site);
    if(data.art.activities!==undefined){
      const {grid}=data;
      activities=readActivities(data.art.activities,grid.frame,data.walkFrame);
      checkActivityBounds(activities,({x,z})=>inside(grid.projection==='tangent'
        ? {lat:grid.z-z/grid.south,lon:grid.x+x/grid.east} : fromSVY21(grid.x+x,grid.z-z)));
    }
    // Fitted drawings replace mapped surfaces only in the matching survey.
    function fit(value:unknown,walk:string,read:(value:unknown,frame:string,walk:string)=>unknown){
      if(value===undefined)return;
      if(data.scene!=='streets'||!site?.elevation||data.grid.frame!==data.key+'-streets-v1'||
        data.walkFrame!==walk||!walk.startsWith(data.key+'/'))throw Error('Incompatible fitted street drawing');
      read(value,data.grid.frame,walk);
    }
    fit(data.art.depot,'new-london/walk-v1',readDepot);
    fit(data.art.greenway,'nyc/walk-v2',readGreenway);
    fit(data.art.exposition,'chicago/walk-v2',readExposition);
    fit(data.art.conservatory,'bengaluru/walk-v2',readConservatory);
    fit(data.art.skyrail,data.walkFrame==='new-delhi/walk-v2'?data.walkFrame:'new-delhi/walk-v1',readSkyrail);
    fit(data.art.roadstead,'mumbai/walk-v2',readRoadstead);
    fit(data.art.memorial,'chennai/walk-v2',readMemorial);
    if(data.art.railway!==undefined){
      if(data.scene!=='streets'||!site?.elevation)throw Error('Railway requires street elevation');
      const rail=readRailway(data.art.railway,data.grid.frame,data.walkFrame);
      const {kind}=rail;
      if(kind==='coastal')platforms=rail.data.furniture;
      // The station kits still depend on exact, surveyed wall and street fits.
      const supported={trestle:'chicago/walk-v2',suburban:'mumbai/walk-v2',viaduct:'bengaluru/walk-v2',coastal:'new-london/walk-v1'};
      if(data.walkFrame!==supported[kind]||data.grid.frame!==data.key+'-streets-v1'||!data.walkFrame.startsWith(data.key+'/'))
        throw Error('Incompatible railway selection');
    }
    const {streetcar,bayTour,upperBay,overpass,parade}=data.art;
    if(parade!==undefined){
      if(!island)throw Error('Parade requires an estuary');
      readParade(parade,data.grid.frame,data.walkFrame);
    }
    if(overpass){
      if(!island)throw Error('Overpass requires an estuary');
      readOverpass(overpass,data.grid.frame,data.walkFrame);
    }
    if(streetcar&&(!site?.marketHall||streetcar.frame!==data.walkFrame))throw Error('Missing streetcar walk');
    if(bayTour&&(!island||!boats?.launches||bayTour.frame!==data.grid.frame||!byId.has(bayTour.boarding.place)))
      throw Error('Missing bay tour boarding or vessel');
    if(upperBay){
      const {grid}=data;
      if(data.scene!=='streets'||!site?.elevation||data.region!=='earth/us'||data.id!=='new-york'||data.key!=='nyc'||
        data.walkFrame!==upperBay.frame||grid.frame!=='nyc-streets-v1'||grid.projection!=='tangent'||
        grid.x!==-73.97||grid.z!==40.79||grid.east!==84400||grid.south!==111050)
        throw Error('Incompatible Upper Bay survey');
      const terminals=[['nyc-whitehall',-3633,9928],['nyc-st-george',-8714,16125.4]] as const;
      if(upperBay.service)for(const [id,x,z] of terminals){
        const port=places.find(p=>p.id===id),start=port?.start;
        const view=start&&typeof start==='object'&&'view' in start&&start.view;
        if(!port?.center||!view||Math.hypot((view.lon-grid.x)*grid.east-x,(grid.z-view.lat)*grid.south-z)>=17)
          throw Error('Missing Upper Bay terminal view: '+id);
      }
    }
  }
  catch(e) { throw new CourtError(String(e)); }
  if (island)networkCoach(data.art,!!data.packs.buses,site?.bus,site?.service);
  const survey=site?.elevation??site?.peninsula?.terrain;
  if(site?.elevation?.view&&(!data.visit||site.elevation.view.seaExtent<data.visit.range+500))
    throw new CourtError('Sea extent must cover the visit');
  if (survey && (island||data.scene!=='streets'&&!site?.peninsula||data.packs.relief?.bytes!==surveyBytes(survey.grid)))
    throw new CourtError('Missing or mismatched elevation pack');
  if (site?.landing) {
    const start=places.find(p=>p.id===data.visit?.levels)?.start;
    if (data.scene!=='streets'||!start||typeof start==='string'||!('view' in start))
      throw new CourtError('Missing landing entrance or incompatible scene');
    const {grid}=data,{lat,lon}=start.view;
    if (grid.projection==='tangent')
      checkEntrance(site.landing,{x:(lon-grid.x)*grid.east,z:(grid.z-lat)*grid.south});
    else {
      const {east,north}=svy21([lon,lat]);
      checkEntrance(site.landing,{x:east-grid.x,z:grid.z-north});
    }
  }
  if (drawings && 'parkDetails' in drawings && (site?.coast?.schema ?? 2)<5 &&
      (drawings.parkDetails.top<=7.39 || drawings.parkDetails.slide>.62))
    throw new CourtError('Invalid parkDetails profile');
  if (site?.coast?.furniture) {
    if (!drawings || !('parkDetails' in drawings)) throw new CourtError('Missing park drawing');
    try {
      checkParkRoof(site.coast.furniture,drawings.parkDetails);
      const {playground,planting,marine}=site.coast;
      if (marine) checkVessels(marine,drawings.strand);
      if ('structure' in playground) readGrounds(playground.structure,planting.landscape,playground.radius,drawings.parkDetails);
      if (site.coast.schema>=4) readArcades(site.coast,drawings.hawker,({foot,cm}) => {
        const x=Math.round(foot.x*100),z=Math.round(foot.z*100);
        return Array.from({length:foot.count},(_,i) => i ?
          {x:(x+cm[2*i-2])/100,z:(z+cm[2*i-1])/100} : foot);
      });
    } catch(e) { throw new CourtError(String(e)); }
  }
  if (site?.lakeside?.assembly) {
    if (!site.bandstand || !site.reservoir || !site.inland || !site.estuary || !drawings || !('bandstandRoof' in drawings))
      throw new CourtError('Missing lake context');
    try {
      readLake(site.lakeside,site.bandstand,site.reservoir.dam,site.inland,drawings,site.estuary.roads.opening);
    } catch(e) { throw new CourtError(String(e)); }
  }
  if (site?.fort?.assembly) {
    if (!site.hill || !site.inland || !drawings || !('summit' in drawings))
      throw new CourtError('Missing hill context');
    try {
      readHill(site.fort,site.hill,site.inland,site.ways,site.groups,drawings);
    } catch(e) { throw new CourtError(String(e)); }
  }
  if (site?.botanic?.bandstand.pavilion || site?.inland?.garden.seed!==undefined || site?.botanic?.stage.concert || site?.botanic?.walk) {
    if (!site.botanic || !site.inland || !drawings || !('symphony' in drawings))
      throw new CourtError('Missing garden pavilion context');
    try {
      readPavilion(site.botanic.bandstand,site.inland.garden.seed,drawings.symphony);
      readConcert(site.botanic,drawings.symphony,site.groups.palmValley??[],site.inland.garden.avenue);
      if (site.botanic.walk) readGardenWalk(site.botanic,site.inland,site.ways,drawings);
    } catch(e) { throw new CourtError(String(e)); }
  }
  let estate;
  if (!!site?.estate!==!!design) throw new CourtError('Missing or unexpected estate design');
  if (design) {
    const {walk:{summary,payload},exterior,garden}=design;
    if (!drawings || !('estate' in drawings) || summary.reader!==3 || summary.region!==owner.id ||
        summary.destination!==site?.estuary?.walks.apex) throw new CourtError('Wrong residential walk');
    try {
      const {reader,destination,family,blocks}=JSON.parse(payload);
      if (reader!==3 || destination!==summary.destination) throw new CourtError('Mismatched estate body');
      estate=readEstate({schema:1,root:summary.root,exterior,garden},design.payloadRoot,family,blocks.length,drawings.estate);
    } catch(e) { throw new CourtError(String(e)); }
  }
  if (site?.estuary) {
    const {guides,labels,activity} = site.estuary;
    if (activity.journey!==undefined) {
      if (!site.inland) throw new CourtError('Missing journey context');
      try {
        readJourney(activity,site.fort?.assembly?.paths,site.botanic?.walk?.paths,site.ways,site.inland.ways);
      } catch(e) { throw new CourtError(String(e)); }
    }
    const {coast,crossing,promenade} = data.visit ?? {};
    for (const [role,id] of Object.entries(guides))
      if (places.find(p=>p.id===id)?.start!==role) throw new CourtError('Invalid walk guide: '+id);
    if ((promenade && promenade.guide!==guides.promontory) || (coast && coast!==labels.coast) ||
        (crossing && crossing!==labels.bridge)) throw new CourtError('Inconsistent estuary visit');
    if (data.landings?.baySteps?.from===undefined || !data.landings.lakeLanding)
      throw new CourtError('Missing estuary landing');
  }
  if (data.visit) {
    const {coast,crossing,arrivalCaption,promenade,levels,waters,panorama,trails,winterFair} = data.visit;
    if(data.visit.ferry){
      if(!island||!boats?.launches)throw new CourtError('Missing estuary launch');
      try {
        passage(data.visit.ferry,id=>{
          const start=places.find(p=>p.id===id)?.start;
          if(!start||typeof start==='string'||!('view' in start))return;
          const {grid}=data,{lat,lon}=start.view;
          if(grid.projection==='tangent')return {x:(lon-grid.x)*grid.east,z:(grid.z-lat)*grid.south};
          const {east,north}=svy21([lon,lat]);
          return {x:east-grid.x,z:grid.z-north};
        });
      } catch(e) { throw new CourtError(String(e)); }
    }
    if(winterFair){
      const entrance=(id:string)=>{
        const start=places.find(p=>p.id===id)?.start;
        return start&&typeof start!=='string'&&'view' in start;
      };
      if(!entrance(winterFair.gate)||data.packs.relief||new Set(winterFair.stalls).size!==6||
        winterFair.schema===2&&(winterFair.walk===winterFair.gate||!entrance(winterFair.walk)))
        throw new CourtError('Invalid winter fair');
    }
    for (const id of [coast,crossing,arrivalCaption,promenade?.guide,levels])
      if (id && !byId.has(id)) throw new CourtError('Unknown visit target: '+id);
    if (typeof panorama!=='string' && panorama.walks?.some(id=>!data.walks.includes(id)))
      throw new CourtError('Unknown panorama walk');
    if ((waters === 'ocean' && !survey?.ocean) || (panorama === 'basin' && waters !== 'basin') ||
      (waters === 'basin' && !promenade) ||
      (levels && !site?.landing && !site?.marina) ||
      ((promenade || crossing || trails === 'promenade') && !site?.marina) ||
      (coast && !site?.coast)) throw new CourtError('Missing visit dependency');
  }
  const {layout:_file,art:{waterfront,landmarks:_landmarks,...art},...map} = data;
  if (!!site?.marina !== !!waterfront || !!waterfront !== !!hotel || waterfront && !paint)
    throw new CourtError('Missing waterfront layout or design');
  const marina = site?.marina && waterfront && paint && hotel &&
    waterfrontModels(site.marina,waterfront,site.ways,site.groups.timber ?? [],data.ways?.bayPier ?? [],
      {...paint,skypark:hotel.palette});
  const corrected = new Set<number>();
  for (const {way,width} of data.deckCorrections ?? []) {
    if (corrected.has(way) || !(data.ways?.marinaDeck?.includes(way) || data.ways?.upperDeck?.includes(way)))
      throw new CourtError('Unknown or repeated deck correction');
    corrected.add(way);
    const run = marina?.runs.find(r=>r.way===way);
    if (run && width!==undefined && width!==2*run.half) throw new CourtError('Crossing width mismatch: '+way);
  }
  const structures:SurveyedBinding[] = [...art.structures ?? []];
  const peninsula = site?.peninsula, downtown = site?.downtown;
  const reserved = art.facades.map(m => m.way);
  for(const wall of finishes)if(wall.way!==undefined)reserved.push(wall.way);
  if (inventory&&(island||peninsula?.skyline))
    throw new CourtError('Incompatible landmark selection');
  if (inventory)structures.push(...landmarkModels(inventory));
  if (peninsula?.skyline) {
    const {skyline,survey}=peninsula;
    structures.push(...skylineModels(skyline));
    if('buildings' in skyline)structures.push(...skyline.buildings.map(v=>mappedDrawing(v,survey.walls)));
    else reserved.push(skyline.steeple.way);
  }
  if (downtown) {
    reserved.push(downtown.ion.way);
    structures.push(...roofModels(downtown));
  }
  checkBindings(structures,reserved,paint);
  if (surveyed.length) {
    for (const {model:{foot:f}} of structures) if (f && surveyed.some(foot =>
        foot.x===f.x && foot.z===f.z && foot.count===f.count))
      throw new CourtError('Duplicate surveyed structure');
  }
  // Only contact, height and legacy frontage inputs survive lowering.
  const s = peninsula?.skyline;
  if (!!peninsula !== !!suspension) throw new CourtError('Missing crossing alignment or design');
  if(art.scenic){
    if(island||peninsula?.bay)throw new CourtError('Incompatible scenic span');
    if(peninsula){
      const {gateDeck=[],highway=[]}=site.groups,{ways,roads=[]}=peninsula.survey;
      const reserved=new Set([...gateDeck,...highway,...ways.map(w=>w.way),...roads.map(w=>w.way)]);
      if(art.scenic.replace?.some(w=>reserved.has(w.way)))throw new CourtError('Overlapping span ways');
    }
  }
  const crossings = peninsula && suspension && crossingModels(peninsula,suspension);
  if(art.localHeights&&island)throw new CourtError('Unsupported local heights');
  if(art.rotundas&&island)throw new CourtError('Unsupported street rotundas');
  if(art.overlooks&&(island||!survey))throw new CourtError('Street overlooks require terrain');
  if(art.horizon&&(island||!survey))throw new CourtError('Street horizon requires terrain');
  if(art.masonry&&island)throw new CourtError('Unsupported street masonry');
  if(art.stands&&island)throw new CourtError('Unsupported street stands');
  if(art.marquees&&island)throw new CourtError('Unsupported street marquees');
  if(art.gateways&&island)throw new CourtError('Unsupported street gateways');
  if(art.squares&&island)throw new CourtError('Unsupported street squares');
  const kit=detailBindings(art,byId,platforms,sharedDetails);
  if (waterfront) {
    if (!paint || !('marina' in paint)) throw new CourtError('Missing waterfront paint');
    const {barrage:b,promenade,bay:{hotel:{roofDetails:roof}}}=waterfront;
    const {mirror,door,hatch}=site!.marina!.quay.plaza.van;
    for(const id of [mirror,door,hatch]){
      const [x,y,z,u,h,v]=kit.mount(id,16,paint.iceCream).bounds;
      if(Math.max(-x,u)>2.4||Math.max(-z,v)>1.35||y<.3||h>2.4)
        throw new CourtError('Detail outside van');
    }
    const {bounds:[x,y,z,u,h,v]}=kit.mount(b.lamp,48,{...paint.marina,glow:promenade.glow});
    const width=Math.min(b.light-b.half,b.outer-b.light);
    if (Math.max(-x,u,-z,v)>=width || y<1.2 || h>5) throw new CourtError('Spillway lamp outside clearance');
    for (const model of [kit.mount(roof.lantern,192,paint.riverfront),kit.mount(roof.dormer,32,paint.riverfront)]) {
      const [x,y,z,u,h,v]=model.bounds;
      if (y<20 || h>60 || Math.max(-x,u,-z,v)>10) throw new CourtError('Roof detail outside clearance');
    }
  }
  if (site?.airport) {
    if (!paint || !('changi' in paint)) throw new CourtError('Missing terminal paint');
    const sketch=drawings&&'atriumDetails' in drawings?drawings.atriumDetails:undefined;
    const profile=site.airport.schema>=6?4:site.airport.schema===5?3:site.airport.schema>=3?2:1;
    if(!sketch||('schema' in sketch?sketch.schema:1)!==profile)
      throw new CourtError('Mismatched airport and atriumDetails drawings');
    const {atrium,aisle}=site.airport;
    const bench=kit.mount(aisle.bench,seatMount.budget,paint.changi);
    if(site.airport.schema>=9&&bench.bounds.some((v,i)=>v!==seatMount.bounds[i]))
      throw new CourtError('Seat mount does not match '+aisle.bench);
    for (const {pendants:p,height} of site.airport.halls) if (p) {
      const {bounds:b}=kit.mount(p.model,16,{accent:p.colors[0]});
      const swing=p.wave[0]+p.crest[0];
      if (p.y-swing+b[1]<3 || p.y+swing+b[4]>height-4)
        throw new CourtError('Hanging detail outside clearance: '+p.model);
    }
    const slots=paint.jewel;
    function mount(id:string,bounds?:number[],stripe?:number){
      const model=kit.mount(id,stripe===undefined?32:64,stripe===undefined?slots:{...slots,stripe});
      if(bounds&&model.bounds.some((v,i)=>v!==bounds[i]))
        throw new CourtError('Hall mount does not match '+id);
    }
    if('rooms' in atrium){
      for(const {parts} of atrium.rooms)for(const p of parts){
        if(p.kind==='detail')mount(p.id,p.mounts.bounds);
        if(p.kind==='trestle')mount(p.id,p.model.load.bounds,p.stripe);
      }
    }else{
      const {transit,galleries}=atrium;
      mount(galleries.skywalk,'links' in galleries?galleries.links?.bounds:undefined);
      mount(transit.car,'trestle' in transit?transit.trestle.load.bounds:undefined,transit.stripe);
    }
  }
  if (peninsula && crossings) {
    if (!paint || !('gatePlaza' in paint)) throw new CourtError('Missing plaza paint');
    // Older selections carry the survey finish and fleet in the site kit.
    const legacy=!!peninsula.terrain&&!('schema' in peninsula.terrain);
    if (!drawings || !('viaduct' in drawings) || [peninsula.harbor,paint.wharf,paint.flotilla,paint.ocean,
        paint.headlands?.hill,drawings.flotilla].some(field=>(field!==undefined)!==legacy) ||
        !!(drawings.headlands&&'seam' in drawings.headlands)!==legacy)
      throw new CourtError('Incompatible coastal drawing');
    const {districts,wholeHeight}=peninsula,bundled=requiresStreetLayers(peninsula);
    if(wholeHeight!==undefined&&(bundled||art.horizon&&wholeHeight>art.horizon.mass.high))
      throw new CourtError('Invalid whole-wall height');
    const combined=wholeHeight===undefined&&!art.horizon;
    if([peninsula.mass,peninsula.stucco,paint.headlands,drawings.headlands].some(field=>(field!==undefined)!==combined))
      throw new CourtError('Incompatible horizon selection');
    if(districts){
      const tram=!!districts.tram;
      const festival=!!districts.border&&!tram;
      if(tram!==!!drawings.cableCar||tram!==!!paint.cableCar||festival!==!!drawings.festival||
        festival!==!!paint.festival||tram&&(!districts.border||art.stands))throw new CourtError('Incompatible district drawing');
      const {pier,wharf,bunting,gate,lanterns,column,flags}=districts;
      const sketch=drawings.festival??drawings.cableCar??{},swatch=paint.festival??paint.cableCar??{};
      if([!!pier,!!wharf,!!bunting,'post' in sketch,'blue' in swatch].some(old=>old===!!art.marquees))
        throw new CourtError('Expected one marquee selection');
      if([!!gate,!!lanterns,'flare' in sketch,'jade' in swatch,paint.districts?.gold!==undefined]
        .some(old=>old===!!art.gateways))throw new CourtError('Expected one gateway selection');
      if([!!column,!!flags,'step' in sketch,'statue' in swatch,!!paint.districts].some(old=>old===!!art.squares))
        throw new CourtError('Expected one square selection');
    }else if(drawings.cableCar||drawings.festival||paint.cableCar||paint.festival||paint.districts)
      throw new CourtError('Unexpected legacy district drawing');
    const {skyline,frontages}=peninsula,{frontage}=paint;
    const selected=!!(skyline||inventory);
    if(!selected&&(bundled||art.structures)||
      !!frontage!==selected||!!paint.skyline!==selected)throw new CourtError('Incompatible landmark selection');
    const authored=!skyline||'buildings' in skyline;
    const d=drawings.victorians,p=paint.victorians;
    if(authored===!!d||authored===!!p||!authored&&(!frontages||!frontage||
      !('pastels' in frontage)&&Object.keys(frontage).length!==2))
      throw new CourtError('Incompatible skyline drawing');
    if(frontages&&(art.masonry||!frontage||authored!==('stone' in frontage)))
      throw new CourtError('Incompatible masonry selection');
    const oldRows=!!frontages&&'row' in frontages;
    if(bundled&&oldRows===!!art.rows||oldRows!==!!(d&&'ray' in d)||oldRows!==!!(p&&'roof' in p)||
      oldRows!==!!(frontage&&'pastels' in frontage))throw new CourtError('Incompatible row selection');
    const gables=!!frontages&&'gables' in frontages&&!!frontages.gables;
    if (gables!==!!(d&&'half' in d) || gables!==!!(p&&'step' in p))
      throw new CourtError('Incompatible gable drawing');
    const {finish:{lamp},walk,toll:plaza}=peninsula.span;
    const edge=walk.halfWidth+.01,{viaduct,toll}=drawings;
    if(!(viaduct.joint<edge&&edge<viaduct.walk&&viaduct.walk<=edge+.14))
      throw new CourtError('Sidewalk drawing misses deck edge');
    kit.mount(lamp.model,24,{...crossings.paint,glow:lamp.glow});
    if(!!plaza!==('road' in paint.toll)||!!plaza!==('line' in toll))
      throw new CourtError('Incompatible plaza finish');
    if(plaza&&'line' in toll){
      const {booths,apron:{guides:g,end,half}}=plaza;
      if(g){
        const step=g.step??booths.pitch/half;
        const gap=Math.min(2*end/g.lanes,g.fan*(1-step*(booths.pairs-1)));
        if(end<=toll.inset+toll.line||gap<=toll.inset+2*toll.line||step*g.fan<=2*toll.line)
          throw new CourtError('Plaza guides overlap paint');
      }
      kit.mount(booths.canopy,48,paint.gatePlaza);
      kit.mount(booths.island,64,paint.gatePlaza);
      kit.mount(booths.signal,24,paint.gatePlaza);
    }
    const {cafe,signs,overlook,connection,vistaRoofs}=peninsula.span;
    if(vistaRoofs?art.localHeights:bundled||cafe||!connection)
      throw new CourtError('Incompatible local height selection');
    if((cafe?art.rotundas:bundled||overlook)||!!cafe!==!!signs.cafe||
      !!cafe!==('glass' in paint.toll)||!!cafe!==('panes' in drawings.toll))
      throw new CourtError('Incompatible rotunda selection');
    if(cafe)kit.mount(cafe.eaves,512,paint.gatePlaza);
    if((overlook?art.overlooks:bundled||!connection)||connection&&'plaza' in connection&&connection.plaza.length!==(overlook?3:2)||
      !!overlook!==('viewer' in paint.toll)||!!overlook!==('viewer' in drawings.toll&&drawings.toll.viewer!==undefined))
      throw new CourtError('Incompatible overlook selection');
    if(overlook)kit.mount(overlook.viewer,24,paint.gatePlaza);
  }
  kit.check();
  const selected = site && {...site,estate,marina,
    peninsula: peninsula && crossings && {...peninsula,span:{...peninsula.span,structure:crossings.main},bay:crossings.bay,skyline:s&&{
      hall:{foot:s.hall.foot,height:s.hall.height},radio:{foot:s.radio.foot},clock:{way:s.clock.way,height:s.clock.height},
      ...('buildings' in s?{sites:s.buildings.map(({model,localHeight})=>({id:model.id,foot:model.foot!,localHeight}))}:
        {steeple:s.steeple,lighthouse:s.lighthouse,stadium:s.stadium,pagoda:s.pagoda})}},
    downtown: downtown && {...downtown,market:{...downtown.market,spokes:undefined},
      temple:{way:downtown.temple.way,foot:downtown.temple.foot,steps:downtown.temple.steps,sourceHeight:downtown.temple.sourceHeight}},
  };
  // Index only after footprint, palette and aggregate checks on complete models.
  const mapped=structures.map(({model,...binding})=>({...binding,model:compact(model)}));
  const terrace = hotel && marina && skyparkModels(hotel,marina.sands.museum);
  const compiled = {...map,art:{...art,activities,cover,waterscape,fleet:art.fleet&&boats,skypark:terrace,suspension:crossings?.paint,structures:mapped.length ? mapped : undefined},
    layout:selected,places};
  checkMarketHall(compiled);
  return compiled;
}

type City = ReturnType<typeof compileCity>;

function checkMarketHall({walkFrame,layout,key,id,region,scene,grid,art}: City) {
  const hall = layout?.marketHall;
  if (!!hall !== (walkFrame === 'sf/tangent-122.44w-37.77n-walk-v3'))
    throw new CourtError('layout.marketHall and San Francisco walk-v3 must be selected together');
  if (!hall) return;
  const clock = art.structures?.find(binding => binding.model.id === 'clock');
  if (key !== 'sf' || id !== 'san-francisco' || region !== 'earth/us' || scene !== 'relief' ||
      grid.projection !== 'tangent' || grid.frame !== 'sf-streets-v1' || !layout?.peninsula ||
      !clock?.survey || clock.way !== hall.way)
    throw new CourtError('layout.marketHall requires the surveyed San Francisco clock');
}

// Inspection of declared points, never a coverage claim. Named walks and
// street lookups need their own geometry; a map centre is not a landing.
export function cityCells(city: City, level: number) {
  if (!Number.isInteger(level) || level < 0 || level > earthGrid.maxLevel)
    throw new CourtError('Expected an Earth level from 0 to '+earthGrid.maxLevel);
  type Role = 'center' | 'view' | 'approach';
  type Anchor = {place: string; role: Role; offset: ReturnType<typeof earthPosition>};
  const groups = new Map<string, {origin: Geographic; frame: ReturnType<typeof earthFrame>; anchors: Anchor[]}>();
  const unresolvedStarts: string[] = [];
  function add(place: string, role: Role, point: Geographic) {
    const cell = earthGrid.locate(point,level);
    let group = groups.get(cell);
    if (!group) {
      const origin = earthGrid.center(cell);
      group = {origin, frame: earthFrame(origin), anchors: []};
      groups.set(cell,group);
    }
    group.anchors.push({place,role,offset:group.frame.toLocal(earthPosition(point))});
  }
  for (const {id,center,start} of city.places) {
    if (center) add(id,'center',center);
    if (typeof start === 'string') unresolvedStarts.push(id);
    else if ('view' in start) add(id,'view',start.view);
    else if (start.approach) add(id,'approach',start.approach);
    else unresolvedStarts.push(id);
  }
  const cells = Array.from(groups.keys()).sort().map(cell => {
    const {origin,anchors} = groups.get(cell)!;
    return {cell,origin,anchors};
  });
  return {level,cells,unresolvedStarts};
}

export function cityAreas(city: City) {
  try { return areaParts(city); }
  catch (e) { throw new CourtError(e instanceof Error ? e.message : 'Invalid area'); }
}

// Compact form of one reviewed catalog entry; no newline, wrapper or URLs.
export function cityPackage(city: City) {
  cityCatalog([city]);
  return new TextEncoder().encode(JSON.stringify(city));
}

// One reviewed set. Directory, asset and route identities must agree before
// any of the cities can be selected. No inference from geography or packs.
export function cityCatalog(selections: City[]) {
  if (!selections.length || selections.length > 32) throw new CourtError('Expected 1–32 cities');
  const keys = new Set<string>(), places = new Set<string>(), routes = new Set<string>();
  for (const city of selections) {
    const {key,scene,id,layout,packs,walks,art} = city;
    if (keys.has(key)) throw new CourtError('Duplicate asset key: '+key);
    checkMarketHall(city);
    keys.add(key);
    cityAreas(city);
    if (scene === 'streets') {
      if (id === 'singapore' || id === 'san-francisco' || key === 'sg' || key === 'sf' ||
          layout && !layout.landing && !layout.elevation && !layout.parkland && !layout.borders && !layout.trails?.walk && !layout.service ||
          !!layout?.elevation !== !!packs.relief || !!layout?.service !== !!packs.buses ||
          walks.length || art.skypark || art.suspension ||
          city.ways || city.landings || city.deckCorrections)
        throw new CourtError('Unsupported street capability: '+id);
    } else {
      const estuary = scene==='estuary' || scene==='singapore';
      if ((scene==='singapore' || scene==='san-francisco') && id!==scene ||
          (key==='sg')!==(id==='singapore') || (key==='sf')!==(id==='san-francisco') ||
          (key==='sg' && !estuary) || (key==='sf' && estuary) ||
          !layout || !art.palettes || (estuary
            ? !layout.estuary || layout.peninsula || !layout.marina || !layout.downtown || !layout.airport ||
              !layout.inland || !art.skypark || !!layout.bus!==!!packs.buses || !!packs.relief || walks.join(',') !== 'promontory,apex'
            : layout.marina || !layout.peninsula || !art.suspension || !packs.relief || !!packs.buses || walks.length))
        throw new CourtError('Incompatible scene: '+id);
    }
    for (const place of city.places) {
      if (places.has(place.id)) throw new CourtError('Duplicate place: '+place.id);
      places.add(place.id);
      for (const route of new Set([place.canonical,place.short,...place.aliases ?? []])) {
        if (routes.has(route)) throw new CourtError('Duplicate route: '+route);
        routes.add(route);
      }
    }
  }
  return {schema:1, cities:Object.fromEntries(selections.map(c => [c.id,c]))};
}
