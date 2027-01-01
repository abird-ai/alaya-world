import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect, test} from 'bun:test';
import registry from '../atlas/sources.json';
import {paintOffsets} from '../workbench/paint.ts';
import {sourcePatch} from '../workbench/patch.ts';
import {cityCatalog, cityCells, cityPackage, compileCity, earthFrame, earthPosition, readActivities, workspace,
  type Activities, type Regular} from '../src/index.ts';
import {regionalSource} from '../src/regional.ts';
import {areaParts,joinAreas,areaLimit} from '../packages/sdk/src/index.ts';
import {beach} from '../src/city/coast/layout.ts';
import {estuaryDrawings} from '../src/city/drawings.ts';
import {circuit} from '../src/city/marina/layout.ts';
import {gallery, gardenBridge} from '../src/city/marina/gallery.ts';
import {plaza,terrain} from '../src/city/peninsula/layout.ts';
import {marketHall} from '../src/city/peninsula/market-hall.ts';
import {building,mappedDrawing} from '../src/city/perimeter.ts';
import {selectedRiders} from '../src/city/streets/circuit.ts';
import {readPrecinct} from '../src/city/streets/precinct.ts';
import {readBoulevard} from '../src/city/streets/boulevard.ts';
import {readHarbour} from '../src/city/streets/harbour.ts';
import {readOldTown} from '../src/city/streets/old-town.ts';
import {readCivic} from '../src/city/streets/civic.ts';
import {readTownscape,readTram} from '../src/city/streets/townscape.ts';
import {readRiver} from '../src/city/streets/river.ts';
import {readRailway,type PlatformFixture} from '../src/city/streets/railway.ts';
import {details,detailBindings} from '../src/city/details.ts';
import {readOverpass} from '../src/city/streets/overpass.ts';
import {shopfront} from '../src/city/streets/shopfront.ts';
import {readNetwork} from '../src/city/streets/service.ts';

test('a paint shortcut identifies one literal, not every matching colour', () => {
  const city = {note: '柚 "tile": "#abc123"', art: {palettes: {
    plaza: {tile: '#abc123', petals: ['#abc123', '#abc123'], stone: 5},
    park: {tile: '#abc123'},
  }}};
  const text = JSON.stringify(city, null, 2).replaceAll('\n', '\r\n');
  const slots = paintOffsets(text).get('plaza')!;
  expect([...slots.keys()]).toEqual(['tile', 'petals[0]', 'petals[1]']);
  const at = slots.get('petals[1]')!;
  city.art.palettes.plaza.petals[1] = '#001122';
  expect(text.slice(0, at) + '#001122' + text.slice(at + 7)).toBe(JSON.stringify(city, null, 2).replaceAll('\n', '\r\n'));
});

test('a source patch preserves the original path, line endings and final newline change', () => {
  const path = 'districts/sample/art/details.json', before = '{\r\n  "柚": 1\r\n}';
  expect(sourcePatch(path, before, before)).toBe('');
  expect(sourcePatch(path, before, '{\r\n  "柚": 2\r\n}\r\n')).toBe(
    `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1,3 +1,3 @@\n` +
    ' {\r\n-  "柚": 1\r\n+  "柚": 2\r\n-}\n\\ No newline at end of file\n+}\r\n');
  for (const invalid of ['../library/art.json', 'region.json'])
    expect(() => sourcePatch(invalid, before, '{}')).toThrow(/path/);
});

test('distant repaints leave unrelated lines out of a source patch', () => {
  const before = JSON.stringify(['#123456', 1, 2, 3, 'unrelated', 4, 5, 6, '#123456'], null, 2);
  const patch = sourcePatch('library/sample/art.json', before, before.replaceAll('#123456', '#654321'));
  expect(patch.match(/^@@ /gm)).toHaveLength(2);
  expect(patch).not.toContain('unrelated');
});

test('a street run stays on one unambiguous fitted section',()=>{
  const paths=[[1,2],[2,3],[3,4]];
  const select=(runs:number[][],sections=[[0,1],[2]])=>readNetwork(new TextEncoder().encode(JSON.stringify({
    format:'SGB1',paths,services:sections.map(ids=>[5,'R',ids]),
  })),runs);
  const result=select([[5,2,3]]);
  expect(result.paths).toEqual([[2,3]]);
  expect(result.services).toEqual([[5,'R',[0]]]);
  expect(()=>select([[5,2,3,4]])).toThrow(/Missing service/);
  expect(()=>select([[5,2,3]],[[0,1],[1,2]])).toThrow(/Ambiguous service/);
});

test('a pavilion roof shrinks on the way up and stays inside its footprint', () => {
  const roof=estuaryDrawings.shape.bandstandRoof;
  expect(roof.safeParse({tiers:[[6.82,3.84],[2.89,5.19],[.13,9.14]]}).success).toBe(true);
  expect(roof.safeParse({tiers:[[6.82,3.84],[6.9,5.19]]}).success).toBe(false);
  expect(roof.safeParse({tiers:[[7,3.84],[2.89,5.19]]}).success).toBe(false);
});

test('market stalls may share a unit but the hall requires the surveyed walk', () => {
  const bank = {side:-1,from:8,to:16,shops:[['1','Bakery','bread'],['1','Cafe','coffee']]};
  const hall = {schema:1,way:558731934,center:{x:4102.845,z:-2834.72},angle:.9369713418889021,level:3.5,name:'Market',
    aisles:[-70.7,0,70.7],banks:[bank],signs:{water:'Bay',street:'Street',market:'Market',port:'Port',city:'City'}};
  const bay = {folds:2,bands:[[0,2,0,0,1,1,0,0x315273]]};
  const slots = ['bay',null,'bay','bay',null,'bay',null,'bay'];
  const flags = {motifs:{bay},slots};
  for (const input of [hall,{...hall,flags}])
    expect(JSON.stringify(marketHall.parse(input))).toBe(JSON.stringify(input));
  const validFlags = (flags:unknown) => marketHall.safeParse({...hall,flags}).success;
  expect(validFlags({...flags,extra:true})).toBe(false);
  expect(validFlags({slots})).toBe(false);
  expect(validFlags({...flags,slots:slots.slice(1)})).toBe(false);
  expect(validFlags({...flags,slots:slots.with(1,'missing')})).toBe(false);
  expect(validFlags({motifs:{bay:{...bay,bands:[]}},slots})).toBe(false);
  expect(validFlags({motifs:{bay,unused:{...bay,folds:3}},slots})).toBe(false);
  expect(marketHall.safeParse({...hall,banks:[bank,bank]}).success).toBe(false);
  expect(marketHall.safeParse({...hall,banks:[{...bank,from:62,to:76}]}).success).toBe(false);
  expect(marketHall.safeParse({...hall,banks:[{...bank,to:15}]}).success).toBe(false);
  const {region,map,home,pier} = sample();
  const files: Record<string,unknown> = {
    'region.json':region, 'districts/sample/places.json':[home,pier],
    'districts/sample/city.json':{...map,layout:'layout.json'},
    'districts/sample/layout.json':{marketHall:'market/hall.json'},
    'districts/sample/market/hall.json':{...hall,flags:'study/flags.json'},
    'districts/sample/study/flags.json':flags,
  };
  const source = regionalSource(path => new TextEncoder().encode(JSON.stringify(files[path])));
  expect(source.city(map.id).layout).toEqual({marketHall:{...hall,flags}});
  const build = (walkFrame:string,marketHall?:unknown) => compileCity(region,map.id,
    {...map,key:'sf',walkFrame,layout:'layout.json'},[home,pier],{schema:1,frame:map.grid.frame,ways:{},groups:{},marketHall});
  const v3 = 'sf/tangent-122.44w-37.77n-walk-v3';
  expect(() => build('sf/tangent-122.44w-37.77n-walk-v2',hall)).toThrow(/selected together/);
  expect(() => build(v3)).toThrow(/selected together/);
  expect(() => build(v3,hall)).toThrow(/surveyed San Francisco clock/);
});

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

test('plaza taper and replacements come from ordered lane pairs and surveyed walls',()=>{
  const pair=(way:number,x:number)=>{
    const road={kind:'motorway_link',flags:1,grade:0,half:1.75};
    return [{...road,way,line:[[1,-40],[x,0]]},{...road,way:way+1,line:[[x,0],[1,36]]}];
  };
  const site={schema:1,center:{x:0,z:0},range:[60,420],
    booths:{pitch:4,roof:8,canopy:'cover',island:'divider',signal:'light'},
    apron:{before:10,after:8,hold:5,half:6,end:3},lanes:[pair(1,-2),pair(3,2)],
    walls:[{outline:[[0,1],[1,1],[0,0]],sourceHeight:2}]};
  const {plan}=plaza.parse(site);
  expect(plan.apron).toEqual({...site.apron,entry:40,exit:36,shift:1});
  expect(plan.replace).toEqual([{x:0,z:1,count:3}]);
  expect(plan.booths.pairs).toBe(1);
  const guides={lanes:1,fan:4,solid:5};
  const marked={...site,apron:{...site.apron,guides}};
  expect(plaza.parse(marked).plan.apron.guides).toEqual(guides);
  expect(plaza.safeParse({...marked,apron:{...marked.apron,half:5}}).success).toBe(false);
  expect(plaza.safeParse({...site,lanes:site.lanes.toReversed()}).success).toBe(false);
  expect(plaza.safeParse({...site,walls:[{outline:[[80,1],[81,1],[80,0]],sourceHeight:2}]}).success).toBe(false);
});

test('sand and rock spans may share a tip but cannot overlap or run backwards', () => {
  const from = {x:50,z:0,index:2}, to = {x:0,z:10,index:12};
  const valid = (reaches: number[][]) => beach.safeParse({from,to,reaches}).success;
  expect(valid([[2,4,6],[6,8],[10,12]])).toBe(true);
  expect(valid([[2,4,6],[5,8]])).toBe(false);
  expect(valid([[2,4,3]])).toBe(false);
});

test('hull stations advance from stern to bow and close only at the ends', () => {
  const hull=estuaryDrawings.shape.launch.unwrap().shape.hull;
  const stations:[number,number,number][]=[[-4,0,.7],[0,.6,.4],[4,0,.7]];
  expect(hull.parse(stations)).toEqual(stations);
  expect(hull.safeParse(stations.toReversed()).success).toBe(false);
  expect(hull.safeParse([stations[0],[0,0,.4],stations[2]]).success).toBe(false);
});

