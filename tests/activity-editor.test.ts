import {expect, test} from 'bun:test';
import type {Activities} from '../packages/sdk/src/activities.ts';
import {activityPartLimit} from '../packages/sdk/src/join-activities.ts';
import {activityJSON, addSite, duplicateRoutine, openActivities, trimRoster} from '../workbench/activity-source.ts';

const inlet = (): Activities => ({schema: 1, frame: 'inlet-local', walk: 'inlet/walk-v1', nets: []});

test('authoring a second site keeps the first mount and rejects a conflicting export', async () => {
  const plan = inlet();
  const court = addSite(plan, 'court');
  court.angle = Math.PI / 2;
  const group = addSite(plan, 'group');
  const file = new File([activityJSON(plan)], 'activities.json');
  expect(await openActivities(file)).toEqual(plan);
  group.x = court.x + 18;
  expect(() => activityJSON(plan)).toThrow(/Overlapping/);
  group.x++;
  delete plan.nets[0].program;
  expect(JSON.parse(activityJSON(plan)).nets[0]).toMatchObject({angle: Math.PI / 2, height: 2.35, span: 9.5});
});

test('duplicating a routine finds room nearby, shares identities and isolates cue edits', () => {
  const plan = inlet();
  addSite(plan, 'group');
  addSite(plan, 'court'); // Occupies the first candidate position.
  const original = plan.routines![0];
  original.steps[1].who = original.cast[0];
  const copy = duplicateRoutine(plan, original);
  expect(copy.id).not.toBe(original.id);
  expect(copy.cast).toEqual(original.cast);
  expect(copy.steps).toEqual(original.steps);
  copy.steps[1].line = 'See you at the gate.';
  copy.hours[0]++;
  plan.routines!.push(copy);
  expect(JSON.parse(activityJSON(plan)).people).toHaveLength(2);
  expect(original.steps[1].line).toBeUndefined();
  expect(original.hours[0]).toBe(17);
  copy.steps[1].line = '<script>';
  expect(() => duplicateRoutine(plan, copy)).toThrow(/line/);
  expect(() => activityJSON(plan)).toThrow(/line/);
});

test('removing a group retains shared people and retires only unused preferences', () => {
  const plan = inlet();
  addSite(plan, 'group');
  addSite(plan, 'group');
  const [shared, retired] = plan.people!;
  shared.partner = retired.id;
  plan.routines![1].cast.push(shared.id);
  plan.routines!.shift();
  trimRoster(plan);
  expect(plan.people).toHaveLength(3);
  expect(plan.people![0].id).toBe(shared.id);
  expect(shared.partner).toBeUndefined();
  expect(activityJSON(plan)).not.toContain(retired.id);
});

test('copy from Build reads only the pinned component and checks both city identities', async () => {
  const plan = inlet();
  addSite(plan, 'group');
  plan.routines![0].description = 'Watching for herons.';
  plan.routines![0].steps[1].line = 'Look beyond the reeds.';
  const city = {grid: {frame: plan.frame}, walkFrame: plan.walk, art: {activities: 'art/visits.json'}};
  const source = {district: 'inlet', read(path: string) {
    if (path === 'districts/inlet/city.json') return JSON.stringify(city);
    if (path === 'districts/inlet/art/visits.json') return new File([activityJSON(plan)], 'visits.json');
  }};
  const copy = await openActivities(source);
  addSite(copy, 'court');
  expect(JSON.parse(activityJSON(copy)).routines).toEqual(plan.routines);
  city.walkFrame = 'inlet/walk-v2';
  await expect(openActivities(source)).rejects.toThrow(/frame or walk/);
  await expect(openActivities(new File([' '.repeat(65537)], 'oversize.json'))).rejects.toThrow(/64 KiB/);
});

test('a district copy joins checked parts and rejects bad lists before reading any part', async () => {
  const match = inlet(), friends = inlet();
  addSite(match, 'court');
  addSite(friends, 'group').x = 24;
  const activities = ['art/friends.json', 'court.json'];
  const city = {grid: {frame: match.frame}, walkFrame: match.walk, art: {activities}};
  const reads: string[] = [];
  const source = {district: 'inlet', read(path: string) {
    if (path === 'districts/inlet/city.json') return JSON.stringify(city);
    reads.push(path);
    if (path === 'districts/inlet/art/friends.json') return activityJSON(friends);
    if (path === 'districts/inlet/court.json') return activityJSON(match);
  }};
  expect(await openActivities(source)).toEqual({...friends, nets: match.nets});
  reads.length = 0;
  for (const list of [[], ['court.json', '../other.json'], ['art/pier/friends.json'],
    Array(activityPartLimit + 1).fill('court.json')]) {
    city.art.activities = list;
    await expect(openActivities(source)).rejects.toThrow(/district activity files/);
  }
  expect(reads).toEqual([]);
});
