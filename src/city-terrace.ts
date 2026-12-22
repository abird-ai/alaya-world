import {z} from 'zod';
import {terrace,type Terrace} from '../packages/sdk/src/index.ts';
import {angle,color,foot,index,point,size} from './city-shapes.ts';
import {circle,compact,members} from './city-structures.ts';

const anchor = (count:number) => foot.extend({count:z.literal(count),first:index.max(count-1)});
const steps = z.int().min(2).max(32);
const rows = z.int().min(1).max(128);
const lobby = z.strictObject({sill:size,glass:size,top:size,rows}).refine(l=>l.glass<l.top,'Inverted lobby');
const rail = z.tuple([z.int().min(0).max(1),z.number().min(0).max(5),z.number().min(-20).max(20)]);
const strip = z.tuple([rail,rail,z.union([color,z.enum(['steel','pearl','aluminium'])])])
  .refine(([a,b])=>a.some((x,i)=>x!==b[i]),'Collapsed wall strip');
const trim = z.strictObject({
  lobby,
  balcony:z.strictObject({inset:size,depth:size,floor:color,edge:color}),
  belt:z.strictObject({offset:size,depth:size}),head:z.strictObject({offset:size,depth:size,color}),
});
const cladding = z.union([
  trim.extend({ends:z.array(strip).min(1).max(16),dividers:z.array(strip).max(16)}),
  trim.extend({return:z.strictObject({lip:size,width:size,glass:color,back:color}),
    divider:z.strictObject({reach:size,width:size,shade:color})}),
]);
const sides = z.int().min(3).max(32);
const pavilion = z.strictObject({radius:size.max(16),sides,fascia:size,rows});
const deck = z.strictObject({
  lawn:color,rail:z.strictObject({height:size,depth:size,color}),cap:z.strictObject({out:size,height:size,depth:size}),
  basin:z.strictObject({level:size,lip:size,depth:size,edge:color}),
  tree:z.strictObject({sides,height:size,swing:size,radius:size,spread:size,stagger:size.lt(.5),
    stem:z.tuple([size,size]),base:size,drop:size,bud:size,rise:size,bark:color,shade:color,leaves:z.tuple([color,color])}),
  room:z.strictObject({radius:size,sides,fascia:size,rows}),
}).refine(({tree:t,cap,rail,basin:b})=>t.height>t.swing+t.drop && t.radius>t.spread &&
  cap.height>rail.height && cap.height-cap.depth<=rail.height && b.lip>b.level && b.lip-b.depth<=b.level,
  'Invalid crown, railing or pool edge');
const museum = z.strictObject({
  radius:size,sides:z.int().min(10).max(96),waist:size,angle,heights:z.array(size.min(28)).length(10),
  steps,half:steps.max(12),outer:color,inner:color,light:color,edge:color,drum:lobby,
  stay:z.strictObject({inner:size,outer:size,sides,reach:size,lo:size,hi:size,color}),
  shell:z.strictObject({root:size,reach:size,flare:size,width:size,taper:size,cut:size,scallop:size,
    gain:size.max(1),lift:size,depth:size,rim:size,camber:size,curl:size}),
}).refine(m=>m.radius<m.waist && m.sides%m.heights.length===0 && m.drum.top<9 &&
  m.stay.reach>m.waist && m.shell.root<=m.waist,'Invalid radial gallery');
const layers = z.array(z.tuple([z.number(),z.number(),z.union([color,z.enum(['steel','pearl'])])])).max(16);
const section = z.strictObject({
  towers:z.array(z.strictObject({start:index,end:index,depth:size,bend:size,lobby:lobby.optional()})).length(3),
  height:size,roof:size,curve:size,crownDepth:size,roomWidth:size,storeys:index,group:index,belt:index,
  balcony:size,fin:size,bearing:size,lobbyInset:size,layers,
  lookouts:z.array(z.strictObject({point:index,height:size,room:pavilion.optional()})).max(16),
  pool:z.strictObject({first:index,last:index,outer:size,inner:size,water:color}),
  planting:z.strictObject({inset:size,runs:z.array(z.strictObject({first:index,last:index,pitch:size})).max(16)}),
});

type Paint = {pearl:number;steel:number;aluminium:number};
const mapped = {scale:1};
function base(m:ReturnType<typeof members>,l:z.output<typeof lobby>,p:Paint) {
  m.band(mapped,mapped,-l.sill,l.glass,p.steel,'crystal',l.rows);
  m.edge(mapped,l.top,l.top-l.glass,p.pearl);
}

// Paired rails carry the two glazed faces. Each return strip starts and
// ends at a rail plus an along-wall and a normal offset, in metres.
function wallStrips({fin}:Terrace,c:z.output<typeof cladding>,p:Paint) {
  if ('ends' in c) {
    const panel=([a,b,slot]:z.output<typeof strip>)=>({a,b,color:typeof slot==='string'?p[slot]:slot});
    return {ends:c.ends.map(panel),dividers:c.dividers.map(panel)};
  }
  // Retire this inventory when no supported source uses return/divider.
  const {return:r,divider:d}=c;
  const front=(z:number,x=0)=>[0,x,z],rear=(z:number)=>[1,0,z];
  return {ends:[
      {a:front(-r.lip),b:front(fin),color:p.pearl},
      {a:front(fin),b:rear(-fin),color:r.glass},
      {a:rear(-fin),b:rear(0),color:r.back},
      {a:front(-r.lip),b:front(-r.lip,r.width),color:p.pearl},
      {a:front(-r.lip,r.width),b:front(0,r.width),color:p.steel},
    ],
    dividers:[
      {a:front(0),b:front(-d.reach),color:d.shade},
      {a:front(-d.reach),b:front(-d.reach,d.width),color:p.aluminium},
    ]};
}
function walls(t:Terrace,c:z.output<typeof cladding>,p:Paint) {
  return {group:t.group,pitch:t.roomWidth,finish:'hotel',colors:[p.pearl,p.aluminium],
    ...wallStrips(t,c,p),balcony:{...c.balcony,reach:t.balcony},belt:{...c.belt,every:t.belt,color:p.aluminium},
    head:c.head,bearing:{height:t.bearing,color:p.steel}};
}

