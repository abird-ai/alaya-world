import {z} from 'zod';
import {size,visibility} from './shapes.ts';

// Presentation dimensions, not contact, camera or navigation authority.
const tube=size.max(.5),unit=size.lt(1),span=size.max(32),count=z.int().min(1).max(64);
const offset=z.number().min(-32).max(32);
const pair=z.tuple([offset,offset]),triple=z.tuple([offset,offset,offset]);
const levels=z.array(span).min(1).max(12).refine(a=>a.every((h,i)=>!i||h>a[i-1]));

const station=z.number().min(0).max(80);
const corner=z.tuple([span,station,span]);
const sections=z.array(z.tuple([station,span,z.number().min(0).max(5)])).min(2).max(32)
  .refine(a=>a.every(([t,,r],i)=>(!i||t>a[i-1][0])&&(r>0||i===a.length-1)));

// Stern to bow: station, half-beam, height above water. Only tips may close.
const hull=z.array(z.tuple([offset.min(-9).max(9),z.number().min(0).max(3),span.max(3)])).min(3).max(24)
  .refine(a=>a.every(([s,b],i)=>(!i||s>a[i-1]![0])&&(b>0||!i||i===a.length-1)));

export const estuaryDrawings = z.strictObject({
  coach:z.strictObject({
    vents:count.max(16),spacing:tube,slit:tube,width:span,stripe:tube,rail:tube,
    windows:count.min(5).max(10),first:span,pitch:span,glass:span,height:span,post:span,sill:span,
    louvers:count.max(12),step:tube,slat:tube,headlight:span,lamp:tube,tail:span,plate:span,
    grille:count.max(10),gap:tube,grilleWidth:span,
  }).refine(d=>
    d.slit<d.spacing&&d.spacing*(d.vents-1)<4&&d.width<1.89&&d.stripe<.1&&d.rail<.08&&
    d.first+d.glass/2<5.56&&d.first-(d.windows-1)*d.pitch-d.glass/2>-5.56&&d.glass<d.pitch&&
    d.height>1.11&&d.height<1.5&&d.post+.02<d.glass/2&&d.sill<=d.glass&&d.slat<d.step&&
    (d.louvers-1)*d.step<.5&&d.headlight>.6&&d.headlight<.98&&d.lamp<.42&&d.tail>.7&&d.tail<1.08&&
    d.plate<1&&d.gap>.025&&(d.grille-1)*d.gap<.33&&d.grilleWidth<2.3,'Invalid coach profile'),
  regatta:z.strictObject({
    dinghy:hull,dragon:hull,mast:span.max(8),jib:span,main:span,foreHeight:span,mainHeight:span,
    rows:count.max(12),first:span,pitch:span.min(.6),wake:count.max(24),spread:span.max(5),
  }).refine(d=>d.dinghy.length>0&&d.dragon.length>0&&
    d.dinghy[0]![0]<=-1.96&&d.dinghy.at(-1)![0]>=2.28&&d.dragon[0]![0]<=-5&&
    d.dragon.at(-1)![0]>=5.24&&d.jib<1.74&&d.main<2.5&&d.foreHeight+.61<d.mast&&d.mainHeight+1.22<d.mast&&
    d.first<4.3&&d.first-(d.rows-1)*d.pitch>-4.5,'Invalid regatta profile'),
  launch:z.strictObject({
    hull,fenders:z.array(offset).max(12),bays:count.max(12),cabin:offset,pitch:span,halfWidth:span,opening:span,
    awning:offset,rib:span,eave:span,ridge:span,wake:count.max(16),spread:tube,
  }).refine(d=>{
    if(!d.hull.length)return false;
    const stern=d.hull[0]![0],bow=d.hull.at(-1)![0];
    return stern<=d.awning&&d.awning<d.cabin&&d.cabin+d.pitch*d.bays<=d.awning+d.rib*d.bays&&
      d.awning+d.rib*d.bays<=bow&&d.fenders.every(z=>z>stern&&z<bow)&&d.opening>.14&&d.opening<d.pitch&&
      1.6<d.halfWidth&&d.halfWidth<d.eave&&d.eave<2.31&&2.68<d.ridge&&d.ridge<=4;
  },'Invalid launch profile'),
  estate:z.strictObject({
    ledge:tube,stripe:tube,infill:unit,pitch:tube,pane:tube,glazing:span,frame:span,sign:span,height:span,
    digit:span,screen:tube.lt(.5),border:tube.lt(.5),sill:tube,lintel:tube,dark:unit,slat:unit,shade:unit,
    ribbon:tube,apron:span,inlay:span,step:span.min(.5),joint:tube,width:span,bed:span,cap:span,
    plants:count.max(24),radius:span,leaf:tube,bloom:tube,
  }).refine(d=>
    d.pane<d.pitch&&2*d.pitch+d.pane<d.infill&&d.glazing<2.88&&d.sign<d.frame&&d.frame<5&&d.height<2.24&&
    d.digit+.4<d.sign/2&&d.border<d.screen&&d.sill*2.6+d.lintel<2.6&&d.inlay<2&&d.width<4&&
    d.joint<d.step&&d.bed<d.cap&&d.cap<4&&d.radius+d.leaf<=d.bed/2&&d.bloom<d.leaf,'Invalid estate profile'),
  promontoryWalk:z.strictObject({
    pitch:span.min(.3),tint:unit,variation:tube,joint:tube,seam:tube,lid:tube,lip:tube,stripe:tube,leg:tube,
    slat:tube,spacing:tube,rise:tube,back:tube,interval:span.min(1),low:tube,middle:span,high:span,
    grip:span,hand:tube,bar:tube,post:tube,cap:tube,edge:tube,bed:span,width:span,
  }).refine(d=>
    d.seam<d.joint&&d.lid<=.44&&d.stripe<d.lip&&d.slat<d.spacing&&3*d.spacing+d.slat<=.64&&
    d.back<d.rise&&2*d.rise+d.back<=.4&&d.low<d.middle&&d.middle<d.high&&d.high<1&&1<d.grip&&d.grip<1.14&&
    d.bar<d.hand&&d.post<d.cap&&d.cap<=.4&&d.bed<8.6&&d.width<3.2,'Invalid promontoryWalk profile'),
  summit:z.strictObject({
    hedge:span.min(.5),height:span,depth:tube,post:span.min(1),rail:tube,wire:tube,spring:span,point:span,
    lintel:span,curve:span,finial:tube,panels:count.min(8),cap:span,trim:tube,wing:size.max(80),
    eave:size.max(80),span:span,ridge:size.max(80),roof:span,pitch:span,baluster:tube,circle:span,
    column:tube,rings:count.min(4).max(24),dome:span,rise:span,range:visibility,setback:tube.max(.17),
    taper:tube.max(.12),base:span,tower:span,batter:tube,pole:tube,brace:tube,gallery:span,railRadius:span,
    glass:span,spire:span,mast:span,yard:tube,stay:tube,rope:tube,flags:span,
  }).refine(d=>
    d.wire<d.rail&&d.panels%2===0&&d.spring>=2.65&&d.spring+d.point<5.1&&d.lintel>=2.94&&d.lintel+d.curve<6.2&&
    d.ridge<d.wing&&d.wing<d.eave&&12*d.pitch<d.wing&&d.roof>12.71&&d.circle<d.dome&&d.dome<=2.63&&
    d.brace<d.pole&&d.tower<d.glass&&d.glass<d.railRadius&&d.railRadius<d.gallery&&d.gallery<d.base&&
    d.spire>13.45&&d.mast>=21.8&&d.rope<d.stay&&d.stay<d.yard,'Invalid summit profile'),
  tunnel:z.strictObject({
    detail:visibility,vines:count.max(8),rise:span,variation:tube,reach:span,root:tube,links:count.max(24),
    sway:tube,stem:tube,rail:tube,scale:span,fork:span,height:span,trunk:tube,branches:count.max(12),
    branch:tube,twigs:count.max(10),spread:span,twig:tube,leaves:count.max(24),crown:span,
  }).refine(d=>
    d.stem<d.root&&d.twig<d.branch&&d.branch<d.trunk&&d.height>3.12&&d.height<9&&d.crown<d.spread,'Invalid tunnel profile'),
  symphony:z.strictObject({
    foot:span,columns:span,eave:span,finial:tube,post:tube,collar:tube,lattice:count.max(32),slat:tube,
    balusters:count.max(32),bar:tube,rib:tube,hip:span,angle:span.max(1.56),width:span,flare:span,back:span,
    depth:span,bow:span,rise:span,pitch:span,lip:span,arch:span,panels:count.min(8),brace:tube,rim:tube,
    speaker:span,radius:tube,spacing:tube,fall:span,wave:tube,segments:count.min(4).max(16),stream:tube,
    variation:tube,apron:span,inset:tube,
  }).refine(d=>
    d.columns<d.foot&&d.foot<d.hip&&d.hip<d.eave&&d.slat<d.post&&d.post<d.collar&&d.panels%4===0&&
    d.brace<d.rim&&d.fall>d.wave&&d.variation<d.stream,'Invalid symphony profile'),
  orchids:z.strictObject({
    range:visibility,wide:span,thin:tube,span:span,detail:span,tip:unit,lean:tube,stem:tube,turn:span,
    radius:tube,taper:tube,leaf:span,stalk:tube,post:tube,near:span,sections:count.min(6),rib:tube,
    foliage:span,wire:tube,blossom:tube,body:span,width:tube,vertebrae:count.min(5),rise:span,neck:tube,
    bill:tube,eye:tube,
  }).refine(d=>
    d.thin<d.wide&&d.span<d.tip&&d.detail<=d.near&&d.near<d.range&&4*d.taper<d.radius&&
    d.wire<d.rib&&d.width<d.body&&d.eye<d.bill&&d.bill<d.neck,'Invalid orchids profile'),
  bandstandRoof:z.strictObject({
    tiers:z.array(z.tuple([span,span])).min(2).max(16),
  }).refine(({tiers:t})=>t[0][0]<=6.9&&t[0][1]>3.64&&t.at(-1)![1]<10&&
    t.every(([r,h],i)=>!i||r<t[i-1][0]&&h>t[i-1][1]),'Invalid bandstand roof'),
  pavilion:z.strictObject({
    range:visibility,pitch:span.min(.5),detail:visibility,reeds:count.max(12),spread:tube,reed:span,
    sway:tube,stem:tube,tip:span,head:tube,bandstand:visibility,column:tube,beam:tube,brace:tube,rib:tube,
    finial:span,leaf:tube,petal:tube,sides:count.min(8),length:span,beamWidth:tube,hull:unit,seat:tube,
    shaft:tube,blade:tube,launch:visibility,plank:tube.min(.12),width:tube,yaw:offset,bay:span.min(1),
    roof:span,rack:tube,
  }).refine(d=>
    d.detail<=d.range&&d.reed>d.sway&&d.reed<d.tip&&d.stem<d.head&&d.column<.24&&d.width<d.plank&&
    d.beamWidth<d.length&&d.seat<d.hull&&d.shaft<d.blade&&d.roof>3.64,'Invalid pavilion profile'),
  spillway:z.strictObject({
    range:visibility,spacing:span.min(1),post:span,radius:tube,interval:count,low:tube,mid:span,high:span,
    rail:tube,joint:span.min(1),seam:tube,row:span,amplitude:span,slat:tube,back:tube,wall:span,left:tube,
    right:unit,column:tube,eave:span,hip:span,ridge:span,cupola:span,cap:span,spire:span,
  }).refine(d=>
    d.low<d.mid&&d.mid<d.high&&d.high<=d.post&&d.post<=1.2&&d.rail<d.radius&&d.row>d.amplitude&&
    d.left<d.right&&d.hip<d.wall&&d.wall<d.eave&&5.05<d.ridge&&d.ridge<d.cupola&&d.cupola<d.cap&&d.cap<d.spire,'Invalid spillway profile'),
  fairway:z.strictObject({
    range:visibility,bank:tube,pit:tube,marker:tube,radius:tube,band:span,pole:tube,skew:tube,reach:span,
    low:span,tip:span,point:span,top:span,post:span,thickness:tube,line:tube,rope:tube,
  }).refine(d=>
    d.bank<d.pit&&d.low<d.tip&&d.tip<d.point&&d.point<d.top&&Math.abs(5*d.band-d.top)<.001&&
    d.line<d.post&&d.rope<d.thickness,'Invalid fairway profile'),
  shelter:z.strictObject({
    pitch:tube.min(.2),rib:tube,lamp:tube,rail:tube,repeat:span.min(.3),strip:span,trim:tube,height:span,
    band:tube,
  }).refine(d=>
    d.rib<d.pitch&&d.strip<d.repeat&&d.band<d.height,'Invalid shelter profile'),
  retail:z.strictObject({
    range:visibility,pitch:span.min(2),depth:tube,width:tube,interval:count,drop:span,reach:span,neck:tube,
    radius:tube,half:tube,top:span,rows:count.max(8),base:span,storey:span,wave:span,frequency:tube,
    phase:span,scale:span.gt(1).max(1.1),band:span,edge:tube,
  }).refine(d=>
    d.neck<d.radius&&d.half<d.top&&d.top<d.drop&&d.edge<d.band&&d.wave<d.base,'Invalid retail profile'),
  station:z.strictObject({
    warning:span,pitch:tube,stripe:tube,spacing:tube.min(.2),offset:tube,fold:tube,beds:span.min(.3),
    leaf:span,flower:tube,frame:tube,height:span,screen:tube,panel:span,lines:count.max(6),line:tube,
    gap:tube,tiles:count.max(24),lamp:span,width:tube,rail:tube,stay:tube,light:tube,
  }).refine(d=>
    d.stripe<d.pitch&&d.fold<d.spacing&&d.frame>d.screen&&d.height>d.panel&&d.line<d.gap&&d.stay<d.rail,'Invalid station profile'),
  hawker:z.strictObject({
    shade:tube,cord:tube,collar:tube,lamp:tube,shop:span,board:span,plants:span.min(.3),leaf:span,
    stall:span,post:tube,awning:span,detail:visibility,pitch:span.min(1),span:span,glass:span,rib:tube,
    hip:tube.lt(.5),ridge:tube,vent:span,top:span,rise:span,
  }).refine(d=>
    d.cord<d.collar&&d.collar<d.shade&&d.shop>d.stall&&d.glass>.23&&d.glass<d.span&&3.41<d.vent&&d.vent<d.top,'Invalid hawker profile'),
  parkDetails:z.strictObject({
    jetty:visibility,pitch:span.min(1),lower:tube,middle:span,rail:span,bar:tube,post:tube,foot:tube,
    slab:span.min(1),seam:tube,fishing:visibility,rod:tube,line:tube,leg:tube,slat:tube,floor:span,
    roof:span,brace:tube,eave:span,hip:span,cap:span,shade:span,panels:count.min(6),hem:span,peak:span,
    pad:span,inlay:span,top:span,slide:span,sides:count.min(6).max(20),sections:count.min(6).max(32),
    sign:tube,detail:visibility,mulch:span,flowers:count.max(24),bush:span,
  }).refine(d=>
    d.lower<d.middle&&d.middle<d.rail&&d.rail<=1.2&&d.seam<d.slab&&d.line<d.rod&&3.6<d.floor&&d.floor<d.roof&&
    d.eave<d.hip&&d.hip<d.cap&&d.hem<d.peak&&d.inlay<d.pad,'Invalid parkDetails profile'),
  strand:z.strictObject({
    range:visibility,surf:visibility,foam:unit,shells:visibility,shell:unit,rocks:visibility,height:span,
    rise:span,side:unit,depth:tube,mast:span,stern:span,bow:span,beam:span,heightOfMast:span,pole:tube,
    jib:span,peak:span,tanker:unit,scale:span,variation:span,course:span,freighter:span,width:span,
    hold:span,tiers:count.max(6),box:span,spacing:span,lamp:tube,
  }).refine(d=>
    d.shells<d.surf&&d.surf<d.range&&d.mast<d.bow&&d.beam<d.stern&&d.jib<d.peak&&d.peak<d.heightOfMast&&
    d.scale+d.variation<=2&&d.hold<d.width,'Invalid strand profile'),
  terminal:z.strictObject({
    shaft:span,flute:visibility,rod:tube,brace:tube,lip:span,band:span,rings:count.min(6),radius:span,
    center:visibility,gold:count,lawn:span,inlay:tube,mullions:span.min(2),post:tube,pitch:span.min(2),
    drop:span,wing:span,rise:span,queue:span.min(1),pole:tube,belt:tube,monitor:tube,planting:span,
  }).refine(d=>
    d.gold<d.rings&&d.radius<d.shaft&&d.shaft<d.lawn&&d.band<10&&d.rise<d.drop&&2*d.wing<d.pitch,'Invalid terminal profile'),
  atriumDetails:z.union([z.strictObject({schema:z.literal(4),chance:unit,flower:tube}),
    z.strictObject({schema:z.literal(3),
    chance:unit,flower:tube,track:span,steel:tube,strut:tube,
  }),z.strictObject({schema:z.literal(2),
    spray:tube,chance:unit,flower:tube,track:span,steel:tube,strut:tube,
  }),z.strictObject({
    brace:tube,cross:tube,soffit:span,depth:span,base:tube,rail:span,grip:tube,post:span,rod:tube,
    spray:tube,chance:unit,flower:tube,track:span,steel:tube,strut:tube,
  }).refine(d=>
    d.soffit<=d.depth&&d.base<d.post&&d.post<=d.rail&&d.rail<=1.2&&d.grip<d.base&&d.rod<d.grip,'Invalid atriumDetails profile')]),
  airside:z.strictObject({
    joint:tube,slab:span.min(3),stand:visibility,belly:unit,upper:unit,windows:span.min(.5),width:span,
    stripe:tube,engine:span,blades:count.min(8),twist:tube,blade:tube,roof:span,base:span,hub:span,
    post:span,
  }).refine(d=>
    d.belly<d.upper&&d.width<d.windows&&d.base<d.roof&&d.post<d.hub,'Invalid airside profile'),
  airframe:z.strictObject({
    body:sections,nacelle:sections,
    panels:z.array(z.strictObject({slot:z.enum(['alloy','enamel','tint','gold']),corners:z.array(corner).length(4)})).min(1).max(16),
  }),
  escalator:z.strictObject({
    glass:span,top:span,rail:tube,tread:span,nosing:tube,edge:span,belt:tube,height:span,light:tube,
    depth:span,plant:span,trunk:tube,crown:span,
  }).refine(d=>
    d.tread<d.edge&&d.edge<=2&&d.glass<d.height&&d.height<=d.top&&d.top<=1.2&&d.light<d.belt,'Invalid escalator profile'),
  rainOculus:z.strictObject({
    door:span,transom:span,lip:unit,drain:tube,glass:span,top:span,post:tube,spoke:tube,inlet:tube,
    axis:tube,base:tube,depth:tube,curve:span,opening:unit,
  }).refine(d=>
    d.inlet<d.drain&&d.drain<d.lip&&d.glass<d.top&&d.spoke<d.post&&d.door+d.transom<=5.2,'Invalid rainOculus profile'),
  lobby:z.strictObject({
    basin:span,pool:span,inlay:span,centre:span,angle:tube,arc:tube,seat:span,back:span,pot:span,palm:span,
    trunk:tube,fronds:count.max(20),length:span,repeat:span.min(.5),soffit:tube,taper:tube,
  }).refine(d=>
    d.centre<d.inlay&&d.inlay<d.pool&&d.pool<d.basin&&d.basin<d.seat&&d.seat<d.back&&d.pot>d.trunk&&d.palm>4,'Invalid lobby profile'),
  canalDetails:z.strictObject({
    height:span,pitch:span.min(1),post:tube,cell:tube.min(.25),row:span,step:span,crown:span,beam:tube,
    hanger:tube,ceiling:span,shift:tube,base:offset,curve:tube,wave:span,wire:tube,drop:tube,variation:tube,
  }).refine(d=>
    d.height<=1.2&&d.step>d.shift&&d.ceiling>d.crown&&d.crown>=10&&d.base+32*d.curve+d.wave<d.crown&&
    d.variation<d.drop&&d.wire<d.hanger&&d.hanger<d.beam,'Invalid canalDetails profile'),
  balcony:z.strictObject({
    glass:span,outside:span,top:span,shoe:span,pitch:span.min(1),post:tube,collar:tube,shade:tube,tip:tube,
    wire:tube,drop:span,lip:tube,
  }).refine(d=>
    4.5<d.glass&&d.glass<d.outside&&1.02<d.shoe&&d.shoe<d.top&&d.top<=1.2&&
    d.wire<d.collar&&Math.max(d.tip,d.collar)<d.shade&&d.lip<d.drop,'Invalid balcony profile'),
  mallFront:z.strictObject({
    recess:span,cornice:span,lip:span,blades:count.max(10),pitch:span,offset:span,blade:tube,grip:tube,
    piping:tube,
  }).refine(d=>
    d.blade<d.pitch&&d.offset<d.recess&&d.recess<d.cornice,'Invalid mallFront profile'),
  pathTrim:z.strictObject({
    inset:tube,edge:tube,stripe:tube,verge:tube,root:tube,detail:visibility,joint:tube,timber:span,
    rail:tube,cap:tube,steel:span,bar:tube,grip:tube,post:tube,
  }).refine(d=>
    d.inset<d.edge&&d.rail<d.cap&&d.bar<d.grip&&d.timber>.53&&d.timber<=1.09&&d.steel>.9&&d.steel<=1.08,'Invalid pathTrim profile'),
  approach:z.strictObject({
    base:tube,depth:span,rail:tube,post:tube,height:span,
  }).refine(d=>
    d.base<d.depth&&d.rail<d.post&&d.height<=1.2,'Invalid approach profile'),
  shoreDetails:z.strictObject({
    range:visibility,coping:tube,detail:visibility,toe:span,radius:span,crown:unit,height:tube,pad:span,
    depth:span,eave:span,half:span,ridge:span,tip:span,rib:tube,high:span,low:span,flowers:visibility,
    foliage:span,stem:tube,petal:tube,
  }).refine(d=>
    d.detail<=d.range&&d.radius>.14&&d.height>.072&&d.eave<=4.32&&d.half<=2.73&&d.ridge<d.eave&&
    d.eave<d.pad&&d.half<d.depth&&4.37<d.tip&&d.tip<=4.76&&3.38<d.low&&d.low<d.high&&d.high<=4.22,'Invalid shoreDetails profile'),
  forecourt:z.strictObject({
    range:visibility,bed:span,curb:span,coping:tube,soil:tube,detail:visibility,shrubs:count.max(18),
    radius:span,spread:tube,tip:tube,height:span,
  }).refine(d=>
    d.detail<=d.range&&d.bed<d.curb&&d.soil<d.coping&&d.coping<d.height&&d.tip<d.spread&&d.radius+d.spread<1.24,'Invalid forecourt profile'),
  deckDetails:z.strictObject({
    range:visibility,length:span.min(.5),width:span.min(.5),edge:tube,pitch:span.min(1),lamp:span,
    detail:visibility,frame:tube,segments:count.min(8),spacing:tube,splay:tube,axis:span,slat:tube,
    back:tube,potted:tube,base:tube,stem:tube,shade:tube,glow:span,rim:span,cap:span,pennant:span,
    brace:tube,bottom:span,top:span,stripes:count.max(8),stripe:tube,
  }).refine(d=>
    d.detail<=d.range&&d.lamp<d.pitch&&d.stem<d.base&&d.base<d.shade&&d.glow>4.1&&d.glow<d.rim&&d.rim<d.cap&&
    d.bottom<2.53&&2.82+(d.stripes-1)*d.stripe<d.top&&d.top<3.84,'Invalid deckDetails profile'),
  seawall:z.strictObject({
    lawn:z.strictObject({range:visibility,edge:unit,paving:offset,fringe:offset,level:offset}),
    board:z.strictObject({range:visibility,post:tube,left:offset,right:offset,depth:tube,face:tube,base:span,top:span,inset:tube}),
    wall:z.strictObject({range:visibility,depth:span,height:offset,lines:z.array(offset).length(4),joint:span.min(.5),
      width:tube,steps:count.max(8),first:span,tread:span,rise:span,lip:span}),
    mast:z.strictObject({foot:tube,top:tube,offset:offset,span:span,reach:offset,shade:pair,width:pair,brace:tube,
      stay:tube,buoy:count,marker:tube}),
    trees:z.strictObject({range:visibility,detail:visibility,patch:visibility,flowers:visibility,
      scale:z.tuple([span,span,span]),mulch:span,roots:count.max(12)}),
    bed:z.strictObject({cap:pair,lip:pair,soil:pair,half:count.max(10),pitch:span,border:span,offset:span}),
  }).refine(({lawn:l,board:b,wall:w,mast:m,trees:t,bed:p})=>
    l.paving<l.fringe&&l.fringe<l.level&&l.level<0&&b.left<b.right&&b.face>b.depth&&b.base+2*b.inset<b.top&&
    w.lines.every((x,i,v)=>x<0&&(!i||x<v[i-1]))&&w.width<w.joint&&w.rise<=w.lip&&
    m.top<m.foot&&m.shade[1]<m.reach&&m.reach<m.shade[0]&&m.width.every(x=>x>0)&&
    Math.max(t.patch,t.flowers)<=t.detail&&t.detail<=t.range&&
    p.cap.every((x,i)=>x>p.lip[i]&&p.lip[i]>p.soil[i]&&p.soil[i]>0)&&p.half*p.pitch<p.soil[0]&&
    p.half*p.border<p.lip[0]&&p.offset<p.lip[1],'Invalid seawall, sign or planting profile'),
  boardwalk:z.strictObject({
    rail:z.strictObject({low:unit,post:span,radius:tube,levels,wire:tube,height:span,depth:tube,width:tube}),
    reflector:z.strictObject({every:count,width:tube,low:span,high:span}),
    apron:z.strictObject({south:offset,east:offset,step:unit,wall:span,curb:unit}),
    tiles:z.strictObject({min:span,range:visibility,buoy:span,start:span,pitch:span.min(1),length:span,width:span,
      lightEvery:count,light:span,edge:pair}),
    timber:z.strictObject({border:tube,inner:tube,depth:span,range:visibility,light:span,first:span,post:triple}),
    buoy:z.strictObject({height:span,radius:tube,hole:tube,outer:tube,inner:tube,segments:count.min(8),repeat:count,stripe:count}),
  }).refine(({rail:r,reflector:m,apron:a,tiles:t,timber:b,buoy:q})=>
    r.low<r.levels[0]&&r.levels.at(-1)!<r.post&&r.post<=r.height&&r.height<=1.13&&
    m.low<m.high&&m.high<=r.post&&a.step<a.curb&&a.east<0&&a.south<0&&
    t.buoy<t.min&&t.length<t.pitch&&t.light<t.length&&t.width<t.edge[0]&&t.edge[0]<t.edge[1]&&
    b.inner<b.border&&b.post[0]<b.post[1]&&b.post[1]<0&&b.post[2]>0&&
    q.hole<q.radius&&q.inner<q.outer&&q.segments%q.repeat===0&&q.stripe<q.repeat,
    'Invalid boardwalk rail, marker or life ring'),
});

