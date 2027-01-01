import {expect, test} from 'bun:test';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {digest} from '../src/court/compile.ts';
import {streetCover} from '../src/sectors/street-cover.ts';
import {composeActivities} from '../tools/activities.ts';

test('a fictional field preserves the plan and lands on its rotated sideline, never under an Earth key', () => {
  mkdirSync('.cache', {recursive:true});
  const cwd = mkdtempSync(resolve('.cache/field-test-'));
  const tool = resolve(import.meta.dir,'../tools/activity-field.ts');
  const run = (plan: ReturnType<typeof composeActivities>) => spawnSync(process.execPath,
    ['--no-env-file','--no-install',tool,plan.frame,plan.walk], {cwd,input:JSON.stringify(plan),encoding:'utf8'});
  try {
    const plan = composeActivities('inlet-local-v1','inlet/walk-v1',10,20,Math.PI/2);
    const result = run(plan);
    expect(result.status, result.stderr).toBe(0);
    const root = result.stdout.trim();
    expect(dirname(root)).toBe(join(cwd,'.cache'));
    const asset = (file: string) => readFileSync(join(root,'assets/inlet',file));
    const body = asset('city.json'), city = JSON.parse(body.toString());
    expect(JSON.parse(readFileSync(join(root,'selection.json'),'utf8')).cities)
      .toEqual([{key:'inlet',sha256:digest(body),contacts:1,live:false}]);
    expect(city.art.activities).toEqual(plan);
    expect(city).toMatchObject({region:'local',scene:'streets',walkFrame:plan.walk,grid:{frame:plan.frame}});
    const {view} = city.places.find((p: {id:string}) => p.id === city.arrival).start;
    expect(view.lon * city.grid.east).toBeCloseTo(8);
    expect(-view.lat * city.grid.south).toBeCloseTo(13);
    expect(streetCover(city.grid, asset('roads.bin'), asset('context.bin'), (_,box) => {
      expect(box).toEqual({west:-80,north:-80,east:80,south:80});
    })).toEqual({roads:0,features:1,trees:0});
    expect(run({...plan,frame:'chicago-local-v1',walk:'chicago/walk-v2'}).status).toBe(1);
  } finally { rmSync(cwd, {recursive:true}); }
});
