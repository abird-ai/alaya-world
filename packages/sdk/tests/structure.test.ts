import {expect,test} from 'bun:test';
import {compileFrontage,compileStructure,elevation,indexStructure} from '../src/index.ts';

test('indexed storeys share plan vertices across contours, rods and floors without rounding', () => {
  const center = {x:1/3,z:-Math.PI}, b = {x:2,z:1}, c = {x:0,z:4};
  const model = compileStructure({id:'spire',center,parts:[
    {kind:'edge',base:[center,b,c],y:1,depth:.3,color:1},
    {kind:'rod',a:{...b,y:.125},b:{...b,y:8},radius:.1,color:1},
    {kind:'stack',base:1,pitch:2,sequence:[0,0]},
  ],floors:[[{kind:'fan',center,y:0,radius:1,sides:8,color:1}]]});
  expect(indexStructure(model)).toMatchObject({schema:3,xz:[1/3,-Math.PI,2,1,0,4],
    parts:[['edge',[0,1,2],1,.3,1],['rod',[1,.125],[1,8],.1,1],{sequence:[0,0]}],
    floors:[[['fan',0,0,1,8,1]]]});
  expect(model.parts[0]).toMatchObject({base:[center,b,c]});
});

test('a terrace shares floor variants but accounts for each occupied level', () => {
  const center = {x:0,z:0};
  const floors = [[{kind:'fan' as const,center,y:.6,radius:.7,sides:64,color:'leaf'}]];
  const build = (sequence:number[],pitch=3) => compileStructure({id:'terrace',center,floors,
    parts:[{kind:'stack',base:5,pitch,sequence}]});
  expect(build([0,0,0]).floors).toEqual(floors);
  expect(() => build([0,1])).toThrow(/variant/);
  expect(() => build([0,0],500)).toThrow(/height/);
  expect(() => build(Array(65).fill(0))).toThrow(/budget/);
});

test('a standalone lantern needs equal contours and bounded surface work', () => {
  const center = {x:0,z:0}, base = {center,radius:3,sides:8};
  const shade = {kind:'loft',base,top:{...base,radius:1},lo:3,hi:6,color:0xfac352};
  const build = (...parts:unknown[]) => compileStructure({id:'lantern',center,parts});
  expect(build(shade).schema).toBe(1);
  expect(() => build({...shade,top:{...base,sides:7}})).toThrow(/contours/);
  expect(() => build({...shade,base:{scale:1}})).toThrow(/outline/);
  expect(() => build({...shade,ribs:{every:0,radius:.1,range:80,color:0}})).toThrow();
  const a = {...center,y:1};
  expect(() => build({kind:'rod',a,b:a,radius:.1,color:0})).toThrow(/Degenerate/);
  expect(() => build(...Array(65).fill({...shade,base:{...base,sides:64},top:undefined,lid:0}))).toThrow(/budget/);
});

test('raked bays have a directed head, bounded tiling and a nonempty roof slope', () => {
  const a = {x:0,z:0},b = {x:4,z:0},c = {...a,y:5},d = {...b,y:7};
  const rake = {kind:'rake',a,b,c,d,lo:2,finish:'crystal',bays:2,pitch:3,color:1,tint:2};
  const hip = {kind:'hip',a:c,b:d,peak:{x:2,z:2,y:8},color:3,tint:2};
  const build = (wall = rake,roof = hip) => compileStructure({id:'gate',center:a,parts:[wall,roof]});
  expect(indexStructure(build()).parts[1]).toMatchObject({a:[0,5],b:[1,7],peak:[2,8]});
  expect(() => build({...rake,c:d,d:c})).toThrow(/Degenerate/);
  expect(() => build({...rake,lo:5})).toThrow(/Degenerate/);
  expect(() => build({...rake,pitch:.01})).toThrow(/Degenerate/);
  expect(() => build(rake,{...hip,peak:d})).toThrow(/Degenerate/);
});

test('radial shells keep their inner edge off the axis and count both skins and seams', () => {
  const center={x:0,z:0},span={reach:9,rise:14};
  const sections=[0,.6,1].map(run=>({width:.2,run,ramp:run,lift:0,cut:3*run,depth:1,scallop:2,camber:-1}));
  const part={kind:'flutes',center,angle:0,radius:4,y:6,half:4,spans:Array(8).fill(span),sections,
    color:1,tint:2,light:3,edge:4,trim:5};
  const build=(parts:unknown[])=>compileStructure({id:'flutes',center,parts});
  expect(indexStructure(build([part])).parts[0]).toMatchObject({center:0,sections});
  expect(()=>build([{...part,radius:2}])).toThrow(/radial section/);
  expect(()=>build([{...part,spans:Array(16).fill(span)}])).toThrow(/radial section/);
  // 8 spans × (2 intervals × (16 skin + 2 side panels) + 8 end panels).
  expect(()=>build(Array(24).fill(part))).toThrow(/budget/);
});

test('a radial truss closes its pattern and pays for every brace', () => {
  const center = {x:0,z:0},axis = {x:1,z:0};
  const rod = {a:[6,1],b:[6,-1],advance:true,every:2,radius:.1,color:'metal'};
  const truss = {kind:'truss',center,axis,count:128,y:8,rods:Array(16).fill(rod)};
  const build = (parts:unknown[]) => compileStructure({id:'ring',center,parts});
  expect(indexStructure(build([truss])).parts[0]).toMatchObject({center:0,axis});
  expect(() => build([{...truss,count:127}])).toThrow(/truss/);
  expect(() => build(Array(5).fill(truss))).toThrow(/budget/);
});

test('wall profiles match every edge, clear their sill and cap expanded repeats', () => {
  const outline = [{x:0,z:0},{x:20,z:0},{x:0,z:16}];
  const screen = {kind:'screen' as const,lo:1,hi:30,tops:[34,35,36],color:0,frame:1,back:2,trim:.5,pitch:2,post:.1,every:2,fin:.3,lip:.2};
  const build = (courses:unknown[],bays=[3,4,2]) => elevation.parse({outline,bays,courses});
  expect(build([screen])).toEqual({kind:'walls',bays:[3,4,2],courses:[screen]});
  expect(() => build([screen],[3,4,2,1])).toThrow(/divisions/);
  expect(() => build([{...screen,tops:[34,30.4,36]}])).toThrow(/course/);
  expect(() => build(Array(4).fill(screen),[128,128,128])).toThrow(/budget/);
});

test('compact rows charge the whole planting, not just one fan', () => {
  const a = {x:0,z:0},b = {x:30,z:0};
  const hedge = {kind:'hedge' as const,a,b,y:1,count:64,radius:1,swing:.1,sides:64,color:'leaf',tint:0,every:3};
  const row = (change = {}) => compileStructure({id:'bed',center:a,parts:[{...hedge,...change}]});
  expect(row().parts).toEqual([hedge]);
  expect(() => row({count:65})).toThrow(/budget/);
  expect(() => row({swing:1})).toThrow(/Degenerate/);
});

test('a crown divides unequal surveyed edges and clears its base', () => {
  const outline = [{x:0,z:0},{x:20,z:0},{x:20,z:8},{x:0,z:8}];
  const skin = {kind:'crown',base:20,height:120,cap:12,pitch:4,bay:2,reverse:true,fin:.4,lip:.2,
    every:2,belt:5,depth:.6,tint:1,light:2,band:3};
  const tower = (change = {}) => compileFrontage({outline,skin:{...skin,...change}});
  expect(tower().skin).toMatchObject({storeys:25,roof:108,bays:[10,4,10,4]});
  expect(() => tower({cap:100})).toThrow(/crown/);
});