test('a boat circuit closes implicitly with a bounded last leg', () => {
  const path = [{x:0,z:0},{x:0,z:80},{x:400,z:80},{x:400,z:0}];
  expect(circuit.safeParse(path).success).toBe(true);
  expect(circuit.safeParse([...path,path[0]]).success).toBe(false);
  expect(circuit.safeParse([...path,{x:650,z:0}]).success).toBe(false);
});

test('the indoor bridge gap joins a level roof to a descending walk and level landing', () => {
  const path = [16.5,16.5,16.5,16.5,12,9,6,3,0,0].map((y,x) => ({x,y,z:0}));
  const bridge = {hall:[[2,-1],[3,-1],[4,0],[3,1],[2,1],[1,0]], groundFrom:6, path, legs:[1,1,null,2,3,4,4,5,6],
    approach:[{x:10,z:0},{x:11,z:1}], labels:[1,2,3]};
  expect(gardenBridge.parse(bridge).path).toEqual(path);
  expect(gardenBridge.safeParse({...bridge,groundFrom:8}).success).toBe(false);
  expect(gardenBridge.safeParse({...bridge,legs:bridge.legs.toReversed()}).success).toBe(false);
  expect(gardenBridge.safeParse({...bridge,path:path.with(8,{x:8,y:1,z:0})}).success).toBe(false);
});

test('a gallery must connect both escalator ends and fit the lift on a flat landing', () => {
  const plan = {
    levels:[-11,-5.5,0,16.5].map(height => ({height,name:String(height)})),
    spine:[[-90,0],[-80,2],[-40,5],[-25,8],[25,8],[40,5],[80,2],[90,0]],
    portals:[[-80,-70],[-35,35],[40,60]], branches:[[-60,-50],[-9,9],[50,65]],
    crossings:[[-90,-80],[35,50],[64,90]], escalators:[50], halls:[[-50,30],[0,18],[60,40]],
    lift:{station:-5.8,landing:14,shaft:18.7,left:-7.7,right:-3.9,front:16.9,back:20.6},
  };
  expect(gallery.safeParse(plan).success).toBe(true);
  expect(gallery.safeParse({...plan,escalators:[49]}).success).toBe(false);
  expect(gallery.safeParse({...plan,lift:{...plan.lift,right:-4.5}}).success).toBe(false);
});

test('street life keeps ten stable traffic slots within four batches, including the origin override',()=>{
  const {region,map,home,pier}=sample();
  const compile=(streetLife:unknown)=>compileCity(region,map.id,{...map,art:{streetLife}},[home,pier]);
  const life:import('../src/city/streets/life.ts').StreetLife={schema:1,traffic:['wagon',['meter',0xffff11],'scooter',...Array(7).fill('saloon')],camera:'eye'};
  expect(compile(life).art.streetLife).toEqual(life);
  expect(()=>compile({...life,north:{z:12,from:6,model:'auto'}})).toThrow();
  expect(()=>compile({...life,traffic:life.traffic.slice(1)})).toThrow();
  expect(()=>compile({...life,traffic:Array(10).fill(['wagon',-1])})).toThrow();
});

test('static rail chainage rejects reversed mitres, invalid ramps and mismatched walk frames',()=>{
  const line={line:'Yellow',path:[[0,0],[0,100],[80,160]],over:[0,80,9,32,.045,30]};
  const survey={schema:1,kind:'viaduct',frame:'grid',walk:'walk',credit:'© OpenStreetMap contributors · ODbL 1.0'};
  const read=(row:object)=>readRailway({...survey,data:[row]},'grid','walk');
  expect(read(line).kind).toBe('viaduct');
  expect(()=>read({...line,path:[[0,0],[0,100],[0,1]]})).toThrow(/railway/);
  expect(()=>read({...line,over:[0,80,9,32,.5,30]})).toThrow(/railway/);
  expect(()=>readRailway({...survey,data:[line]},'grid','other')).toThrow(/railway/);
  expect(()=>read({...line,path:Array.from({length:100},(_,i)=>[i%2?1200:0,i*400-20000])})).toThrow(/railway/);
});

test('a second binding makes the model shared without invalidating the city',()=>{
  const model={schema:1,bounds:[-1,0,-1,1,1,1],budget:12,
    parts:[{kind:'box',a:[-1,0,-1],b:[1,1,1],color:'#73523e'}]};
  const shared=new Set<string>();
  const kit=detailBindings({details:details.parse({canopy:{model,place:'plaza'}})},new Map([['plaza',{}]]),undefined,shared);
  kit.mount('canopy',48,{});
  expect(shared.size).toBe(0);
  kit.mount('canopy',64,{});
  kit.check();
  expect([...shared]).toEqual(['canopy']);
});

test('relative platform drawings and absolute displays spend one budget',()=>{
  const model={schema:4,bounds:[-.5,0,-.25,.5,1,.25],budget:64,
    parts:[{kind:'box',a:[-.5,0,-.25],b:[.5,1,.25],color:'#73523e'}]};
  const bench:PlatformFixture={model:'seat',contact:[1,.5,1],mounts:[[0,0,1,0,1]]};
  const pose={x:2,z:1,y:0,angle:0,range:70},places=new Map([['station',{}]]);
  const bind=(count:number)=>detailBindings({details:details.parse({
    seat:{model,place:'station'},post:{model,place:'station',instances:Array(count).fill(pose)},
  })},places,[bench]).check();
  bind(63);
  expect(()=>bind(64)).toThrow(/Display budget/);
  for(const width of [.6,1.4]){
    bench.contact[0]=width;
    expect(()=>bind(1)).toThrow(/platform drawing/);
  }
});

test('a church roof must fit its parcel and the helm must narrow towards the vane',()=>{
  const church={kind:'hip',parcel:{height:14,ring:[[0,-15],[0,14],[43,14],[43,-15]]},
    at:[0,0,0],focus:[30,0],datum:[24,-10],tower:[38,0],radius:4,
    helm:[[38.82,5.65],[42,4.1],[59,.1]],roof:[17,0,0,36,23,14.8,9,8],tile:0x704823,
    sides:[16.5,21,26,31],west:[-7,0,7],east:[-7,7]};
  const read=(change:object)=>readPrecinct({schema:1,frame:'v',walk:'hill',credit:'OSM · ODbL',
    terraces:[],squares:[{churches:[{...church,...change}],houses:[],courts:[],fountain:null,benches:[],tables:[]}]},'v','hill');
  expect(read({}).squares[0].churches[0].radius).toBe(4);
  expect(()=>read({at:[0,0,1.5]})).toThrow(/site fit/);
  expect(()=>read({helm:[[38.82,5.65],[42,4],[43,5],[59,.1]]})).toThrow(/hip/);
  expect(()=>read({roof:[17,0,0,12,23,14.8,9,8]})).toThrow(/hip/);
});

test('boulevard fronts follow the lot and cannot reuse the same wall or skip a corner',()=>{
  const parcel={height:18,ring:[[0,0],[6,0],[12,0],[12,10],[0,10]]};
  const face={kind:'gable',edge:[0,2],out:.1,bays:3,windows:4,dormers:2,shops:[['Café','cafe']]};
  const read=(fronts:typeof face[])=>readBoulevard({schema:1,frame:'town',walk:'centre',credit:'OSM · ODbL',
    hall:null,monument:null,rows:[{focus:[0,0,90],houses:[{parcel,height:18,colour:0xffddbb,fronts,feature:null}]}]},
    'town','centre');
  expect(read([face]).rows[0].houses[0].fronts[0].edge).toEqual([0,2]);
  expect(()=>read([face,face])).toThrow(/front alignment/);
  expect(()=>read([{...face,edge:[0,3]}])).toThrow(/front alignment/);
  expect(()=>read([{...face,bays:9}])).toThrow(/span/);
  expect(()=>read([{...face,shops:[['Market','unknown']]}])).toThrow(/shops/);
});

test('a vessel is a bounded visual drawing, not a floating walk or a second gate',()=>{
  const gate={label:'West',bank:[0,-8,0,8],run:[[0,0,4],[38,0,3]]};
  const boat={pier:0,berth:[18,8,0],sections:[[-14,1,2],[-9,2,2],[8,2,2],[14,0,2.5]],paint:[1,2,3,4],
    detail:['cabins'],horizon:['outline'],rig:[]};
  const sheet={bays:{wheel:{parts:[['box',0,0,5,3,0,2,1]],solids:[]}},mounts:[['wheel',0,2,0],['wheel',0,-2,0,'mirror']]};
  const read=(changes={})=>readHarbour({schema:1,frame:'lake',walk:'shore',credit:'OSM · ODbL',
    bounds:[-250,-250,250,250],shore:[-120,-120,120,120],piers:[gate],buildings:[],baths:null,
    fleet:{sailing:[],groups:[],swans:[],buoys:[]},quays:{clock:null,cart:null,seats:[],terrace:[],rails:[],lamps:[],fountains:[],planting:[]},
    drawings:{cabins:sheet,outline:sheet},ship:boat,...changes},'lake','shore');
  expect(read().ship?.pier).toBe(0);
  expect(()=>read({piers:[{...gate,bank:[4,-8,4,8]}]})).toThrow(/shore fit/);
  expect(()=>read({ship:{...boat,berth:[18,2,0]}})).toThrow(/berth/);
  expect(()=>read({ship:{...boat,sections:boat.sections.toReversed()}})).toThrow(/hull/);
  expect(()=>read({ship:{...boat,rig:['cabins']}})).toThrow(/budget/);
  const solid={...sheet,bays:{wheel:{...sheet.bays.wheel,solids:[[0,0,5,3,2]]}}};
  expect(()=>read({drawings:{cabins:solid,outline:sheet}})).toThrow(/contact/);
});

