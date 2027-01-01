import {expect, test} from 'bun:test';
import {regionalSource} from '../src/regional.ts';

const west = {schema:1, frame:'local', walk:'inlet/walk-v1', nets:[
  {id:'west', name:'West', x:-12, z:0, angle:0, height:2.4, span:9.5},
]};
const east = {...west, nets:[{...west.nets[0], id:'east', name:'East', x:12}]};
const areas = {beach:['art.activities']};
function resolve(activities: unknown, reads: string[] = []) {
  const files: Record<string,unknown> = {
    'region.json':{}, 'districts/inlet/places.json':[],
    'districts/inlet/city.json':{areas, art:{activities}},
    'districts/inlet/west.json':west, 'districts/inlet/art/east.json':east,
    'districts/inlet/include.json':['west.json'],
  };
  return regionalSource(path => {
    reads.push(path);
    return new TextEncoder().encode(JSON.stringify(files[path]));
  }).city('inlet').source;
}

test('district activity files lower in order to one area-owned plan', () => {
  const joined = {...west, nets:[...east.nets,...west.nets]};
  expect(resolve(['art/east.json','west.json'])).toEqual({areas, art:{activities:joined}});
  expect(resolve('west.json')).toEqual(resolve(west));
  expect(() => resolve(['west.json','west.json'])).toThrow(/Duplicate/);
});

test('only bounded, direct district JSON paths can select activity parts', () => {
  for (const list of [[], Array(16).fill('west.json'), [west], [['west.json']], ['../west.json'],
    ['/west.json'], ['art/sub/east.json'], ['https://example.org/west.json']]) {
    const reads: string[] = [];
    expect(() => resolve(list, reads)).toThrow(/activit/);
    expect(reads).toEqual(['districts/inlet/city.json']);
  }
  for (const source of ['include.json',['include.json']]) {
    const reads: string[] = [];
    expect(() => resolve(source, reads)).toThrow(/activity plan/);
    expect(reads).not.toContain('districts/inlet/west.json');
  }
});
