import {z} from 'zod';
import {CourtError, slug} from '../compiler.ts';
import {shopfront,shopfronts} from './streets/shopfront.ts';
import {readBorders} from './streets/borders.ts';
import {readParkland} from './streets/parkland.ts';
import {readStreetLayout,readStreetWalk} from './streets/layout.ts';
import {readElevation} from './streets/survey.ts';
import {readService} from './streets/service.ts';
import {pose, label, color, way, ways, group, coordinate, index, fade, point, size, foot, northSouth, axis,
  vicinity, bounds, planting, outline, clearings, anchored, segment, rectangle, matchSurveys, matchWays, surveyPoints, surveyedWay, circuitWay, serviceWay, surrounds} from './shapes.ts';
import {embankment,hillGrid,terracedHill} from '../../packages/sdk/src/relief.ts';
import {inland} from './inland/layout.ts';
import {coast} from './coast/layout.ts';
import {airport} from './airport/layout.ts';
import {marina, marinaFootprints} from './marina/layout.ts';
import {peninsula, peninsulaFootprints} from './peninsula/layout.ts';
import {marketHall} from './peninsula/market-hall.ts';
import {downtown} from './downtown/layout.ts';

const node = z.int().min(0).max(0xffffffff);
const offset = z.number().min(-4).max(4);
const trail = z.strictObject({
  center: point, range: z.number().positive().max(5000), closed: z.boolean(),
  paths: z.array(z.union([ways,group])).min(1).max(16),
  ends: z.strictObject({from: node, to: node}).optional(),
  offsets: z.array(z.strictObject({node, x: offset, z: offset})).max(128),
}).refine(({closed,ends}) => !ends || !closed && ends.from !== ends.to, 'Invalid open trail endpoints');
const bandstand = z.strictObject({center: point, spur: point})
  .refine(({center:a,spur:b}) => Math.hypot(a.x-b.x,a.z-b.z) >= 1, 'Invalid bandstand approach');
const hill = hillGrid.extend({
  park:foot,gate:foot.extend({count:z.literal(6)}),summit:outline,planting,palms:bounds,clearings,
}).transform(terracedHill);
const reservoir = z.strictObject({
  bounds, park: foot, lake: foot, woods: outline, forest: planting, lawn: planting,
  view: fade.safeExtend({west: coordinate, east: coordinate, z: coordinate}).refine(v => v.west < v.east).optional(),
  course: point, sightline: point, quay: point, dam:embankment,
});
const oriented = z.strictObject({center: point, axis});
const board = z.strictObject({bearing: z.number().min(0).lt(360), width: size.min(1).max(6)});
const fairway = z.strictObject({tee: point, green: point, width: size.min(5).max(60), bend: z.number().min(-60).max(60)})
  .refine(({tee,green,width,bend}) => {
    const length = Math.hypot(green.x-tee.x,green.z-tee.z);
    return length >= Math.max(50, 2*width, 3*Math.abs(bend)) && length <= 600;
  }, 'Invalid fairway');