test('a covered arcade follows its footway and leaves a closed, surveyed rear',()=>{
  const hall={parcel:{ring:[[-8,0],[8,0],[8,-36],[-8,-36]],height:17},focus:[0,-18],grade:[9,-18],
    origin:[0,0],axis:0,width:16,length:36,eaves:14.4,height:21,side:7,end:3,door:'east',dormers:[],arches:[-4,4,3]};
  const way={way:27,kind:'footway',flags:64,grade:-1,half:1,foot:{x:30,z:-4,count:2},steps:[1200,0]};
  const front={parcel:{height:13,ring:[[30,0],[42,0],[42,-14],[30,-14]]},way:27,bays:3,eave:14,depth:5,
    wall:0xcfac85,title:'Cooperative',levels:2,blank:[0],
    arch:{shaft:.75,spring:2,rise:1.5,paint:0xeeccaa,wide:false,awning:null,sign:'deli'},
    front:{kind:'sash',formal:false,windows:4,rows:3,paint:0x663322,shutters:0,flowers:true,flags:false},
    roof:{paint:0x996633,run:12,rise:5,hip:true,dormers:[]}};
  const plan={schema:1,credit:'OSM · ODbL',frame:'plain',walk:'old',bounds:[-150,-150,150,150],
    passage:'Gallery',blades:'/DE',porticoes:[front],survey:[way],hall,houses:[],tables:[],fountain:null};
  const read=(changes={})=>readOldTown({...plan,...changes},'plain','old');
  expect(read().porticoes[0].bays).toBe(3);
  expect(()=>read({survey:[{...way,flags:72}]})).toThrow(/footway/);
  expect(()=>read({survey:[{...way,steps:[300,0]}]})).toThrow(/approach/);
  expect(()=>read({porticoes:[{...front,depth:3.5}]})).toThrow(/approach/);
  expect(()=>read({porticoes:[front,front]})).toThrow(/duplicate parcel/);
  expect(()=>read({porticoes:[{...front,bays:8}]})).toThrow(/passage/);
  expect(()=>read({hall:{...hall,grade:[0,-18]}})).toThrow(/hall fit/);
  expect(()=>read({porticoes:[{...front,parcel:{height:13,ring:[[30,0],[42,0],[42,-6],[30,-6]]}}]})).toThrow(/rear wall/);
});

test('a civic stair needs permanent visible backing and a full contact at both distances',()=>{
  const treads=['steps',0,.15,6,.31,.3,1.2,.15,8,0x979499,0xb0a39c,null];
  const survey={schema:1,frame:'grid',walk:'walk',origin:[0,0],angle:0,focus:[0,0,200],credit:'© OpenStreetMap contributors',
    buildings:[{parcel:{ring:[[-3,0],[3,0],[3,-4],[-3,-4]],height:6},range:170,near:60,sheets:['hall'],lights:[]}],
    screens:[],square:null};
  const read=(parts:unknown[],depth=2.4,n=1)=>readCivic({...survey,drawings:{hall:{
    bays:{entry:{parts,solids:[[0,1.2,6,depth,1.2]]}},mounts:Array.from({length:n},()=>['entry',0,0,0])}}},'grid','walk');
  const shell=['box',0,-2,6,4,-1,6,0xada79c];
  expect(read([shell,treads]).buildings.length).toBe(1);
  expect(()=>read([treads])).toThrow(/building extent/);
  expect(()=>read([shell,treads],2)).toThrow(/stair contact/);
  expect(()=>read([shell,treads],3)).toThrow(/contact/);
  expect(()=>read([shell,{near:[treads],far:[]}])).toThrow(/trim/);
  expect(()=>read([shell,treads,['ashlar',12,0,.3,32,.5,0,0,0]],2.4,42)).toThrow(/budget/);
});

test('townscape order is exhaustive and water transitions must have length and direction',()=>{
  const base={streetLife:{},gatherings:{},river:{},fabric:{},tram:{},roofProfiles:{},ridges:{}};
  const water={axis:[0,1],ripple:[-100,200,.4,.7],blend:[0,90],sheltered:[.1,0,0],open:[0,.15,.1],shallows:[0,.04,.02]};
  const plan={schema:1,frame:'grid',walk:'walk',quarters:[],sett:[1,0,.3,.2],eaves:[.1,.3],water};
  const read=(edit:object,art:object={})=>readTownscape({...plan,...edit},'grid','walk',{...base,...art});
  expect(read({}).quarters).toEqual([]);
  const quarters:('civic'|'precinct')[]=['civic','precinct'],both={civic:{},precinct:{}};
  expect(read({quarters},both).quarters).toEqual(quarters);
  expect(()=>read({quarters})).toThrow(/composition/);
  expect(()=>read({},both)).toThrow(/composition/);
  expect(()=>read({quarters:[...quarters,'precinct']},both)).toThrow(/composition/);
  expect(()=>read({},{river:undefined})).toThrow(/composition/);
  expect(()=>read({water:{...water,axis:[0,0]}})).toThrow(/finish/);
  expect(()=>read({water:{...water,blend:[300,300]}})).toThrow(/finish/);
  expect(()=>read({sett:[0,1,0,.2]})).toThrow(/finish/);
});

test('static tram bodies must sit on selected rails and wire droppers stay between anchors',()=>{
  const route={schema:1,frame:'grid',walk:'walk',source:'Centre lines',credit:'© OpenStreetMap contributors',
    license:'https://opendatacommons.org/licenses/odbl/1-0/',tracks:[[0,0,3000,0]],spans:[[0,1000,-500,1000,500,500]]};
  const car={name:'Market',route:6,to:'Hill',ends:[0,0,2140,0],post:[0,260],colour:0x315273,dark:false};
  const read=(edit:object)=>readTram({...route,stops:[car],...edit},'grid','walk');
  expect(read({}).stops[0].route).toBe(6);
  expect(read({stops:[]}).tracks).toEqual(route.tracks);
  expect(()=>read({tracks:[[0,0,1100,450,2140,0]]})).toThrow(/off track/);
  expect(()=>read({spans:[[0,1000,-500,1000,500,1000]]})).toThrow(/wire/);
});

test('river sections require measured public approaches and continuous, ordered bays',()=>{
  const way={way:5,kind:'footway',grade:1,flags:32,half:1,foot:{x:0,z:0,count:2},steps:[6000,0]};
  const span={kind:'lattice',axis:[0,0,60,0],half:1.1,piers:[22,42],locks:[0x885533]};
  const plan={schema:1,frame:'grid',walk:'walk',credit:'© OpenStreetMap contributors · ODbL 1.0',level:2.6,
    crossings:[span],bank:[],paths:[],steps:{center:[0,0],runs:[]},landings:[],launch:null,
    canvas:[0x113355],floats:[],survey:[way]};
  const read=(change:object)=>readRiver({...plan,...change},'grid','walk');
  expect(read({}).crossings[0].kind).toBe('lattice');
  expect(()=>read({survey:[{...way,flags:40}]})).toThrow(/river/);
  expect(()=>read({survey:[way,{...way,way:6,foot:{...way.foot,z:40}}]})).toThrow(/river/);
  expect(()=>read({crossings:[{...span,axis:[0,0,60,4]}]})).toThrow(/river/);
  expect(()=>read({crossings:[{...span,piers:[40,20]}]})).toThrow(/river/);
  expect(()=>read({crossings:[span,span]})).toThrow(/river/);
});

test('a folded overpass needs a continuous survey and climbable flights on both sides',()=>{
  const foot={x:0,z:0,count:2};
  const plan={schema:1,frame:'grid',walk:'walk',name:'Arch',origin:{x:0,z:0},angle:0,
    survey:[{way:1,foot,half:1,grade:1,kind:'footway',flags:32,steps:[0,2400]},
      {way:2,foot,half:1,grade:0,kind:'steps',flags:0,steps:[1000,0]}],
    rise:.17,steps:34,entrance:1,arms:[{side:1,screen:'glass',profile:[[11,0]]}],
    gallery:{turn:0,end:24,piers:[8,16],pitch:2,lamps:[3,5],boards:[4,12],clearance:'4.5'},
    return:{side:-1,landing:22,rest:15,step:17}};
  const read=(edit:object)=>readOverpass({...plan,...edit},'grid','walk');
  expect(read({}).deck).toBeCloseTo(5.792);
  expect(()=>read({return:{...plan.return,rest:17}})).toThrow(/overpass/);
  expect(()=>read({survey:[plan.survey[0],{...plan.survey[1],foot:{...foot,x:1}}]})).toThrow(/overpass/);
});

test('joined frontage derives a single floor from adjacent lots and bounds its fittings and occupants',()=>{
  const lot=(l:number,r:number)=>[{x:l,z:0},{x:r,z:0},{x:r,z:-12},{x:l,z:-12}];
  const part=['cement','#554433',1,1,-2,1,1,1];
  const draft={schema:3,id:'corner',name:'Corner',ring:lot(0,8),parcels:[lot(0,4),lot(4,8)],
    height:6,ceiling:3,entry:[2,-1,2,2.5],solids:[[0,-1,1,0,3],[3,-1,8,0,3],[0,-12,8,-11,3]],
    signs:[],lights:[],groups:[{at:[[0,0,0,0]],pieces:[part]}],fittings:[part],
    company:{center:[2,-2],radius:12,people:[[1,-2,0,2,'vendor']]}};
  expect(shopfront.parse(draft).groups).toHaveLength(2);
  expect(shopfront.safeParse({...draft,parcels:[lot(0,4),lot(5,8)]}).success).toBe(false);
  expect(shopfront.safeParse({...draft,company:{...draft.company,people:[[9,-2,0,0]]}}).success).toBe(false);
  const group={at:Array(64).fill([0,0,0,0]),pieces:Array(96).fill(part)};
  expect(shopfront.safeParse({...draft,groups:[group]}).success).toBe(false);
});

test('district gatherings select a bounded cast without new places or walking rights',()=>{
  const {region,map,home,pier}=sample();
  const compile=(gatherings:unknown)=>compileCity(region,map.id,{...map,art:{...map.art,gatherings}},[home,pier]);
  const scene:import('../src/city/streets/gatherings.ts').Gatherings={schema:1,wardrobe:'harbour',tracks:true,groups:[[[1,2,90,0,'reader'],[1,3,250,4,'phone']]]};
  const city=compile(scene);
  expect(city.art.gatherings).toEqual(scene);
  expect(city.walkFrame).toBe(map.walkFrame);
  expect(()=>compile({...scene,groups:[[[1,2,30,6,'reader'],[0,0,20,4]]]})).toThrow(/gatherings/);
  expect(()=>compile({...scene,groups:[[[1,2,30,1,'unknown'],[0,0,20,4]]]})).toThrow(/gatherings/);
  expect(()=>compile({...scene,groups:Array(513).fill(scene.groups[0])})).toThrow(/gatherings/);
});

