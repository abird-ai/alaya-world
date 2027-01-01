import {expect, test} from 'bun:test';
import {activityCommand, composeActivities, inspectActivities, reviseActivities} from '../tools/activities.ts';
import {activitySourceTool} from '../src/preview/mcp.ts';

const frame = 'inlet-local-v1', walk = 'inlet/walk-v1';
const path = 'districts/inlet/art/activities.json';
const source = activityCommand(['compose',frame,walk,'10','20',String(Math.PI/2)]);
const inspect = (text: string) => inspectActivities(text,frame,walk);

test('both nets and the two routines rotate together; shared people count once, repeated cues count each time', () => {
  const {plan,anchors,budget} = inspect(source);
  const shapes = JSON.parse(activityCommand(['discover']));
  expect(plan.nets[0].program!.players).toHaveLength(shapes.nets.program.players);
  expect(shapes.routines.steps.do).toContain('stretch');
  expect(plan).toEqual(composeActivities(frame,walk,10,20,Math.PI/2));
  expect(budget).toMatchObject({nets:2, remainingNets:5, routines:2, cast:14, playing:8, waiting:4, people:2,
    seconds:70, expanded:14, byRoutine:[{id:'promenade',cast:2,steps:7,expanded:8,seconds:40},
      {id:'dawn',cast:1,steps:4,expanded:6,seconds:30}]});
  expect(plan.nets[1].z).toBeCloseTo(41);
  expect(plan.nets[1].height).not.toBe(plan.nets[0].height);
  expect(anchors.dune.approach).toEqual({x:8,z:13});
  expect(anchors.dune.exit).toEqual({x:13,z:13});
  expect(anchors.dune.waiting![0].z).toBeCloseTo(25.9);
  expect(anchors.dune.posts![0].z).toBeCloseTo(15.25);
  const spots = anchors.promenade.spots!;
  expect(spots.rail.center).toEqual({x:29,z:20});
  expect(spots.rail.slots[0].z).toBeCloseTo(19.475);
  expect(spots.flag.fitsCast).toBe(false);
  expect(anchors.dawn.spots!.gate.center).not.toEqual(spots.gate.center);
  expect(composeActivities(frame,walk).nets.map(n => n.program)).toEqual(plan.nets.map(n => n.program));
  expect(() => inspectActivities(source, frame, 'other')).toThrow(/walk/);
});

test('a partner proposal and a schedule change each bind to the exact previous source', () => {
  const original = '\uFEFF' + source.trimEnd().replaceAll('\n','\r\n');
  const base = inspect(original).sha256;
  const args = ['revise',frame,walk,base,'dune-lin','{"partner":"dune-jo"}'];
  const next = activityCommand(args,original);
  const patch = activityCommand([...args,'--patch',path],original);
  expect(patch).toStartWith(`diff --git a/${path} b/${path}\n`);
  expect(patch).toContain('"partner": "dune-jo"\r\n');
  expect(patch).not.toContain('promenade');
  expect(() => activityCommand([...args,'--patch','districts/../other.json'],original)).toThrow(/path/);
  expect(next.startsWith('\uFEFF') && next.endsWith('}')).toBe(true);
  expect(() => activityCommand(args,original.replace('  ', ' \t'))).toThrow(/Changed/);
  expect(() => activityCommand(['remove',frame,walk,base,'reef'],next)).toThrow(/Changed/);
  const fields = {description:'Autumn walks',days:[3],hours:[18,21],months:[9],steps:[{do:'meet',at:'gate',seconds:5},
    {do:'watch',at:'flag',seconds:4,repeat:3,line:'Watch the wind.'}, {do:'leave',at:'gate',seconds:5}]};
  const revised = reviseActivities(next,frame,walk,{base:inspect(next).sha256,id:'promenade',fields});
  expect(inspect(revised.source).plan.routines![0]).toMatchObject(fields);
  expect(inspect(revised.source).budget.byRoutine[0].seconds).toBe(22);
  expect(inspect(revised.source).plan.nets[0].program!.players[0].partner).toBe('dune-jo');
});

test('reader refuses conflicts; clearing a match preserves its site, removing the site does not', () => {
  const {sha256:base,anchors} = inspect(source);
  const revise = (id: string, fields: unknown) => reviseActivities(source,frame,walk,{base,id,fields});
  expect(() => revise('reef',{x:10,z:20})).toThrow(/Overlapping/);
  expect(() => revise('dune-kit',{partner:'reef-ada'})).toThrow(/partner/);
  expect(() => revise('dawn',{cast:['dune-kit']})).toThrow(/cast/);
  expect(() => revise('dawn',{description:'x'.repeat(161)})).toThrow(/description/);
  expect(inspect(revise('promenade',{description:null}).source).plan.routines![0].description).toBeUndefined();
  const rest = {do:'rest',seconds:30,repeat:6};
  expect(() => revise('dawn',{steps:[{do:'meet',at:'mat',seconds:4},rest,rest,{do:'leave',at:'gate',seconds:8}]}))
    .toThrow(/budget/);
  expect(() => revise('dune',{script:'unsupported'})).toThrow(/field/);
  const empty = revise('dune',{program:null});
  expect(inspect(empty.source).anchors).toEqual(anchors);
  expect(inspect(empty.source).budget).toMatchObject({cast:8,playing:4});
  const removed = reviseActivities(empty.source,frame,walk,{base:empty.sha256,remove:'dune'});
  expect(removed.review).toBe('physical');
  expect(Object.keys(inspect(removed.source).anchors)).toEqual(['reef','promenade','dawn']);
  const solo = activityCommand(['remove',frame,walk,removed.sha256,'promenade'],removed.source);
  const {plan,sha256} = inspect(solo);
  expect(plan.people).toEqual([{id:'uma',name:'Uma',look:2,pace:1.25}]);
  const one = activityCommand(['remove',frame,walk,sha256,'dawn'],solo);
  expect(inspect(one).plan.people).toBeUndefined();
  expect(() => reviseActivities(one,frame,walk,{base:inspect(one).sha256,remove:'reef'})).toThrow(/art.activities/);
});

test('the opt-in MCP descriptor accepts only supplied data and uses the same edit checks without a transport', () => {
  const [name,{inputSchema},call] = activitySourceTool(activityCommand);
  expect(name).toBe('world_activity_source');
  const request = {action:'revise',frame,walk,source,base:inspect(source).sha256,id:'uma',fields:'{"pace":1.5}'};
  expect(inputSchema.safeParse({request:{...request,path}}).success).toBe(false);
  const result = call(inputSchema.parse({request}));
  expect(result.structuredContent.source).toBe(activityCommand(['revise',frame,walk,request.base,'uma',request.fields],source));
  expect(call(inputSchema.parse({request:{...request,source:source+' '}})).isError).toBe(true);
});