const lakeside = z.strictObject({
  assembly:z.strictObject({schema:z.literal(1),design:z.unknown()}).optional(),
  fairways: z.array(fairway).max(36),
  crestBoards: z.array(board.extend({place: slug, along: size, offset: size})).max(16),
  boards: z.array(board.extend({text: label, at: point})).max(64),
  drawOff: anchored, lodge: rectangle, sheds: z.array(rectangle).max(32), shelter: anchored,
  lilies: z.strictObject({pond: bounds, count: z.int().min(0).max(512), channel: segment.safeExtend({radius: size})}),
  launch: z.strictObject({
    focus: point, jetty: oriented, kayaks: z.array(pose.extend({tint: color})).max(32),
    palms: z.strictObject({start: point, step: point, count: z.int().min(0).max(64)})
      .refine(({step}) => Math.hypot(step.x,step.z) >= 1 && Math.hypot(step.x,step.z) <= 20, 'Invalid palm spacing'),
    lanes: z.strictObject({start: point, spacing: size.max(50), interval: size.max(50),
      rows: z.int().min(1).max(8), buoys: z.int().min(1).max(64)}),
  }),
});
const aligned = anchored.extend({axis});
const fort = z.strictObject({
  assembly:z.strictObject({schema:z.literal(1),paths:z.array(surveyedWay).length(13),design:z.unknown()}).optional(),
  centre: aligned, memorial: anchored, halls: z.array(foot).max(32), lighthouse: anchored,
  mast: aligned, bungalow: aligned, hotel: anchored.extend({base: size}),
  arches: z.array(oriented).max(16), domes: z.array(point).max(16),
  tablets: z.array(segment).max(16), hedge: segment,
  gates: z.strictObject({focus: point, north: point, south: point})
    .refine(({north,south}) => north.z < south.z && Math.hypot(north.x-south.x,north.z-south.z) <= 200, 'Invalid gates'),
  fountain: z.strictObject({focus: point, center: point}),
  approach: z.strictObject({west: coordinate, eastStart: coordinate, split: coordinate})
    .refine(a => a.west < a.eastStart && a.eastStart < a.split, 'Invalid fort approach'),
});
const botanic = z.strictObject({
  center: point, park: foot, orchids: foot, rain: foot, ginger: foot, lakes: z.array(foot).max(32),
  bandstand: anchored.extend({
    pavilion:z.strictObject({
      schema:z.literal(1),approach:surveyedWay,forecourt:vicinity.extend({end:point}),design:z.unknown(),
    }).optional(),
  }),
  stage: anchored.extend({
    skew: z.number().min(-1).max(1),
    concert:z.strictObject({
      schema:z.literal(1),lake:z.int().nonnegative(),shore:surveyedWay,
      avenues:z.array(serviceWay).min(1).max(16),design:z.unknown(),
    }).optional(),
  }), hall: foot,
  walk:z.strictObject({
    schema:z.literal(1),
    paths:z.strictObject({
      hall:surveyedWay, gateIn:surveyedWay, gateOut:surveyedWay, dial:circuitWay,
      falls:surveyedWay, bridge:surveyedWay, bank:surveyedWay, rain:surveyedWay, wetland:surveyedWay,
    }),
    ponds:z.strictObject({falls:index,swan:index,eco:index}),design:z.unknown(),
  }).optional(),
  sundial: z.strictObject({center: point, hedges: z.array(coordinate).max(8)}),
  gate: oriented, falls: point, flock: point, swans: z.array(pose.extend({black: z.boolean()})).max(32),
  planting, palms: bounds, forest: point, valley: vicinity.extend({end: point}),
  avenue: northSouth, arbors: northSouth, rainEnd: coordinate, thinBefore: coordinate,
  clearings, sightlines: z.array(point).max(32),
});
// Visual and activity recipes share the physical selection; none adds access.
const near = z.number().min(400).max(5000);
const pitch = size.min(.5).max(16);
const width = size.min(1).max(4);
const speed = size.min(1).max(12);
const lane = z.strictObject({step:size.min(32),speed});
const limits = (max:number)=>z.tuple([z.number().min(-max).negative(),z.number().positive().max(max)]);
const walkRoles = z.strictObject({promontory:slug,apex:slug});
const estuary = z.strictObject({
  walks:walkRoles.refine(w=>w.promontory!==w.apex,'Duplicate walk'),
  guides:walkRoles.default({promontory:'promontory',apex:'apex'}),
  labels:z.strictObject({bridge:slug,grove:slug,garden:slug,hill:slug,coast:slug,dam:slug,lake:slug,fork:slug,course:slug,quay:slug}),
  windows:z.strictObject({waterfront:near,court:near,coast:near,channel:near,grove:near,skyline:near,fixtures:size}),
  roads:z.strictObject({
    promenade:width,narrow:width,walk:width,paint:z.strictObject({track:color,trail:color,green:color,brick:color,timber:color}),
    dashes:z.strictObject({pitch,length:size}).refine(d=>d.length<d.pitch,'Invalid dash interval'),
    joints:pitch,roots:pitch,planks:size.min(.15).max(1),woodPosts:pitch,steelPosts:pitch,opening:width,trailSuffix:label,
  }).refine(r=>r.narrow<=r.promenade,'Inverted promenade widths'),
  activity:z.strictObject({
    journey:z.unknown().optional(),
    pace:z.strictObject({cycle:speed.gt(3),shared:speed.max(3),raised:speed.max(3)}).optional(),
    riders:z.strictObject({loop:size.max(2),track:size.max(2),lanes:z.tuple([lane,lane])}).optional(),
    audience:z.array(z.tuple([z.number().min(-4).max(4),z.number().min(0).max(5)])).length(5)
      .refine(a=>!a[0][0] && !a[0][1] && a.slice(1).every(([,z])=>z>=1),'Invalid performer or audience'),
    scope:z.strictObject({reach:size.max(1),height:size.min(1).max(2),pan:limits(180),tilt:limits(85),zoom:z.int().min(2).max(32)}),
  }),
}).transform(r=>({schema:1 as const,...r}));