test('Activities 1 reserves rotated sites, independent of the optional programme',()=>{
  const {region,map,home,pier}=sample(),frame=map.grid.frame,walk=map.walkFrame;
  const net={id:'east',name:'East net',x:0,z:0,angle:Math.PI/4,height:2.43,span:9.6};
  const next={...net,id:'west',x:-8*Math.SQRT2,z:-8*Math.SQRT2};
  const read=(...nets:unknown[])=>readActivities({schema:1,frame,walk,nets},frame,walk);
  const plan=read(net,next);
  const build=(activities:unknown,bounds=map.bounds)=>compileCity(region,map.id,{...map,bounds,art:{activities}},[home,pier]);
  expect(build(plan).art.activities).toEqual(plan);
  expect(()=>build(plan,{...map.bounds,east:map.center.lon+10/map.grid.east})).toThrow(/outside bounds/);
  expect(()=>build({...plan,walk:'sample/walk-v2'})).toThrow(/walk/);
  expect(()=>read(net,{...next,x:next.x+.01})).toThrow(/Overlapping/);
  expect(()=>read(net,{...next,id:net.id})).toThrow(/Duplicate/);
  expect(()=>read({...net,z:39999})).toThrow(/bounds/);
  expect(()=>read({...net,exit:[0,0]})).toThrow(/net/);
  expect(()=>read({...net,program:null})).toThrow(/program/);
  expect(()=>read()).toThrow(/sites/);
});

test('Activities 1 keeps doubles separate from routine casts on the same walk',()=>{
  const {region,map,home,pier}=sample();
  const player=(look:number):Regular=>({id:'guest-'+look,name:'Zoë '+look,look,skill:.25,stamina:1});
  const players=Array.from({length:6},(_,i)=>player(i));
  const program={kind:'doubles',seed:2147483647,players};
  const net={id:'pier',name:'Net 1',x:0,z:0,angle:0,height:2.1,span:10,program};
  const people=[{id:'mira',name:'Mira',look:1,pace:1.2}];
  const routine={id:'promenade',name:'Stroll',x:16,z:0,angle:0,hours:[18,24],days:[0,6],cast:['mira'],
    spots:[{id:'start',u:-2,v:0,capacity:1},{id:'end',u:2,v:0,capacity:1}],
    steps:[{do:'meet',at:'start',seconds:2},{do:'leave',at:'end',seconds:5}]};
  const read=(match={},change={})=>readActivities({schema:1,frame:map.grid.frame,walk:map.walkFrame,
    nets:[{...net,program:{...program,...match}}],people,routines:[routine],...change},map.grid.frame,map.walkFrame);
  const activities=read();
  expect(compileCity(region,map.id,{...map,art:{activities}},[home,pier]).art.activities).toEqual(activities);
  expect(()=>read({kind:'script'})).toThrow(/program/);
  expect(()=>read({seed:0})).toThrow(/program/);
  expect(()=>read({players:players.slice(1)})).toThrow(/cast/);
  expect(()=>read({players:players.with(0,player(6))})).toThrow(/regular/);
  expect(()=>read({players:players.with(0,{...player(0),partner:'mira'})})).toThrow(/partner/);
  expect(()=>read({players:players.with(0,{...player(0),name:'<a>'})})).toThrow(/name/);
  expect(()=>read({},{people:[{...people[0],id:players[0].id}]})).toThrow(/Duplicate/);
  expect(()=>read({},{routines:[{...routine,x:15.99}]})).toThrow(/Overlapping/);
});

test('City 1 counts compact UTF-8 bytes up to and including 512 KiB', () => {
  const {region,map,home,pier} = sample();
  const city = compileCity(region,'sample',map,[home,pier]);
  const limit = 512*1024;
  const room = limit-cityPackage(city).length;
  city.places[0]!.name += 'é'+'a'.repeat(room-2);
  expect(cityPackage(city).length).toBe(limit);
  city.places[0]!.name += 'b';
  expect(() => cityPackage(city)).toThrow(/512 KiB/);
});

test('whole groups have one stable area owner and an independent compact UTF-8 budget',async()=>{
  const city={key:'port',grid:{frame:'local'},walkFrame:'port/v1',
    areas:{quay:['layout.pier']},layout:{pier:{caption:'é'},shore:{color:1}}};
  city.layout.pier.caption+='x'.repeat(areaLimit-areaParts(city).get('port/quay')!.length);
  const parts=areaParts(city);
  expect(parts.get('port/quay')!.length).toBe(areaLimit);
  const read=async(key:string)=>JSON.parse(new TextDecoder().decode(parts.get(key)!));
  const root=await read('port');
  expect(await joinAreas(root,read)).toEqual(city);
  expect(root.layout.pier).toBeNull();
  city.layout.pier.caption+='x';
  expect(()=>areaParts(city)).toThrow(/port\/quay exceeds 512 KiB/);
  expect(()=>areaParts({...city,areas:{a:['layout.pier'],b:['layout.pier']}})).toThrow(/repeated/);
  expect(()=>areaParts({...city,areas:{a:['layout.pier','layout.pier.caption']}})).toThrow(/Overlapping/);
  expect(()=>areaParts({...city,areas:{'north--end':['layout.shore']}})).toThrow(/Invalid area/);
});

test('older rider routes follow only their selected guides',()=>{
  const lanes=[{step:48,speed:5},{step:64,speed:6}],legacy={loop:.6,track:1,lanes};
  const loop={route:'promenade',offset:.6} as const,track={route:'coast',offset:1} as const;
  expect(selectedRiders({},legacy,undefined,true,true)).toBeUndefined();
  expect(selectedRiders({promenade:{}},legacy,undefined,true,false)).toEqual({schema:1,lanes,loop});
  expect(selectedRiders({coast:'pier'},legacy,undefined,false,true)).toEqual({schema:1,lanes,track});
  const riders={schema:1 as const,lanes,loop,track};
  expect(selectedRiders({riders},undefined,undefined,true,true)).toEqual(riders);
  expect(()=>selectedRiders({riders},legacy,undefined,true,true)).toThrow(/Mixed rider/);
});