const monuments=z.strictObject({
    steeple:span,spire:visibility,cross:visibility,
    stadium:span,pole:span,lamp:tube,gallery:span,lantern:span,cap:span,column:span,inset:tube,soffit:span,
    ridge:span,rings:count.max(12),taper:tube,
});
const streetscape=monuments.extend({
    ray:span.min(.5),sky:span,hill:span,wave:span,sun:span,
    center:span,stripe:span.min(.3),reach:span,edge:span,
});
const gabled=z.strictObject({
    half:span,bar:tube,rise:span,fall:tube,pitch:span,pane:tube,post:tube,steps:count.max(12),tread:tube,
    riser:tube,turret:span,point:span,finial:span,
    ...streetscape.shape,
}).refine(d=>2*d.pane<d.pitch&&d.fall<d.rise&&d.turret<d.half&&d.point<d.finial,'Invalid gable profile');

// Preserve the key order of older compiled district drawings.
const arches={
  flare:span,rise:span,eave:tube,ridge:tube,base:span,column:tube,wire:tube,lift:tube,radius:tube,neck:tube,
};
const gateways={
  post:tube,height:span,rope:tube,width:unit,tip:span,axis:span,wheel:span,spoke:span,...arches,
};
const flowers=z.strictObject({shrub:span,spread:tube,bloom:tube});
const squares={step:span,shaft:span,bronze:tube,wing:span,flag:span,band:tube,...flowers.shape};
const square=z.strictObject(squares);
const festival=z.strictObject({...arches,...squares});
const legacyFestival=z.strictObject({...gateways,...squares});
const fitsBorder=(d:z.infer<typeof flowers>)=>d.spread+d.bloom<d.shrub;
const fitsSquare=(d:z.infer<typeof square>)=>d.bronze<d.shaft&&fitsBorder(d);
const fitsArch=(d:z.infer<typeof festival>)=>d.column<d.base&&d.neck<d.radius&&fitsSquare(d);
const fitsLegacy=(d:z.infer<typeof legacyFestival>)=>d.post<=.17&&d.height>d.tip&&d.wheel<d.spoke&&fitsArch(d);

