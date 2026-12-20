import {expect,test} from 'bun:test';
import {compileCanopy} from '../src/index.ts';

test('a shelter leaves its open edges clear and seats a partial screen under the soffit', () => {
  const outline = [{x:0,z:0},{x:6,z:0},{x:6,z:3},{x:0,z:3}];
  const columns = {at:[0,2],sides:8,radius:.2,capital:.4,base:0,plinth:{top:.3,color:0},neck:3,color:'stone'};
  const rail = {first:0,last:2,pitch:2,height:1,depth:.1,lift:.95,radius:.05,color:0,post:0};
  const screen = {path:outline.slice(0,2),half:.1,pitch:1.5,glass:1,sills:[{top:1,depth:1,color:0}]};
  const roof = {outline,columns,rail,screen,surface:1,lining:0,soffit:3.5,fascia:[{top:4,color:1}]};
  const result = compileCanopy(roof);
  expect(result.rail?.posts).toEqual([3,2]);
  expect(result.screen?.panes).toEqual([{lo:1,hi:3.5}]);
  expect(result.screen?.panels[0]).toMatchObject({bays:4,contact:[
    {x:0,z:.1},{x:6,z:.1},{x:6,z:-.1},{x:0,z:-.1}]});
  expect(() => compileCanopy({...roof,columns:{...columns,at:[0,4]}})).toThrow(/bearings/);
  expect(() => compileCanopy({...roof,rail:{...rail,last:4}})).toThrow(/rail/);
});