// The walk owns the geometry. These indices fix its orientation in the
// selected street pack, including the elevated ring that has no floor.
export const skypark = z.strictObject({
  palette:z.strictObject({pearl:color,steel:color,bronze:color,aluminium:color}),
  joins:z.tuple([anchor(6),anchor(5),anchor(8),anchor(35)]),terrace:section,cladding,deck,museum,
}).transform(({terrace:t,joins,palette,cladding:c,deck,museum},ctx) => {
  const model = terrace.safeParse({...t,count:joins[3].count,
    towers:t.towers.map(({lobby,...tower},i) => ({...tower,count:joins[i].count})),
    lookouts:t.lookouts.map(({point,height})=>({point,height})),
    layers:t.layers.map(([inset,lift,color]) => ({inset,lift,color:typeof color==='string' ? palette[color] : color})),
  });
  if (!model.success) {
    const issue = model.error.issues[0];
    ctx.addIssue({code:'custom',path:['terrace',...issue.path],message:issue.message});
    return z.NEVER;
  }
  const v=model.data,{lawn,rail,cap,room,tree,basin}=deck;
  if ('ends' in c && (![...c.ends,...c.dividers].every(([a,b])=>
      [a,b].every(([,x,z])=>x<=v.roomWidth&&Math.abs(z)<=v.fin)) ||
      !c.ends.some(([a,b])=>a[0]!==b[0]))) {
    ctx.addIssue({code:'custom',path:['cladding'],message:'Invalid return between tower rails'});
    return z.NEVER;
  }
  if (t.towers.some(tower=>(tower.lobby??c.lobby).top>=v.height) || v.roof+Math.max(cap.height,tree.height+tree.swing+tree.rise)>500 ||
      t.lookouts.some(l=>l.height<=(l.room??room).fascia)) {
    ctx.addIssue({code:'custom',message:'Invalid plinth or rooftop clearance'});
    return z.NEVER;
  }
  const towers = v.towers.map(({depth,bend,...tower},i)=>{
    const m=members(),{x,z,count}=joins[i];
    const lobby=t.towers[i].lobby??c.lobby;
    base(m,lobby,palette);m.slab(mapped,lobby.top,palette.aluminium);
    const rails=v.levels.map(({factor:f})=>[bend*(1-f),bend+v.crownDepth+(depth-bend-v.crownDepth)*f]);
    return {...tower,rails,plinth:m.model('plinth-'+i,{x,z},{x,z,count})};
  });
  const lookouts = t.lookouts.map(({point,height,room=deck.room},i)=>{
    const m=members(),center={x:0,z:0},r=circle(center,room.radius,room.sides),top=v.roof+height;
    m.band(r,r,v.roof,top-room.fascia,palette.steel,'crystal',room.rows);
    m.edge(r,top,room.fascia,palette.pearl);m.slab(r,top,palette.pearl);
    return {point,model:m.model('room-'+i,center)};
  });
  return {palette,joins,museum,terrace:{schema:2 as const,towers,height:v.height,roof:v.roof,count:v.count,
    levels:v.levels.map(l=>l.y),recess:v.lobbyInset,walls:walls(v,c,palette),layers:v.layers,lawn,
    edges:[{inset:0,y:v.roof+rail.height,depth:rail.depth,color:rail.color},
      {inset:-cap.out,y:v.roof+cap.height,depth:cap.depth,color:palette.pearl}],
    strip:{...v.pool,...basin},planting:{...v.planting,tree},lookouts}};
});

// Only the drum supplies a fixture. The support legs and cupped roof
// share its reviewed centre, not a second footprint or a walking level.
export function skyparkModels({museum:m,...art}:z.output<typeof skypark>,center:z.output<typeof point>) {
  const {radius,sides,stay:s,shell:r,heights,angle,steps}=m,kit=members(),height=9;
  base(kit,m.drum,art.palette);
  kit.band(mapped,circle(center,m.waist,sides),m.drum.top,height,art.palette.aluminium);
  for (let i=0;i<heights.length;i++) {
    const a=i*2*Math.PI/heights.length+angle;
    const ring=(d:number,w:number)=>circle({x:center.x+d*Math.cos(a),z:center.z+d*Math.sin(a)},w,s.sides);
    kit.band(ring(radius,s.inner),ring(s.reach,s.outer),s.lo,s.hi,s.color);
  }
  const spans=heights.map(h=>({reach:r.reach+(h-28)*r.flare-r.root,rise:h-height}));
  const sections=Array.from({length:steps+1},(_,j)=>{
    const t=j/steps,run=Math.sin(t*Math.PI/2);
    return {width:r.width-r.taper*t*t,run,ramp:t*t*r.gain,lift:r.lift*t,cut:r.cut*run,
      depth:r.depth*(1-t)+r.rim*t,scallop:r.scallop*run,camber:r.camber-r.curl*t};
  });
  kit.add({kind:'flutes',center,angle,radius:r.root,y:height,half:m.half,spans,sections,
    color:m.outer,tint:m.inner,light:m.light,edge:m.edge,trim:art.palette.pearl});
  const model=compact(kit.model('radial-gallery',center,{x:center.x+radius,z:center.z,count:sides}));
  return {...art,museum:{radius,sides,height,model}};
}