test('a city resolves local starts but cannot grant authority or address another city', () => {
  const {region, pack, map, home, pier} = sample();
  const build = (row = {}, change = {}) => compileCity(region,'sample',{...map,...change},[home,{...pier,...row}]);
  const source = build({search:['The Jetty']});
  const {places} = source;
  const catalog = cityCatalog([source]);
  expect(new TextDecoder().decode(cityPackage(source))).toBe(JSON.stringify(catalog.cities[source.id]));
  expect(catalog.cities.sample?.scene).toBe('streets');
  expect(catalog.cities.sample?.places[1]!.search).toEqual(['The Jetty']);
  expect(() => cityCatalog([source,source])).toThrow(/Duplicate asset key/);
  expect(() => cityCatalog([source,{...source, key:'other'}])).toThrow(/Duplicate place/);
  expect(() => cityCatalog([source,{...source, key:'other', places:places.map(p=>({...p,id:'other-'+p.id}))}]))
    .toThrow(/Duplicate route/);
  expect(() => cityCatalog([build({}, {scene:'singapore'})])).toThrow(/Incompatible scene/);
  expect(() => build({}, {art:{drawings:{}}})).toThrow(/Incompatible scene/);
  expect(() => build({}, {scene:'relief',art:{drawings:{}}})).toThrow(/drawings.json/);
  const visit = {range:1800,panorama:'open',trails:'follow',waters:'none'} as const;
  expect(build({}, {visit}).visit).toEqual(visit);
  expect(() => build({}, {visit:{...visit,levels:'absent'}})).toThrow(/Unknown visit/);
  expect(() => build({}, {visit:{...visit,panorama:'basin'}})).toThrow(/dependency/);
  const sight=(panorama:unknown)=>build({}, {visit:{...visit,panorama}});
  const zone={bounds:{west:0,east:0,north:-30,south:30},reach:150};
  const panorama={schema:1 as const,zones:[zone]};
  expect(sight(panorama).visit?.panorama).toEqual(panorama);
  expect(()=>sight({schema:1})).toThrow(/city.json/);
  expect(()=>sight({...panorama,zones:[{...zone,reach:0}]})).toThrow(/city.json/);
  expect(()=>sight({...panorama,walks:['unknown']})).toThrow(/panorama walk/);
  const fair=(winterFair:unknown)=>build({}, {visit:{...visit,winterFair}});
  const market={schema:1,gate:pier.id,stalls:['rings','snowballs','cocoa','waffles','gifts','chestnuts']} satisfies NonNullable<ReturnType<typeof fair>['visit']>['winterFair'];
  expect(fair(market).visit?.winterFair).toEqual(market);
  const extended={...market,schema:2,walk:'walk'};
  expect(()=>fair(extended)).toThrow(/Invalid winter fair/);
  expect(()=>fair({...extended,walk:pier.id})).toThrow(/Invalid winter fair/);
  expect(()=>fair({...market,gate:'unknown'})).toThrow(/Invalid winter fair/);
  expect(()=>fair({...market,stalls:Array(6).fill('gifts')})).toThrow(/Invalid winter fair/);
  const circuit=(cycle:unknown)=>build({}, {visit:{...visit,cycle}});
  const route={center:{x:0,z:0},range:120,ways:[1,2,3]};
  const lap={schema:1 as const,place:pier.id,pace:{cycle:5,shared:2.4,raised:2},route};
  expect(circuit(lap).visit?.cycle).toEqual(lap);
  expect(()=>circuit({...lap,place:'absent'})).toThrow(/cycle start/);
  expect(()=>circuit({...lap,route:'promenade'})).toThrow(/cycle circuit/);
  expect(()=>circuit({...lap,route:{...route,ways:[1,2,1]}})).toThrow(/city.json/);
  expect(()=>circuit({...lap,pace:{...lap.pace,shared:4}})).toThrow(/city.json/);
  const ride=(riders:unknown,cycle?:unknown)=>build({}, {visit:{...visit,riders,cycle}}).visit?.riders;
  const lanes=[{step:32,speed:1},{step:500,speed:12}],base={schema:1 as const,lanes};
  const riders={...base,loop:{route,offset:.5},track:{route:[4,0xffffffff],offset:2}};
  expect(ride(riders)).toEqual(riders);
  const shared={...base,loop:{route:'lap',offset:1}} as const;
  expect(ride(shared,lap)).toEqual(shared);
  expect(()=>ride(shared)).toThrow(/rider selection/);
  expect(()=>ride({...base,loop:{route:'promenade',offset:1}},lap)).toThrow(/rider selection/);
  expect(()=>ride({...base,track:{route:'coast',offset:1}})).toThrow(/rider selection/);
  expect(()=>ride(base)).toThrow(/visit.riders/);
  expect(()=>ride({...riders,lanes:[lanes[0]]})).toThrow(/visit.riders/);
  expect(()=>ride({...riders,track:{route:[4,4],offset:1}})).toThrow(/visit.riders/);
  expect(()=>ride({...riders,loop:{route,offset:0}})).toThrow(/visit.riders/);
  expect(() => build({}, {scene:'./plugin.js'})).toThrow(/city.json/);
  expect(() => cityCatalog([build({}, {packs:{...map.packs,relief:pack}})])).toThrow(/Unsupported street/);
  expect(places[0]!.start).toEqual(pier.start);
  expect(places[1]!.canonical).toBe('/us/sample/pier');
  expect(places[1]!.short).toBe('/sample/pier');
  expect(() => build({aliases: ['/sample']})).toThrow(/Duplicate address/);
  expect(() => build({path: '/at'})).toThrow(/places.json/);
  expect(() => build({center: {lat: 10,lon: 10}})).toThrow(/Outside city/);
  expect(() => build({}, {highlights: ['unknown']})).toThrow(/guide stop/);
  const deck = {ways:{marinaDeck:[51]},deckCorrections:[{way:51,width:4}]};
  expect(() => build({}, {...deck,ways:{pierWays:[51]}})).toThrow(/deck correction/);
  expect(() => build({}, {...deck,deckCorrections:[...deck.deckCorrections,...deck.deckCorrections]})).toThrow(/deck correction/);
  expect(() => build({}, {room: 'sample'})).toThrow(/city.json/);

  const tier = {form:'box',width:20,depth:15,base:2,rise:4,count:3,widthStep:-2,turn:.25,
    material:'weave',color:'#defabc'};
  const facade = {way:123,center:{x:1,z:2},tiers:[tier]};
  expect(() => build({}, {art:{palettes:{apron:{enamel:'#fff'}}}})).toThrow(/city.json/);
  const signs = (lettering:unknown) => build({}, {art:{lettering}}).art.lettering;
  expect(signs({gate:['The Pier','West Gate']})?.gate).toEqual(['The Pier','West Gate']);
  expect(() => signs({gate:['Pier']})).toThrow(/lettering/);
  expect(() => signs({hotel:['A\nB']})).toThrow(/lettering/);
  expect(() => signs({other:['Pier']})).toThrow(/lettering/);
  const art = (...facades:unknown[]) => build({}, {art:{facades}});
  const layers = art(facade).art.facades[0]!.layers;
  expect(layers.map(l => [l.width,l.lo,l.hi,l.angle])).toEqual([[20,2,6,0],[18,6,10,.25],[16,10,14,.5]]);
  expect(() => art(facade,facade)).toThrow(/city.json/);
  expect(() => art({...facade,tiers:[{...tier,widthStep:-11}]})).toThrow(/city.json/);
  expect(() => art({...facade,tiers:[tier,tier]})).toThrow(/city.json/);

  const model = {id:'lantern',center:{x:2,z:3},foot:{x:0,z:0,count:5},
    parts:[{kind:'loft',base:{scale:1},top:{scale:.4},lo:1,hi:4,color:0xfefedc}]};
  const bind = (way: number, change = {}) => build({}, {art:{facades:[facade],structures:[{way,model:{...model,...change}}]}});
  expect(bind(125).art.structures?.[0].model.schema).toBe(1);
  expect(() => bind(123)).toThrow(/Duplicate facade/);
  expect(() => bind(125,{parts:[{...model.parts[0],color:'missing'}]})).toThrow(/Unknown paint/);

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
    well:{x:60,z:60,inner:2,outer:5,walk:3,landing:1,treads:24,sides:48,tree:{x:52,z:60},exit:{x:60,z:52}}};
  const dam = {start:{x:5,z:10}, end:{x:105,z:10}, rise:3, ramp:20, leadIn:3, leadOut:7,
    half:3, bank:18, wet:5, lip:2.75, spillway:70, benches:[30], clearance:21};
  const reservoir = {bounds, view:{west:0,east:100,z:10,full:50,end:200}, park:foot, lake:{...foot,x:4}, woods:outline, forest:plot, lawn:plot,
    course:dam.start, sightline:dam.end, quay:dam.end, dam};
  const relief = select({hill,reservoir}).layout!;
  expect(relief.reservoir?.dam).toMatchObject({...dam,cuts:[0,3,23,73,93,100]});
  expect(relief.hill?.well).toMatchObject({rise:4,column:1,row:1});
  expect(() => select({hill:{...hill,terraces:hill.terraces.with(0,[0,0,0])}})).toThrow(/hill grid/);
  expect(() => select({hill:{...hill,terraces:hill.terraces.with(1,[0,4,5,0])}})).toThrow(/well/);
  expect(() => select({hill:{...hill,well:{...hill.well,treads:8}}})).toThrow(/well/);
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

function sample() {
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
  return {region, pack, map, home, pier};
}

test('a street survey binds its own grades and optional ocean, without a crossing',()=>{
  const {region,map,home,pier,pack}=sample();
  const grid={west:0,north:0,columns:11,rows:6,pitch:20},ocean={west:0,east:40};
  const relief={...pack,bytes:24+2*grid.columns*grid.rows};
  const elevation={schema:1 as const,grid,grade:[[20,20,95]],paint:{land:1,water:2,park:3,bank:4,sea:5}};
  const build=(survey:unknown={...elevation,ocean},bytes=relief.bytes)=>compileCity(region,map.id,{...map,layout:'layout.json',
    packs:{...map.packs,relief:{...relief,bytes}},visit:{range:1400,panorama:'open',trails:'none',waters:'ocean'}},
    [home,pier],{schema:1,frame:map.grid.frame,ways:{},groups:{},elevation:survey});
  expect(cityCatalog([build()]).cities.sample?.layout?.elevation).toEqual({...elevation,ocean});
  expect(()=>build({...elevation,ocean,grade:[[20,20,90],[20,20,80]]})).toThrow(/survey/);
  const shore={schema:1 as const,range:300,cut:.08,drop:.2,slope:6,sand:7,dune:8,shades:[],
    beaches:[{north:-60,south:40,origin:{x:0,z:0},slope:.3,side:'east' as const}]};
  const coast={...elevation,ocean,shore,view:{seaExtent:1900,treeDetail:125}};
  expect(()=>build({...coast,view:{seaExtent:1899}})).toThrow(/Sea extent/);
  expect(()=>build({...coast,view:{seaExtent:1900,treeDetail:0}})).toThrow(/survey view/);
  expect(()=>build({...coast,view:{seaExtent:1900,access:true}})).toThrow(/survey view/);
  expect(cityCatalog([build(coast)]).cities.sample?.layout?.elevation).toEqual(coast);
  expect(()=>build({...coast,shore:{...shore,access:true}})).toThrow(/shore/);
  expect(()=>build({...coast,shore:{...shore,beaches:Array(17).fill(shore.beaches[0])}})).toThrow(/shore/);
  expect(()=>build(elevation)).toThrow(/dependency/);
  expect(()=>build(undefined,pack.bytes)).toThrow(/elevation pack/);
});

test('mapped parkland stands alone with bounded density, height and coverage',()=>{
  const {region,map,home,pier}=sample();
  const zone={boxes:[{west:-40,north:-30,east:60,south:80}],height:11,variation:2,threshold:-1,forms:[0,2]};
  const parkland={schema:1 as const,seed:1,step:15,jitter:5,range:365,detail:110,minBoundsArea:800,zones:[zone],clearings:[]};
  const build=(edit={})=>compileCity(region,map.id,{...map,layout:'layout.json',
    visit:{range:1400,panorama:'open',trails:'none',waters:'none'}},[home,pier],
    {schema:1,frame:map.grid.frame,ways:{},groups:{},parkland:{...parkland,...edit}});
  expect(cityCatalog([build()]).cities.sample?.layout?.parkland).toEqual(parkland);
  expect(()=>build({step:10,jitter:3})).toThrow(/parkland grid/);
  expect(()=>build({jitter:8})).toThrow(/parkland grid/);
  expect(()=>build({zones:[{...zone,variation:11}]})).toThrow(/parkland zone/);
  expect(()=>build({zones:[{...zone,boxes:[]}]})).toThrow(/parkland zone/);
});

test('street borders pack whole surface ways and bound planting across links',()=>{
  const {region,map,home,pier}=sample();
  const survey={way:31,kind:'residential',flags:9,grade:0,half:2.9,line:[[1,3],[1.05,3],[4,6]]};
  const site={survey,focus:{x:1,z:3},range:800,pitch:1.2,offset:4.8,clear:4,margin:.65,shrub:.7,spread:.33,bloom:.16,
    paint:{tint:'#bc6348',leaf:'#347751',hedge:'#599c45',rose:'#efabc9',lilac:'#bd91d8'}};
  const build=(...sites:unknown[])=>compileCity(region,map.id,{...map,layout:'layout.json',
    visit:{range:1400,panorama:'open',trails:'none',waters:'none'}},[home,pier],
    {schema:1,frame:map.grid.frame,ways:{},groups:{},borders:{schema:1,sites}});
  const result=cityCatalog([build(site)]).cities.sample!.layout!.borders!.sites[0]!;
  expect(result.survey.steps).toEqual([5,0,295,300]);
  expect(result.paint.tint).toBe(0xbc6348);
  expect(()=>build(site,site)).toThrow(/border survey/);
  expect(()=>build({...site,clear:3})).toThrow(/border spacing/);
  expect(()=>build({...site,survey:{...survey,grade:1}})).toThrow(/border survey/);
  expect(()=>build({...site,survey:{...survey,line:[[1,3],[770,3]]}})).toThrow(/border plantings/);
});

test('an independent mapped walk needs a single directed surface route and follow behavior',()=>{
  const {region,map,home,pier}=sample();
  const walk={center:{x:0,z:0},range:100,closed:false,paths:[[31,35]],ends:{from:5,to:9},offsets:[]};
  const build=(edit={},trails='follow')=>compileCity(region,map.id,{...map,layout:'layout.json',
    visit:{range:1400,panorama:'open',trails,waters:'none'}},[home,pier],
    {schema:1,frame:map.grid.frame,ways:{},groups:{},trails:{walk:{...walk,...edit}}});
  expect(cityCatalog([build()]).cities.sample?.layout?.trails?.walk?.paths).toEqual(walk.paths);
  expect(()=>build({paths:[[31,31]]})).toThrow(/street trail/);
  expect(()=>build({offsets:[{node:5,x:1,z:0}]})).toThrow(/street trail/);
  expect(()=>build({},'none')).toThrow(/trail selection/);
});

test('a street landing reserves the approach, lift and seated path',()=>{
  const {region,map,home,pier}=sample();
  const source={...map,layout:'layout.json',visit:{range:1500,levels:pier.id,panorama:'open',trails:'none',waters:'none'}};
  const grid={west:-100,north:-100,pitch:20,columns:11,rows:11};
  const relief={...map.packs.detail,bytes:24+2*grid.columns*grid.rows};
  const build=(walls:number[][],lift=0,grade?:number[][])=>compileCity(region,map.id,
    grade?{...source,packs:{...map.packs,relief}}:source,[home,pier],{
    schema:1,frame:map.grid.frame,ways:{},groups:{},
    elevation:grade&&{schema:1,grid,grade,paint:{land:1,water:2,park:3,bank:4,sea:5}},
    landing:{
      schema:1,start:{x:-9,z:10},end:{x:9,z:10},depth:12,roof:6,lift,
      floors:['Hall','Roof'],finish:[1,2,3,4],walls,benches:[[6,6]],banks:[],
      camera:{floor:0,roof:.15,distance:4,lift:.2,fov:1.2},
    },
  });
  const side=[8,0,9,12,5];
  expect(cityCatalog([build([side])])).toBeDefined();
  expect(()=>build([side],-4)).toThrow(/entrance/);
  expect(()=>build([[0,3,1,4,5]])).toThrow(/approach/);
  expect(()=>build([[3,4,4,5,5]])).toThrow(/seat/);
  const pad=[-20,0,20,40,60].flatMap(z=>[-40,-20,0,20,40].map(x=>[x,z,45]));
  expect(cityCatalog([build([side],0,pad)]).cities.sample?.layout?.elevation?.grade).toEqual(pad);
  expect(()=>build([side],0,pad.slice(1))).toThrow(/level grade/);
  pad[0][2]++;
  expect(()=>build([side],0,pad)).toThrow(/level grade/);
});

test('Earth inspection distinguishes map centres and landings without changing City 1', () => {
  const {region,map,home,pier} = sample();
  const road = {...pier,id:'lane',path:'/lane',center:map.center,start:{road:'Ferry Lane'}};
  const city = compileCity(region,'sample',map,[home,pier,road]);
  const before = cityPackage(city);
  const {cells,unresolvedStarts} = cityCells(city,15);
  expect(unresolvedStarts).toEqual(['lane']);
  expect(cells).toHaveLength(1);
  const [{origin,anchors}] = cells;
  expect(anchors.map(a => [a.place,a.role])).toEqual([
    ['sample','view'],['pier','center'],['pier','view'],['lane','center'],
  ]);
  const point = earthFrame(origin).toParent(anchors[0].offset);
  for (const axis of ['x','y','z'] as const) expect(point[axis]).toBeCloseTo(earthPosition(map.center)[axis],7);
  expect(cityPackage(city)).toEqual(before);
});

test('a plain city places a display without a site kit and pays for every instance',()=>{
  const {region,map,home,pier}=sample();
  const pose={x:1,y:9,z:2,angle:0,range:80};
  const model={bounds:[-1,0,-1,1,2,1],budget:128,parts:[
    {kind:'block',a:[-1,0,-1],b:[1,2,1],color:'#2288ff'}]};
  const build=(n:number,place=home.id)=>compileCity(region,'sample',{...map,art:{details:{
    lantern:{place,model,instances:Array(n).fill(pose)}}}},[home,pier]);
  expect(build(2).art.details?.lantern.model.schema).toBe(1);
  expect(()=>build(33)).toThrow(/budget/);
  expect(()=>build(1,'missing')).toThrow(/mount/);
  const colored=(paint:string[],schema=3)=>compileCity(region,'sample',{...map,art:{details:{
    lamp:{place:home.id,model:{...model,schema,slots:['tint']},instances:[{...pose,paint,order:4}]}}}},[home,pier]);
  expect(colored(['#aabbcc']).art.details?.lamp.instances?.[0].paint).toEqual([0xaabbcc]);
  expect(()=>colored(['#aabbcc','#112233'])).toThrow(/display paint/);
  expect(()=>colored(['#aabbcc'],2)).toThrow(/display version/);
});

test('a street row selects mapped uses and bounds repeating detail',()=>{
  const {region,map,home,pier}=sample(),tone='#215168';
  const pattern={schema:1,uses:['house'],retail:[],corridors:[],shops:[],
    course:{min:4,max:20,floor:3,bay:3,base:3.5,shop:4,detail:100},
    paint:{homes:[tone],stores:[tone],awnings:[tone],trim:tone,roof:tone,slate:tone},
    shade:{stripe:1,reach:1,edge:3}};
  const build=(rows:unknown)=>compileCity(region,'sample',{...map,art:{rows}},[home,pier]);
  expect(build(pattern).art.rows?.paint.homes).toEqual([0x215168]);
  expect(()=>build({...pattern,retail:['office']})).toThrow(/row selection/);
  expect(()=>build({...pattern,shade:{...pattern.shade,stripe:0}})).toThrow(/row course/);
  expect(()=>build({...pattern,course:{...pattern.course,base:5}})).toThrow(/row course/);
});

function streetSample(){
  const {region,map,home,pier,pack}=sample();
  const grid={west:0,north:0,columns:11,rows:6,pitch:20};
  const elevation={schema:1,grid,grade:[],paint:{land:1,water:2,park:3,bank:4,sea:5}};
  return {region,home,pier,map:{...map,layout:'layout.json',packs:{...map.packs,relief:{...pack,bytes:156}}},
    layout:{schema:1,frame:map.grid.frame,ways:{},groups:{},elevation}};
}

function surveyedStreet(art:object){
  const {region,map,home,pier,layout}=streetSample();
  return compileCity(region,map.id,{...map,art},[home,pier],layout);
}

test('Upper Bay service requires the New York survey and both resolved terminal views',()=>{
  const {region,map,home,pier,layout}=streetSample(),id='new-york',frame='nyc/walk-v2';
  const grid={projection:'tangent',frame:'nyc-streets-v1',x:-73.97,z:40.79,east:84400,south:111050};
  const center={lat:40.700619289,lon:-74.013042109},bounds={south:40.6,north:40.8,west:-74.1,east:-74};
  const whitehall={...home,id:'nyc-whitehall',path:'/whitehall'};
  const george={...pier,id:'nyc-st-george',path:'/st-george',start:{view:{lat:40.644748312,lon:-74.0732891},heading:0}};
  const build=(upperBay:unknown,ports:unknown[]=[whitehall,george],projection=grid)=>compileCity(region,id,
    {...map,id,key:'nyc',canonical:'/us/nyc',center,bounds,walkFrame:frame,grid:projection,art:{upperBay}},
    [{...home,id},{...pier,start:{view:center,heading:0}},...ports],{...layout,frame:grid.frame}).art.upperBay;
  const bay={schema:1,frame,service:{seconds:90,libertyOutbound:[.193,.293,.34,.44],
    libertyReturn:[.469,.569,.616,.716],downtownReturn:[.38,.68,.87,.98]}} satisfies NonNullable<ReturnType<typeof build>>;
  const off={...bay,service:false};
  expect(build(bay)).toEqual(bay);
  expect(build(off,[])?.service).toBe(false);
  expect(()=>build(off,[],{...grid,east:84401})).toThrow(/Upper Bay survey/);
  expect(()=>build(bay,[george])).toThrow(/nyc-whitehall/);
  expect(()=>build(bay,[whitehall,{...george,start:{view:center,heading:0}}])).toThrow(/nyc-st-george/);
  expect(()=>build(bay,[whitehall,{...george,center,start:{road:'Ferry Lane'}}])).toThrow(/nyc-st-george/);
  const ride=(edit:object)=>build({...bay,service:{...bay.service,...edit}});
  expect(ride({seconds:60,libertyOutbound:[.12,.16,.3,.5],libertyReturn:[.4,.56,.6,.8],downtownReturn:[.3,.5,.7,1]})).toBeDefined();
  for(const edit of [{seconds:90.5},{libertyOutbound:[.12,.22,.259,.5]},{libertyReturn:[.4,.5,.6,.81]},
    {downtownReturn:[.3,.6,1]},{extra:1}])expect(()=>ride(edit)).toThrow(/art.upperBay/);
});

test('one sailing lap carries only its own hull, paint and teams',()=>{
  const dinghies={speed:3,level:0,range:700,colors:['#123456'],
    path:[{x:0,z:0},{x:0,z:80},{x:400,z:80},{x:400,z:0}],
    drawing:{hull:[[-2,.5,.4],[0,.83,.45],[2.4,0,.6]],mast:6.2,jib:1.6,main:2.4,mainHeight:4.9,foreHeight:4.6,wake:16,spread:3},
    paint:{navy:'#183754',ivory:'#fff6d9',gold:'#ffb432',red:'#ff6354',deck:'#b7d5c8',foam:'#86ced6',
      crest:'#eafff7',wake:'#b2e1ec',sailor:'#a5684a'}};
  const build=(edit={})=>surveyedStreet({fleet:{schema:1,dinghies:{...dinghies,...edit}}});
  expect(build().art.fleet?.dinghies?.colors).toEqual([0x123456]);
  expect(()=>build({drawing:{...dinghies.drawing,mast:4}})).toThrow(/sailing fleet/);
  expect(()=>build({paint:{...dinghies.paint,coach:'#888888'}})).toThrow(/sailing fleet/);
  expect(()=>build({path:[...dinghies.path,dinghies.path[0]]})).toThrow(/boat circuit/);
  expect(()=>surveyedStreet({fleet:{schema:1}})).toThrow(/boat circuit/);
});

test('distant blocks need a survey, ordered ranges and bounded cells',()=>{
  const {region,map,home,pier}=sample();
  const horizon={schema:1,mass:{sky:[700,30,1900],cell:60,half:12,growth:2,cap:25,high:46,low:9,
    min:550,facade:800,middle:1000,far:1300,land:1400},faces:{skirt:12,foundation:7,bay:2,floor:4},
    paint:{roof:'#b6afa6',stucco:['#deeace']}};
  const build=(mass:object)=>surveyedStreet({horizon:{...horizon,mass:{...horizon.mass,...mass}}});
  expect(build({}).art.horizon?.paint.stucco).toEqual([0xdeeace]);
  expect(()=>build({cap:31})).toThrow(/distant block/);
  expect(()=>build({middle:800})).toThrow(/distant block/);
  expect(()=>build({sky:[900,30,900]})).toThrow(/distant block/);
  expect(()=>compileCity(region,map.id,{...map,art:{horizon}},[home,pier])).toThrow(/requires terrain/);
});

test('overlooks keep the wall and all viewer mounts inside the walking window',()=>{
  const {region,map,home,pier}=sample();
  const model={bounds:[-.2,1.2,-.3,.2,1.5,.3],budget:16,slots:['metal'],parts:[
    {kind:'box',a:[-.2,1.2,-.3],b:[.2,1.5,.3],color:'metal'}]};
  const site={center:{x:30,z:20},focus:{x:30,z:25},angle:0,range:405,run:[-6,8],viewers:[-2,4],
    model:'lens',ledge:.7,cap:.9,joint:.05,post:.1,
    paint:{paving:'#ccbb99',stone:'#777777',trim:'#eeeedd',joint:'#443322',metal:'#224466',viewer:'#297765'}};
  const art=(change={},lens=model)=>({overlooks:{schema:1,sites:[{...site,...change}]},details:{lens:{place:pier.id,model:lens}}});
  expect(surveyedStreet(art()).art.overlooks?.sites[0].paint.viewer).toBe(0x297765);
  expect(()=>surveyedStreet(art({range:403}))).toThrow(/overlook range/);
  expect(()=>surveyedStreet(art({viewers:[-2,-1]}))).toThrow(/overlook viewers/);
  expect(()=>surveyedStreet(art({},{...model,budget:25}))).toThrow(/viewer mount/);
  expect(()=>compileCity(region,map.id,{...map,art:art()},[home,pier])).toThrow(/require terrain/);
});

test('masonry finishes use bounded courses independently of shop rows',()=>{
  const {region,map,home,pier}=sample();
  const zone={bounds:{west:0,north:0,east:21,south:17},floor:4,drop:.3,rise:.2,
    paint:{wall:'#b93834',coping:'#2d6b71',roof:'#774126'}};
  const build=(edit={})=>compileCity(region,map.id,{...map,
    art:{masonry:{schema:1,zones:[{...zone,...edit}]}}},[home,pier]);
  expect(build().art.masonry?.zones[0]!.paint.wall).toBe(0xb93834);
  expect(()=>build({bounds:{...zone.bounds,east:0}})).toThrow(/masonry course/);
  expect(()=>build({floor:0})).toThrow(/masonry course/);
  expect(()=>build({ruins:90})).toThrow(/masonry course/);
  expect(()=>build({height:32})).toThrow(/masonry course/);
});

test('a scenic span replaces only nearby elevated motorway drawings without owning a walk',()=>{
  const {region,map,home,pier}=sample();
  const twin={start:{x:0,z:0},end:{x:0,z:2800},length:2800,anchor:1400,visibility:1900,
    halfRun:600,halfMain:300,pitch:20,width:25,decks:[40,50],braces:[10,40,70],
    cable:{low:60,high:110,end:55,power:1.5}};
  const road={way:17,kind:'motorway',half:8,flags:33,grade:1,line:[[1,0],[1,2800]]};
  const terminus={id:'pier',center:{x:0,z:0},parts:[
    {kind:'box',center:{x:0,z:0},width:30,depth:24,lo:0,hi:55,color:0xd7c7a0,angle:0}]};
  const build=(replace?:unknown[])=>compileCity(region,map.id,{...map,art:{scenic:{
    schema:1,twin,steel:'#903711',terminus,replace}}},[home,pier]);
  const span=build().art.scenic!.span;
  expect(span.runs.at(-1)).toEqual({stations:[0,2800],layers:[{model:'pier'}]});
  expect(span.deck).toBeUndefined();
  expect(span.range).toBe(1900);
  expect(build([road]).art.scenic?.replace?.[0].steps).toEqual([0,280000]);
  expect(()=>build([road,road])).toThrow(/span replacement/);
  expect(()=>build([{...road,grade:0}])).toThrow(/span replacement/);
  expect(()=>build([{...road,line:[[1,0],[180,400],[1,2800]]}])).toThrow(/span replacement/);
});

test('surveyed landmarks bind on plain streets without a crossing or a recipe set',()=>{
  const {region,map,home,pier}=sample();
  const wall={outline:[[1,2],[9,2],[9,5],[1,5]],sourceHeight:6,way:27,localHeight:9};
  const model={id:'press',center:{x:5,z:3.5},foot:{x:1,z:2,count:4},
    parts:[{kind:'loft',base:{scale:1},lo:0,hi:9,color:0x356457}]};
  const build=(edit={})=>compileCity(region,map.id,{...map,art:{landmarks:{
    schema:1,walls:[{...wall,...edit}],buildings:[{way:27,model}]}}},[home,pier]);
  expect(build().art.structures?.[0]?.survey).toEqual({
    schema:1,steps:[800,0,0,300,-800,0],sourceHeight:6,localHeight:9});
  expect(()=>build({way:28})).toThrow(/landmark way/);
  expect(()=>build({height:10})).toThrow(/Conflicting landmark heights/);
  expect(()=>build({outline:wall.outline.slice(1)})).toThrow(/footprint survey/);

  const local=(walls:unknown[])=>compileCity(region,map.id,{...map,art:{localHeights:{schema:1,walls}}},[home,pier]);
  expect(local([wall]).art.localHeights?.walls[0]).toEqual({
    foot:model.foot,steps:[800,0,0,300,-800,0],way:27,sourceHeight:6,localHeight:9});
  expect(()=>local([wall,wall])).toThrow(/Duplicate wall/);
  expect(()=>local([{...wall,whole:true}])).toThrow();
});

test('perimeter courses select by edge width and repeat stations on directed vertices',()=>{
  const foot={x:1,z:2,count:4},wall={foot,steps:[800,0,0,300,-800,0]};
  const course={top:4,finish:'classic',pitch:2,rows:1,color:'stone'};
  const draft=building.parse({
    model:{id:'colonnade',center:{x:5,z:3.5},foot,parts:[{kind:'slab',base:{scale:1},y:4,color:'stone'}]},
    perimeter:{base:0,profiles:[{above:3,courses:[{...course,finish:'arcade'}]},{above:0,courses:[course]}],
      station:{every:2,angle:0,model:{bounds:[-1,3,-1,1,6,1],budget:2,parts:[
        {kind:'rod',a:[0,4,0],b:[0,5,0],radius:.1,color:'#aa5566'}]}}},
  });
  const {model}=mappedDrawing(draft,[wall]);
  expect(model.parts.map(p=>p.kind==='face'?p.finish:p.kind)).toEqual([
    'slab','arcade','rod','classic','arcade','rod','classic']);
  expect(model.parts[5]).toMatchObject({a:{x:9,y:4,z:5},color:0xaa5566});
  expect(()=>mappedDrawing(draft,[])).toThrow(/perimeter wall/);
  draft.perimeter!.profiles[0].courses[0].pitch=.01;
  expect(()=>mappedDrawing(draft,[wall])).toThrow(/colonnade/);
});

test('street stands keep their models, contacts and inlays in one visibility window',()=>{
  const {region,map,home,pier}=sample();
  const model={bounds:[-1,0,-1,1,3,1],budget:128,slots:['oak'],parts:[
    {kind:'box',a:[-1,0,-1],b:[1,3,1],color:'oak'}]};
  const site={model:'cart',center:{x:0,z:0},focus:{x:0,z:-100},range:500,angle:0,
    contact:[2,2,3],paint:{oak:'#996633',bronze:'#dda423'},
    inlay:{count:45,pitch:12,y:.01,strips:[{half:.04,offset:1,color:'bronze'}]}};
  const build=(...sites:unknown[])=>compileCity(region,'sample',{...map,art:{
    details:{cart:{place:pier.id,model}},stands:{schema:1,sites}}},[home,pier]);
  expect(build(site).art.stands?.sites[0].paint.oak).toBe(0x996633);
  expect(()=>build({...site,contact:[2,2,2]})).toThrow(/outside stand/);
  expect(()=>build({...site,range:420})).toThrow(/stand range/);
  expect(()=>build({...site,angle:Math.PI})).toThrow(/strip/);
  expect(()=>build({...site,model:'missing'})).toThrow(/mount/);
  expect(()=>build(...Array(24).fill(site))).toThrow(/budget/);
});

test('marquees charge each crest and keep pennants and post contacts inside the window',()=>{
  const {region,map,home,pier}=sample();
  const model={bounds:[-1,5,-.2,1,6,.2],budget:256,slots:['ink'],parts:[
    {kind:'box',a:[-1,5,-.2],b:[1,6,.2],color:'ink'}]};
  const crest={model:'seal',paint:{ink:'#883311'},box:model.bounds};
  const bunting={count:8,pitch:20,half:4,pennants:10,height:4,tip:3,rope:.03,width:.7,colors:['#ffffcc']};
  const site={center:{x:0,z:0},angle:0,width:8,bottom:3,post:.15,range:420,text:'PIER',crest,bunting,
    paint:{board:'#eef2bc',pole:'#333333',cap:'#556677'}};
  const build=(...sites:unknown[])=>compileCity(region,'sample',{...map,art:{
    details:{seal:{place:pier.id,model}},marquees:{schema:1,sites}}},[home,pier]);
  expect(build(site).art.marquees?.sites[0].bunting?.colors).toEqual([0xffffcc]);
  expect(()=>build({...site,range:393})).toThrow(/marquee mount/);
  expect(()=>build({...site,bunting:{...bunting,count:22}})).toThrow(/bunting/);
  expect(()=>build({...site,crest:{...crest,box:[-1,4,-.2,1,6,.2]}})).toThrow(/outside mount/);
  expect(()=>build({...site,crest:{...crest,paint:{}}})).toThrow(/paint/);
  expect(()=>build(...Array(10).fill(site))).toThrow(/budget/);
});

test('gateway admission covers the outer posts and charges each suspended light',()=>{
  const {region,map,home,pier}=sample();
  const model={bounds:[-.2,-1,-.2,.2,.1,.2],budget:32,slots:['silk'],parts:[
    {kind:'box',a:[-.2,-1,-.2],b:[.2,0,.2],color:'silk'}]};
  const lanterns={count:12,start:5,pitch:20,pairs:3,spacing:1,lift:.25,half:4,height:5,sag:1,
    wire:.03,color:'#332211',model:'lamp',paint:{silk:'#ff6622'}};
  const wings={post:7,offset:5.5,half:2,beam:5.5,width:4};
  const site={center:{x:0,z:0},focus:{x:0,z:20},range:420,angle:0,post:4,column:.3,base:.5,beam:9,
    roof:{half:5,flare:.8,rise:1.5,eave:.1,ridge:.12},wings,lanterns,
    paint:{tile:'#245855',ridge:'#154844',trim:'#ffeedd',beam:'#663322',stone:'#aaaaaa',column:'#993322'}};
  const build=(...sites:unknown[])=>compileCity(region,'sample',{...map,art:{
    details:{lamp:{place:pier.id,model}},gateways:{schema:1,sites}}},[home,pier]);
  expect(build(site).art.gateways?.sites[0].lanterns?.paint.silk).toBe(0xff6622);
  expect(()=>build({...site,plaque:{model:'lamp',paint:lanterns.paint}})).toThrow(/outside plaque/);
  expect(()=>build({...site,range:416})).toThrow(/gateway range/);
  expect(()=>build({...site,wings:{...wings,post:8}})).toThrow(/wings/);
  expect(()=>build({...site,lanterns:{...lanterns,lift:.5}})).toThrow(/wire/);
  expect(()=>build({...site,lanterns:{...lanterns,pitch:40}})).toThrow(/outside gateway/);
  expect(()=>build(site,site)).toThrow(/budget/);
});

test('square contacts stay resident and elevated banners cannot block the aisle',()=>{
  const {region,map,home,pier}=sample(),focus={x:0,z:0};
  const site={focus,range:460,angle:0,centers:[focus,{x:145,z:0}],radius:.09,height:6,
    pole:{width:.1,color:'#346771'},model:'banner',paint:{cloth:'#e84b13'}};
  const build=(lo:number,...sites:unknown[])=>{
    const model={bounds:[0,lo,-.1,2,6,.1],budget:256,slots:['cloth'],parts:[
      {kind:'rim',a:[0,6,0],b:[2,5.6,0],depth:1.2,color:'cloth'}]};
    return compileCity(region,'sample',{...map,art:{
      details:{banner:{place:pier.id,model}},squares:{schema:1,sites}}},[home,pier]);
  };
  expect(build(4,site).art.squares?.sites[0].pole?.color).toBe(0x346771);
  expect(()=>build(2,site)).toThrow(/banner/);
  expect(()=>build(4,{...site,range:440})).toThrow(/square range/);
  expect(()=>build(4,{...site,grove:{centers:site.centers,height:10,form:1,detail:90}})).toThrow(/grove/);
  expect(()=>build(4,{...site,paint:{}})).toThrow(/square paint/);
  expect(()=>build(4,...Array(8).fill(site))).toThrow(/budget/);
});

test('a rotunda follows one surveyed turn and preserves the measured roof height',()=>{
  const outline=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)].map(x=>Math.round(x*600)/100));
  const model={bounds:[-7,3.6,-7,7,6,7],budget:32,slots:['band'],parts:[
    {kind:'drum',a:[0,3.6,0],b:[0,6,0],radius:7,top:2,sides:16,cap:true,color:'band'}]};
  const site={outline,center:{x:0,z:0},angle:0,sourceHeight:6,height:6,eaves:'roof',
    front:{radius:6,panes:16,glass:3.5,rim:3.7,mullion:.08,bead:.03,entry:0,jamb:.6,awning:3},
    sign:{angle:.5,width:4,half:1.8,text:'PIER'},
    paint:{base:'#225577',band:'#ee7744',trim:'#ffeebb',door:'#256644',glass:'#263944',handle:'#dd9944'}};
  const build=(change={})=>surveyedStreet({details:{roof:{place:'pier',model}},rotundas:{schema:1,sites:[{...site,...change}]}});
  expect(build().art.rotundas?.sites[0].foot.count).toBe(16);
  expect(()=>build({outline:outline.slice(0,12)})).toThrow(/surveyed ring/);
  expect(()=>build({sourceHeight:7})).toThrow(/rotunda profile/);
  expect(()=>build({sign:{...site.sign,text:' '}})).toThrow(/rotunda sign/);
});

