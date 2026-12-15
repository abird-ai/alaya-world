import {expect, test} from 'bun:test';
import registry from '../atlas/sources.json';
import {compileCourt} from '../src/index.ts';

const region = {...registry.regions.find(r => r.id === 'earth/sg'), schema: 1,
  kind: 'region-source', stage: 'planned', coordinateSystem: 'WGS84'};
const screen = {id: 'rail', rect: [-1, 1, 2, 2.5], height: 1.25, color: '#b7a352'};
const court = {
  schema: 1, kind: 'court-layout', region: 'earth/sg', destination: 'sg-sample',
  frame: {id: 'sample', kind: 'local', axes: 'east-up-south', units: 'metres'},
  provenance: {origin: 'original', representation: 'fictional', license: 'MIT', credit: 'Example'},
  bounds: [-6, 6, -4, 4], level: 0, seam: 0, paving: ['#ffeedd', '#97ba48'],
  arrival: {x: -4, z: 0}, seat: {id: 'quiet', point: {x: 4, z: 0}},
  screens: [{...screen, repeat: {count: 2, step: {x: 0, z: 1}}}],
};

test('one feature repeats and splits exactly at the seam, independent of author key order', () => {
  const {inspection, bundle} = compileCourt(region, court);
  expect(inspection.parts).toEqual([2, 2]);
  const [prefix, root, text] = bundle.toString().split('\n');
  expect(prefix).toBe('alaya-court/1 application/json');
  expect(root).toBe(new Bun.CryptoHasher('sha256').update(text).digest('hex'));
  const {tiles} = JSON.parse(text);
  expect(tiles[0].walls[1].rect).toEqual([-1, 0, 3, 3.5]);
  expect(tiles[1].walls[1].rect).toEqual([0, 1, 3, 3.5]);
  expect(compileCourt(region, {...court, arrival: {z: 0, x: -4}}).bundle).toEqual(bundle);
  expect(compileCourt(region, {...court, level: 2}).summary.root).not.toBe(root);
});

test('refuse incompatible claims, unsafe geometry and expanded tile overflow', () => {
  for (const change of [
    {region: 'earth/gb'}, {destination: 'gb-example'}, {level: 1.01}, {seam: 6}, {arrivalEnabled: true},
    {provenance: {...court.provenance, representation: 'observed'}}, {screens: [screen, screen]},
    {arrival: {x: -6, z: 0}}, {screens: [{...screen, rect: [-1, 1, 0.375, 1]}]},
    {screens: [{...screen, repeat: {count: 3, step: {x: 0, z: 1}}}]},
    {screens: Array.from({length: 25}, (_, i) => ({...screen, id: 'rail-' + i}))},
  ]) expect(() => compileCourt(region, {...court, ...change})).toThrow();
});