const borders=z.strictObject({schema:z.literal(1),sites:z.array(z.strictObject({
  survey:surveyedWay,focus:point,range:z.number(),pitch:size,offset:size,clear:size,margin:z.number(),
  shrub:size,spread:size,bloom:size,paint:z.strictObject({tint:color,leaf:color,hedge:color,rose:color,lilac:color}),
})).min(1).max(16)});

const layout = z.strictObject({
  schema: z.literal(1), frame: slug, ways: z.record(group,way), groups: z.record(group,ways),
  trails: z.record(group,trail).optional(),
  estuary:estuary.optional(),estate:z.literal('apex').optional(),marina: marina.optional(),
  bus: z.strictObject({dwell: z.int().min(5).max(60), headway: z.int().min(30).max(3600), cruise: size.min(3).max(25)}).optional(),
  airport: airport.optional(), shopfront:shopfront.optional(),shopfronts:shopfronts.optional(),
  downtown: downtown.optional(), coast: coast.optional(), inland:inland.optional(), bandstand: bandstand.optional(),
  hill: hill.optional(), reservoir: reservoir.optional(),
  lakeside: lakeside.optional(), fort: fort.optional(), botanic: botanic.optional(),
  parkland:z.unknown().optional(), borders:borders.optional(),
  service:z.unknown().optional(), marketHall: marketHall.optional(),
  peninsula: peninsula.optional(), landing:z.unknown().optional(), elevation:z.unknown().optional(),
});

// Earlier crossings selected landmarks, facade rows and park planting as a set.
export function requiresStreetLayers({terrain,districts,frontages}:z.output<typeof peninsula>){
  return !!(terrain||districts||frontages);
}