test('wall finishes pay for every layer and stay with their surveyed owner',()=>{
  const {region,map,home,pier}=sample();
  const site={outline:[[0,0],[3,0],[3,3],[0,3]],sourceHeight:4,
    center:{x:1,z:1},angle:0,paint:{wall:'#ddeeff'}};
  const model={bounds:[-1,0,-1,1,3,1],budget:512,slots:['wall'],parts:[
    {kind:'block',a:[-1,0,-1],b:[1,3,1],color:'wall'}]};
  const build=(sites:unknown[],n=1)=>compileCity(region,'sample',{...map,art:{
    details:{shell:{place:pier.id,model}},walls:{schema:1,groups:[
      {sites,layers:Array(n).fill({id:'shell',y:0})}]}}},[home,pier]);
  expect(build([site]).art.walls?.groups[0].sites[0].steps).toEqual([300,0,0,300,-300,0]);
  expect(()=>build([site,site])).toThrow(/Duplicate wall/);
  expect(()=>build([{...site,center:{x:8,z:1}}])).toThrow(/outside survey/);
  expect(()=>build([{...site,paint:{}}])).toThrow(/paint/);
  expect(()=>build([site],9)).toThrow(/budget/);
});

test('assembly and sector rejoin require the complete pinned local inputs', async () => {
  const {region, map, home, pier} = sample();
  function street(magic: string, counts: object, payload = 0) {
    const header = JSON.stringify({frame:map.grid.frame,origin:[map.grid.x,map.grid.z],
      axes:'east,south',units:'cm',sha256:map.packs.roads.sha256,...counts});
    const bytes = Buffer.alloc(8+header.length+payload);
    bytes.write(magic); bytes.writeUInt32LE(header.length,4); bytes.write(header,8);
    return bytes;
  }
  mkdirSync('.cache', {recursive:true});
  const root = mkdtempSync('.cache/city-'), dir = join(root, 'districts/sample');
  try {
    mkdirSync(dir, {recursive:true});
    writeFileSync(join(root, 'region.json'), JSON.stringify(region));
    writeFileSync(join(dir, 'places.json'), JSON.stringify([home,pier]));
    function pack(name: string, bytes: Buffer) {
      writeFileSync(join(root,name+'.bin'),bytes);
      return {bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
    }
    const packs = {roads:pack('roads',street('SGR1',{ways:0,refs:0,nodes:0})),detail:pack('detail',Buffer.from('map')),
      context:pack('context',street('SGC2',{features:0,points:0,trees:1,towers:[]},19))};
    const activities:Activities={schema:1,frame:map.grid.frame,walk:map.walkFrame,
      nets:[{id:'pier-net',name:'Pier court',x:36,z:18,angle:-.5,height:2.5,span:9}]};
    writeFileSync(join(dir,'activities.json'),JSON.stringify(activities));
    writeFileSync(join(dir,'city.json'),JSON.stringify({...map,packs,art:{activities:'activities.json'},areas:{pier:['art.facades','art.activities']}}));
    const run = workspace(root), output = join(root, 'selection');
    expect(run.assemble('sample', root, output).key).toBe('sample');
    const {buildDraft} = await import('../src/browser.ts');
    const draft = await buildDraft(path => readFileSync(join(root, path)), 'sample', 'city');
    expect(readFileSync(join(output, 'city.json')).equals(draft.data)).toBe(true);
    const city = run.city('sample');
    expect(city.art.activities).toEqual(activities);
    expect(draft.data).toEqual(cityPackage(city));
    if (draft.kind !== 'city') throw Error('Expected a city draft');
    for (const [key, part] of areaParts(city)) {
      expect(draft.areas.get(key)).toEqual({sha256:createHash('sha256').update(part).digest('hex'), bytes:part.length});
    }
    expect(() => run.assemble('sample', root, output)).toThrow(/fresh/);
    const candidate = join(root,'candidate'), copy = join(root,'copy');
    run.sectors('sample',root,candidate);
    writeFileSync(join(root, 'roads.bin'), 'new');
    expect(() => run.assemble('sample', root, join(root,'changed'))).toThrow(/geography/);
    await run.rejoin('sample',candidate,copy);
    for (const name of ['city.json','roads.bin','context.bin','detail.bin'])
      expect(readFileSync(join(copy,name))).toEqual(readFileSync(join(output,name)));

    // A corrupt leaf must fail even though the full reader only needs the packs.
    const {index} = JSON.parse(readFileSync(join(candidate,'sectors.json'),'utf8'));
    const {sectors} = JSON.parse(readFileSync(join(candidate,'objects',index.sha256),'utf8'));
    const leaf = sectors[0][1], path = join(candidate,'objects',leaf.sha256), original = readFileSync(path);
    writeFileSync(path,Buffer.alloc(leaf.bytes));
    const retry = join(root,'retry');
    await expect(run.rejoin('sample',candidate,retry)).rejects.toThrow(/sector object/);
    writeFileSync(path,original);
    await run.rejoin('sample',candidate,retry);
    // Site folders organize source only. Never escape the district through
    // an intermediate directory or the final file.
    const art = join(dir,'art');
    mkdirSync(art);
    writeFileSync(join(art,'models.json'),'{}');
    symlinkSync('art',join(dir,'link'),'dir');
    symlinkSync('models.json',join(art,'alias.json'));
    function withDetails(details:unknown) {
      writeFileSync(join(dir,'city.json'),JSON.stringify({...map,packs,art:{details}}));
      return run.city('sample');
    }
    expect(withDetails('art/models.json')).toEqual(withDetails({}));
    for (const name of ['../models.json','art/../models.json','art/nested/models.json'])
      expect(()=>withDetails(name)).toThrow(/expected file\.json/);
    for (const name of ['link/models.json','art/alias.json'])
      expect(()=>withDetails(name)).toThrow(/expected local UTF-8 JSON/);

    const family=join(root,'library','row');
    mkdirSync(family,{recursive:true});
    const panel={bounds:[-1,0,-1,1,2,1],budget:8,parts:[
      {kind:'block',a:[-1,0,-1],b:[1,2,1],color:'#2288ff'}]};
    writeFileSync(join(family,'panel.json'),JSON.stringify(panel));
    symlinkSync('row',join(root,'library','link'),'dir');
    symlinkSync('panel.json',join(family,'alias.json'));
    const display=(model:unknown)=>withDetails({panel:{place:home.id,model,
      instances:[{x:0,y:0,z:0,angle:0,range:80}]}});
    expect(display('library/row/panel.json')).toEqual(display(panel));
    expect(()=>display('library/../panel.json')).toThrow(/Expected library/);
    for(const name of ['library/link/panel.json','library/row/alias.json'])
      expect(()=>display(name)).toThrow(/expected local UTF-8 JSON/);

    packs.roads = pack('roads',Buffer.from('map'));
    writeFileSync(join(dir,'city.json'),JSON.stringify({...map,packs}));
    expect(() => run.sectors('sample',root,join(root,'invalid'))).toThrow(/SGR1/);
  } finally { rmSync(root, {recursive:true, force:true}); }
});