const guard={width:tube,parapet:span,depth:span,pitch:span.min(1),post:tube,rail:span};
const plaza={
  ...guard,line:tube,inset:tube,sign:span,
  setback:span,bottom:tube,top:span,column:span,kerb:span,
};
const cafe={panes:count.min(12),glass:span,rim:span,radius:span,mullion:tube,bead:tube,jamb:span,awning:span,board:span,half:span};
const barriers={detail:visibility,base:tube,middle:span,high:span,spacing:span.min(1),panel:span};
const oldPlaza=z.strictObject({...plaza,...cafe,ledge:span.optional(),cap:span.optional(),
  joint:tube.optional(),viewer:tube.optional(),...barriers}).refine(d=>
  d.glass<d.rim&&d.bead<d.mullion&&d.half*2<d.board&&
  (d.ledge===undefined?d.cap===undefined&&d.joint===undefined&&d.viewer===undefined:
    d.cap!==undefined&&d.ledge<d.cap&&d.cap<=1&&d.joint!==undefined&&d.viewer!==undefined&&d.viewer<.26),'Invalid toll profile');

export const peninsulaDrawings = z.strictObject({
  festival:z.union([legacyFestival.refine(fitsLegacy),festival.refine(fitsArch),square.refine(fitsSquare),
    flowers.refine(fitsBorder)]).optional(),
  cableCar:z.strictObject({
    ...gateways,rail:tube,cabin:span,length:span,spacing:span,pole:tube,seat:span,roof:span,span:span,vent:span,
    cap:span,...squares,
  }).refine(d=>fitsLegacy(d)&&d.cabin<d.roof&&d.length<d.span&&d.vent<d.cap&&d.cap<d.roof&&
    4*d.spacing<d.span/2,'Invalid cableCar profile').optional(),
  victorians:z.union([monuments,streetscape,gabled]).refine(d=>
    d.spire>35&&d.cross>d.spire&&d.lamp<d.pole&&d.lantern<d.cap&&d.cap<d.gallery&&
    d.column<d.ridge&&d.taper*(d.rings-1)<.83&&
    (!('ray' in d)||d.center+d.sun<d.sky&&d.wave<d.hill&&d.edge<3.56),'Invalid victorians profile').optional(),
  toll:z.union([z.strictObject({...plaza,...barriers}),oldPlaza,z.strictObject({...guard,...barriers})]).refine(d=>
    d.parapet<d.depth&&(!('line' in d)||d.line<d.inset&&d.bottom<d.top&&d.column<d.kerb)&&
    d.base<d.middle&&d.middle<d.high&&d.high<=1.1&&d.panel<1.295,'Invalid toll profile'),
  viaduct:z.strictObject({
    depth:span,divider:tube,lip:span,chord:tube,diagonal:tube,upright:tube,curb:tube,span:span,cap:span,
    leg:span,brace:tube,hanger:tube,strut:tube,walk:span,joint:span,seam:tube,slab:span,edge:span,rail:tube,
    foot:tube,channel:tube,
  }).refine(d=>
    d.divider<d.curb&&d.diagonal<d.chord&&d.upright<d.chord&&d.leg<d.cap&&d.cap<d.span&&
    d.joint<d.walk&&d.rail<=.075&&d.channel<d.foot,'Invalid viaduct profile'),
  flotilla:z.strictObject({
    bow:span,stem:span,beam:span,transom:span,stern:span,keel:unit,deck:span,rail:span,cabin:span,
    glass:span,roof:span,mast:span,main:span,short:span,pole:tube,sail:span,jib:span,stay:tube,float:span,
    spacing:span,width:span,length:span,back:tube,shoulder:span,body:span,head:span,neck:tube,
  }).refine(d=>
    d.stem<d.beam&&d.transom<d.beam&&d.mast<d.bow&&d.deck<d.rail&&d.rail<d.cabin&&d.cabin<d.glass&&
    d.glass<d.roof&&d.short<d.jib&&d.jib<d.sail&&d.sail<d.main&&d.stay<d.pole&&d.back<d.width&&
    d.shoulder<d.length&&d.float<d.body&&d.body<d.head&&2*d.width<d.spacing,'Invalid flotilla profile').optional(),
  headlands:z.union([
    z.strictObject({skirt:span,foundation:span,bay:span.min(1),floor:span.min(1)}),
    z.strictObject({seam:tube,drop:tube,skirt:span,foundation:span,bay:span.min(1),floor:span.min(1),
      range:visibility,cut:tube}).refine(d=>d.seam<d.drop,'Invalid seam'),
  ]).refine(d=>d.foundation<d.skirt,'Invalid headlands profile').optional(),
});