export function compileLayout(source: unknown, frame: string, places: ReadonlyMap<string,unknown>,
  groups: Record<string,number[]> | undefined, buses: boolean, surveyed: z.output<typeof foot>[] = [], plain=false) {
  const parsed = layout.safeParse(source);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new CourtError('layout.json: '+issue.path.join('.')+': '+issue.message);
  }
  const data = parsed.data;
  const {bus,airport,coast} = data;
  if (data.frame !== frame) throw new CourtError('Wrong layout frame');
  if (bus && (!buses || bus.headway <= bus.dwell)) throw new CourtError('Invalid bus interval or missing pack');
  if (data.service!==undefined&&(!bus||!plain&&!data.estuary||data.peninsula)) throw new CourtError('Incompatible street service');
  if (airport && (!places.has(airport.atrium.place) || airport.halls.some(h => !places.has(h.place)))) throw new CourtError('Invalid terminal');
  const {scenic,promenade,coastTrack} = data.groups;
  if (data.marina && (!scenic || !promenade) || coast && (!coastTrack || !data.trails?.coast?.ends || data.trails.coast.paths.length !== 2))
    throw new CourtError('Missing waterfront ways or coastal walk');
  const routes = [...(scenic ?? []),...(promenade ?? []),...(coastTrack ?? [])];
  if (new Set(routes).size !== routes.length) throw new CourtError('Overlapping waterfront ways');
  const footprints = [...surveyed];
  if (airport) footprints.push(airport.tower.foot,airport.atrium.foot,...airport.overlaps.map(o=>o.foot),
    ...airport.halls.flatMap(h=>h.openings.map(o=>o.foot)));
  if (coast) footprints.push(...[...coast.terraces,...coast.markets,...coast.shelters].map(s => s.foot));
  if (data.downtown) {
    const {market,temple,ion,stations,customs} = data.downtown;
    footprints.push(market.foot,temple.foot,ion.foot,customs.foot,...stations.map(s=>s.foot));
  }
  const parkBuildings:z.output<typeof foot>[] = data.hill ? [data.hill.gate] : [];
  if (data.lakeside) {
    const {crestBoards,drawOff,lodge,sheds,shelter} = data.lakeside;
    if (!data.reservoir || !data.bandstand) throw new CourtError('Missing reservoir or bandstand');
    const {start,end,half,bank} = data.reservoir.dam;
    const length = Math.hypot(end.x-start.x,end.z-start.z);
    if (crestBoards.some(b => !places.has(b.place) || b.along >= length || b.offset < half || b.offset >= bank))
      throw new CourtError('Invalid crest board');
    parkBuildings.push(drawOff.foot,lodge,...sheds,shelter.foot);
  }
  if (data.fort) {
    if (!data.hill) throw new CourtError('Missing hill');
    const {centre,memorial,halls,lighthouse,mast,bungalow,hotel} = data.fort;
    parkBuildings.push(centre.foot,memorial.foot,...halls,lighthouse.foot,mast.foot,bungalow.foot,hotel.foot);
  }
  if (data.botanic) {
    const {bandstand,stage,hall} = data.botanic;
    parkBuildings.push(bandstand.foot,stage.foot,hall);
  }
  if (data.inland) {
    const {hill,botanic,reservoir,bandstand,ways,inland:s}=data, route=data.trails?.reservoir;
    if (!hill || !botanic || !reservoir || !bandstand || !data.lakeside || !data.fort ||
        !route?.closed || route.paths.length!==s.trails.length ||
        Object.keys(s.ways).some(k=>!ways[k]) || !groups?.reservoirDeck?.includes(ways.spur) ||
        !groups.reservoirDeck.includes(ways.zigzag) || !data.groups.fortApproach?.includes(ways.fortPassage))
      throw new CourtError('Missing inland selection or walk');
    matchSurveys(s.parks,[hill.park,botanic.park,botanic.orchids,botanic.rain,botanic.ginger,reservoir.park]);
    matchSurveys(s.water,[reservoir.lake,...botanic.lakes]);
    matchSurveys(s.buildings,parkBuildings);
    const {concert,center}=botanic.stage;
    if (concert) {
      // Check the chosen lake, not just a nearby water ring with the same role.
      function contains(rows:typeof s.water,key:z.output<typeof foot>|undefined) {
        const row=key&&rows.find(({foot:f})=>f.x===key.x&&f.z===key.z&&f.count===key.count);
        if (!row) return false;
        return surrounds(surveyPoints(row),center,0);
      }
      if (!contains(s.buildings,botanic.stage.foot) || !contains(s.water,botanic.lakes[concert.lake]))
        throw new CourtError('Invalid concert stage or lake');
    }
    const same=(a:{x:number;z:number},b:{x:number;z:number})=>a.x===b.x && a.z===b.z;
    if (!same(s.ways.dam.foot,reservoir.dam.start) || !same(s.ways.spur.foot,bandstand.center) ||
        !same(s.trails[0].foot,reservoir.dam.start) || s.hill.belt<hill.well.outer)
      throw new CourtError('Invalid inland landing');
  }
  footprints.push(...parkBuildings);
  if (!!data.estuary!==!!data.marina || data.estuary && Object.values(data.estuary.labels).some(id=>!places.has(id)))
    throw new CourtError('Missing estuary layout or label');
  if (data.marina) {
    const required = ['levelDeck','barrageRoof','forest','palmValley','fortBrick','fortTerrace','fortCovered','fortGreen'];
    if (!coast || !data.trails?.marina || required.some(k=>!data.groups[k]))
      throw new CourtError('Missing estuary coast, trail or way group');
    const main = data.groups.helixDeck;
    const {palms,garden,timber} = data.ways;
    matchWays(data.marina.sands.rows,[palms,garden]);
    if (palms===timber || garden===timber) throw new CourtError('Overlapping planting rows');
    const decks = [data.ways.barrage,data.ways.rhuBridge];
    if (decks[0]===decks[1] || decks.some(w => !w || !groups?.marinaDeck?.includes(w)))
      throw new CourtError('Missing waterfront deck');
    const shared = new Set(data.marina.bayfront.runs.flatMap(r => r.parts.map(p => p.way)));
    for (const {way} of data.marina.parkway.runs) {
      if (shared.has(way)) throw new CourtError('Overlapping elevated ways');
      shared.add(way);
    }
    if (!main || new Set(main).size!==main.length || main.some(w => shared.has(w)) ||
      decks.some(w => shared.has(w) || main.includes(w)) ||
      data.marina.helix.arms.some(a => main.includes(a.way) || shared.has(a.way) || decks.includes(a.way)))
      throw new CourtError('Missing or overlapping bridge ways');
    footprints.push(...marinaFootprints(data.marina));
  }
  if (data.borders&&!plain&&!data.peninsula) throw new CourtError('Incompatible street borders');
  if (data.parkland!==undefined&&!plain&&!data.peninsula&&!data.estuary) throw new CourtError('Incompatible parkland selection');
  if (data.peninsula) {
    if(plain||data.landing!==undefined)throw new CourtError('Incompatible crossing selection');
    if((data.peninsula.terrain===undefined)===(data.elevation===undefined))
      throw new CourtError('Expected one elevation survey');
    const {districts,span,survey,skyline}=data.peninsula;
    if(districts ? span.wallRange!==undefined : span.wallRange===undefined||skyline)
      throw new CourtError('Expected one survey wall range');
    const {forest,clearings,border,bends}=districts??{},bundled=requiresStreetLayers(data.peninsula);
    if (data.trails!==undefined) {
      if (bundled) throw new CourtError('Incompatible street trail');
      readStreetWalk(data.trails);
    }
    if (bundled &&
        (!!forest!==!!clearings || !!forest===(data.parkland!==undefined)))
      throw new CourtError('Expected one parkland selection');
    const join=data.peninsula.span.connection;
    if (join) {
      if (data.groups.tollLanes) throw new CourtError('Duplicate toll lane selection');
      if ('pairs' in join) data.groups.tollLanes=[...join.pairs.map(([a])=>a),...join.pairs.map(([,b])=>b)];
    }
    const legacy=data.ways.lombard;
    if (!!legacy!==!!border||!!legacy!==!!bends||legacy&&data.borders)
      throw new CourtError('Incompatible border selection');
    if (!!span.toll!==!!data.groups.tollLanes || !!data.groups.bayBridge!==!!data.peninsula.bay)
      throw new CourtError('Missing peninsula ways');
    const {roads}=survey,{highway,gateDeck}=data.groups;
    if (roads) {
      if (!join || bundled || skyline || data.peninsula.bay || highway || gateDeck)
        throw new CourtError('Mixed crossing road selections');
    } else {
      if (!highway || !gateDeck) throw new CourtError('Missing peninsula ways');
      const deck = [...gateDeck,...span.eastWalk];
      if (new Set(deck).size !== deck.length) throw new CourtError('Duplicate bridge way');
    }
    if (!places.has(span.place)) throw new CourtError('Missing bridge label');
    const selected = peninsulaFootprints(data.peninsula);
    matchSurveys(survey.walls,selected);
    const mapped = skyline?[skyline.clock,skyline.glasshouse,skyline.pyramid,skyline.lookout,skyline.rotunda,skyline.tapered,
      ...('buildings' in skyline?skyline.buildings.map(b=>({way:b.way,foot:b.model.foot!})):[skyline.steeple])]:[];
    for (const {foot:f,way} of survey.walls) {
      const m=mapped.find(({foot:q})=>q.x===f.x && q.z===f.z && q.count===f.count);
      if (m?.way!==way) throw new CourtError('Mismatched skyline way');
    }
    const lanes=data.groups.tollLanes??[];
    const crossing=[...span.eastWalk,...span.approach,...span.vista,...lanes];
    matchWays(survey.ways,legacy?[...crossing,legacy]:crossing);
    if (roads) {
      crossing.push(...roads.map(w=>w.way));
      if (new Set(crossing).size!==crossing.length) throw new CourtError('Overlapping crossing roads');
    }
    if(data.borders?.sites.some(({survey})=>crossing.includes(survey.way)))
      throw new CourtError('Border overlaps crossing');
    if (lanes.length!==4*(span.toll?.booths.pairs??0) || survey.ways.slice(0,span.eastWalk.length).some(r=>
      r.kind!=='cycleway' || r.grade!==1 || (r.flags!==0 && r.flags!==32)))
      throw new CourtError('Invalid toll lane or walkway selection');
    if (join) {
      const lines=new Map(survey.ways.map(r=>[r.way,surveyPoints(r)]));
      const same=(a:{x:number;z:number},b:typeof a)=>a.x===b.x&&a.z===b.z;
      const within=(p:{x:number;z:number})=>Math.abs(p.x-span.center.x)<join.extent[0]&&
        Math.abs(p.z-span.center.z)<join.extent[1];
      for (const row of roads??[]) {
        const {grade,kind,flags}=row;
        const valid=grade===0?(kind==='motorway'||kind==='motorway_link')&&(flags===1||flags===9):
          grade===1&&(kind==='motorway'&&(flags===9||flags===41)||kind==='cycleway'&&(flags===24||flags===56));
        if (!valid || grade && !surveyPoints(row).every(within)) throw new CourtError('Invalid crossing road');
      }
      if (!span.eastWalk.every(id=>lines.get(id)!.every(within))||!span.gap.via.every(within))
        throw new CourtError('Deck outside crossing window');
      for (const side of ['south','north'] as const) {
        let end:{x:number;z:number}=span.portals[side];
        for (const step of join[side]) {
          const path=lines.get(Math.abs(step))!;
          if (step<0) path.reverse();
          const n=Math.abs(step)===span.vistaStop?join.stop:path.length-1;
          if (!same(path[0]!,end)||n>=path.length) throw new CourtError('Invalid approach join');
          if (!path.slice(0,n+1).every(within)) throw new CourtError('Approach outside crossing window');
          end=path[n]!;
        }
      }
      if ('pairs' in join) {
        if(!span.toll)throw new CourtError('Missing plaza');
        const {split,merge,apron}=span.toll;
        if (join.pairs.some(([a,b])=>{
          const first=lines.get(a)!,last=lines.get(b)!;
          return !same(first[0]!,split)||!same(first.at(-1)!,last[0]!)||!same(last.at(-1)!,merge);
        })) throw new CourtError('Mismatched toll lane pair');
        if (join.plaza[0]<Math.max(apron.entry,apron.exit)+apron.half||join.plaza[1]<join.plaza[0]+250||
            join.clear[0]<apron.half||join.clear[1]<join.clear[2])
          throw new CourtError('Insufficient plaza clearance');
      } else if (join.clear[0]<join.clear[1]) throw new CourtError('Insufficient approach clearance');
    }
    footprints.push(...selected);
  }
  const keys = footprints.map(f => [f.x,f.z,f.count].join(':'));
  if (new Set(keys).size !== keys.length) throw new CourtError('Duplicate footprint');
  let segments = 0;
  const trails = data.trails && Object.fromEntries(Object.entries(data.trails).map(([key,route]) => {
    if (new Set(route.offsets.map(o => o.node)).size !== route.offsets.length) throw new CourtError('Duplicate trail offset');
    const paths = route.paths.map(path => {
      if (typeof path !== 'string') return path;
      if (!groups || !Object.hasOwn(groups,path)) throw new CourtError('Unknown trail group: '+path);
      return groups[path]!;
    });
    for (const path of paths) segments += path.length;
    if (segments > 4096) throw new CourtError('Too many trail segments');
    return [key,{...route,paths}];
  }));
  if (coast) {
    const route=trails!.coast, stem=groups?.jetty, head=groups?.jettyHead, stub=data.ways.jettyStub;
    if (route.closed || route.offsets.length || !stem || stem.length!==coast.joins.length+1 ||
        route.paths[1].length!==stem.length || stem.some((w,i) => w!==route.paths[1][i]) ||
        head?.length!==1 || !stub || new Set([...stem,...head,stub]).size!==stem.length+2)
      throw new CourtError('Invalid coastal walk or jetty ways');
  }
  // Other layouts remain inspectable on their own; catalog admission
  // still requires a complete supported selection.
  const street=!data.peninsula&&(data.landing!==undefined||data.elevation!==undefined||
    plain&&(bus||data.trails?.walk||data.parkland!==undefined||data.borders||data.service!==undefined))?readStreetLayout(data,frame):undefined;
  const elevation=data.peninsula&&data.elevation!==undefined?readElevation(data.elevation):street?.elevation;
  const parkland=data.parkland===undefined?undefined:street?.parkland??readParkland(data.parkland);
  const planting=data.borders&&(street?.borders??readBorders(data.borders));
  if(data.shopfront&&data.shopfronts||data.shopfront&&data.shopfront.schema!==1||(data.shopfront||data.shopfronts)&&!data.estuary)
    throw new CourtError('Unsupported shopfront layout');
  const service=data.estuary&&data.service!==undefined?readService(data.service):street?.service;
  return {...data,parkland,borders:planting,landing:street?.landing,elevation,service,trails};
}
