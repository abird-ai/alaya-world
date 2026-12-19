import {expect, test} from 'bun:test';
import registry from '../atlas/sources.json';
import {compileCity} from '../src/index.ts';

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
  expect(() => select({frame:'another'})).toThrow(/frame/);
  expect(() => select({trails:{shore:{...paths,paths:['unknown']}}})).toThrow(/Unknown trail/);
  expect(() => select({bus:{dwell:10,headway:180,cruise:10}})).toThrow(/pack/);
  const bandstand = {center:{x:3,z:5}, spur:{x:6,z:4}};
  expect(select({bandstand}).layout?.bandstand).toEqual(bandstand);
  expect(() => select({bandstand:{...bandstand,spur:bandstand.center}})).toThrow(/bandstand/);
  expect(() => select({script:'file.js'})).toThrow(/layout.json/);
});
