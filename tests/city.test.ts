import {expect, test} from 'bun:test';
import registry from '../atlas/sources.json';
import {compileCity} from '../src/index.ts';
import {beach} from '../src/city-coast.ts';
import {circuit, gardenBridge} from '../src/city-marina.ts';
import {terrain} from '../src/city-peninsula.ts';

test('portal corrections identify distinct samples on the selected relief grid', () => {
  const grid = {west:-200,north:-100,pitch:20,columns:11,rows:6};
  const point = {x:0,z:0};
  const land = {grid, ocean:{west:-190,east:-80}, beaches:[], park:{north:-40,south:0,east:0}, presidio:point,
    headlands:{corner:point,landTo:0,west:{x:-100,z:-10},east:{x:-10,z:-50}}};
  const valid = (grade: number[][]) => terrain.safeParse({...land,grade}).success;
  expect(valid([[-200,-100,10],[0,0,20]])).toBe(true);
  expect(terrain.safeParse({...land,grade:[],ocean:{west:-80,east:-190}}).success).toBe(false);
  expect(valid([[0,-5,5]])).toBe(false);
  expect(valid([[20,-20,5]])).toBe(false);
  expect(valid([[0,0,1],[0,0,2]])).toBe(false);
});

test('sand and rock spans may share a tip but cannot overlap or run backwards', () => {
  const from = {x:50,z:0,index:2}, to = {x:0,z:10,index:12};
  const valid = (reaches: number[][]) => beach.safeParse({from,to,reaches}).success;
  expect(valid([[2,4,6],[6,8],[10,12]])).toBe(true);
  expect(valid([[2,4,6],[5,8]])).toBe(false);
  expect(valid([[2,4,3]])).toBe(false);
});

test('a boat circuit closes implicitly with a bounded last leg', () => {
  const path = [{x:0,z:0},{x:0,z:80},{x:400,z:80},{x:400,z:0}];
  expect(circuit.safeParse(path).success).toBe(true);
  expect(circuit.safeParse([...path,path[0]]).success).toBe(false);
  expect(circuit.safeParse([...path,{x:650,z:0}]).success).toBe(false);
});

test('the indoor bridge gap joins a level roof to a descending walk and level landing', () => {
  const path = [16.5,16.5,16.5,16.5,12,9,6,3,0,0].map((y,x) => ({x,y,z:0}));
  const bridge = {hall:{x:2,z:0,count:6}, groundFrom:6, path, legs:[1,1,null,2,3,4,4,5,6],
    approach:[{x:10,z:0},{x:11,z:1}], labels:[1,2,3]};
  expect(gardenBridge.parse(bridge).path).toEqual(path);
  expect(gardenBridge.safeParse({...bridge,groundFrom:8}).success).toBe(false);
  expect(gardenBridge.safeParse({...bridge,legs:bridge.legs.toReversed()}).success).toBe(false);
  expect(gardenBridge.safeParse({...bridge,path:path.with(8,{x:8,y:1,z:0})}).success).toBe(false);
});

test('a city resolves local starts but cannot grant authority or address another city', () => {
  const region = {...registry.regions.find(r => r.id === 'earth/us'), schema: 1,
    kind: 'region-source', stage: 'planned', coordinateSystem: 'WGS84'};
  const pack = {bytes: 128, sha256: 'a'.repeat(64)};
  const center = {lat: 40, lon: -100};
  const map = {schema: 1, region: region.id, id: 'sample', key: 'sample', canonical: '/us/sample', center,
    chart: {x: 0, z: 0, width: 800, height: 500}, timeZone: 'Etc/UTC', arrival: 'pier', walkFrame: 'sample/walk-v1',
    grid: {projection: 'tangent', frame: 'sample-v1', x: -100, z: 40, east: 85000, south: 111000},
    bounds: {south: 39, north: 41, west: -101, east: -99}, traffic: 'left', speed: 'mph',
    packs: {roads: pack, detail: pack, context: pack}, walks: [], roadLabels: [], labelScale: 0,
    highlights: ['pier'], prominent: [], featured: [], art: {}};
  const home = {id: 'sample', name: 'Sample', path: '', entry: 'pier', icon: 'water'};
  const pier = {id: 'pier', name: 'Pier', path: '/pier', start: {view: center, heading: 12}, icon: 'bridge'};
  const build = (row = {}, change = {}) => compileCity(region,'sample',{...map,...change},[home,{...pier,...row}]);
  const {places} = build();
  expect(places[0]!.start).toEqual(pier.start);
  expect(places[1]!.canonical).toBe('/us/sample/pier');
  expect(places[1]!.short).toBe('/sample/pier');
  expect(() => build({aliases: ['/sample']})).toThrow(/Duplicate address/);
  expect(() => build({path: '/at'})).toThrow(/places.json/);
  expect(() => build({center: {lat: 10,lon: 10}})).toThrow(/Outside city/);
  expect(() => build({}, {highlights: ['unknown']})).toThrow(/guide stop/);
  expect(() => build({}, {room: 'sample'})).toThrow(/city.json/);

  const paths = {center:{x:1,z:2}, range:500, closed:false, paths:['pierWays'], offsets:[]};
  const layout = {schema:1, frame:map.grid.frame, ways:{}, groups:{}, trails:{shore:paths}};
  const select = (change = {}) => compileCity(region,'sample',{...map,layout:'layout.json',ways:{pierWays:[51,52]}},
    [home,pier],{...layout,...change});
  expect(select().layout?.trails?.shore?.paths).toEqual([[51,52]]);
  const ends = {from:0,to:3};
  expect(select({trails:{shore:{...paths,ends}}}).layout?.trails?.shore?.ends).toEqual(ends);
  expect(() => select({trails:{shore:{...paths,ends,closed:true}}})).toThrow(/endpoints/);
  expect(() => select({groups:{promenade:[51],coastTrack:[51]}})).toThrow(/Overlapping waterfront/);
  expect(() => select({frame:'another'})).toThrow(/frame/);
  expect(() => select({trails:{shore:{...paths,paths:['unknown']}}})).toThrow(/Unknown trail/);
  expect(() => select({bus:{dwell:10,headway:180,cruise:10}})).toThrow(/pack/);
  const bandstand = {center:{x:3,z:5}, spur:{x:6,z:4}};
  expect(select({bandstand}).layout?.bandstand).toEqual(bandstand);
  expect(() => select({bandstand:{...bandstand,spur:bandstand.center}})).toThrow(/bandstand/);
  const bounds = {west:0, north:0, east:120, south:120};
  const plot = {...bounds, step:10, inset:1, jitter:8};
  const foot = {x:1,z:2,count:6}, outline = [{x:30,z:30},{x:40,z:50},{x:60,z:40}];
  const hill = {west:0, north:0, pitch:40, paving:bounds, planting:plot, palms:bounds, clearings:[],
    park:foot, gate:{...foot,x:3}, summit:outline, terraces:[[0,0,0,0],[0,4,4,0],[0,4,4,0],[0,0,0,0]],
    well:{x:60,z:60,inner:2,outer:5,walk:3,landing:1,tree:{x:52,z:60},exit:{x:60,z:52}}};
  const dam = {start:{x:5,z:10}, end:{x:105,z:10}, rise:3, ramp:20, leadIn:3, leadOut:7,
    half:3, bank:18, wet:5, lip:2.75, spillway:70, benches:[30], clearance:21};
  const reservoir = {bounds, view:{west:0,east:100,z:10,full:50,end:200}, park:foot, lake:{...foot,x:4}, woods:outline, forest:plot, lawn:plot,
    course:dam.start, sightline:dam.end, quay:dam.end, dam};
  expect(select({hill,reservoir}).layout?.reservoir?.dam).toEqual(dam);
  expect(() => select({hill:{...hill,terraces:hill.terraces.with(0,[0,0,0])}})).toThrow(/hill grid/);
  expect(() => select({hill:{...hill,terraces:hill.terraces.with(1,[0,4,5,0])}})).toThrow(/well/);
  expect(() => select({reservoir:{...reservoir,dam:{...dam,ramp:50}}})).toThrow(/dam/);
  const hut = {x:6,z:8,count:4}, centerOfLake = dam.start;
  const fairway = {tee:dam.start, green:dam.end, width:20, bend:4};
  const crest = {place:'pier', along:26, offset:4, bearing:90, width:2};
  const lakeside = {
    fairways:[fairway], crestBoards:[crest], boards:[], lodge:hut, sheds:[],
    drawOff:{foot,center:centerOfLake}, shelter:{foot:{...hut,x:7},center:dam.end},
    lilies:{pond:bounds,count:12,channel:{start:dam.start,end:dam.end,radius:4}},
    launch:{focus:centerOfLake,jetty:{center:centerOfLake,axis:{x:1,z:0}},
      palms:{start:dam.start,step:{x:2,z:1},count:3},
      lanes:{start:dam.end,spacing:20,interval:10,rows:2,buoys:10},
      kayaks:[{center:centerOfLake,angle:1,tint:'#ff8800'}]},
  };
  const shore = (edit = {}) => select({reservoir,bandstand,lakeside:{...lakeside,...edit}}).layout?.lakeside;
  expect(shore()?.launch.kayaks[0]?.tint).toBe(0xff8800);
  expect(() => shore({fairways:[{...fairway,green:fairway.tee}]})).toThrow(/fairway/);
  expect(() => shore({crestBoards:[{...crest,along:101}]})).toThrow(/crest board/);
  expect(() => shore({sheds:[hut]})).toThrow(/Duplicate footprint/);
  expect(() => select({script:'file.js'})).toThrow(/layout.json/);
});
