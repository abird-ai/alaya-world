import {z} from 'zod';
import {color,footprint as foot,index,point,size,survey,visibility} from './city-shapes.ts';
import {members} from './city-structures.ts';
import {fronts} from './city-bay.ts';

const mapped = (n:number,max=n) => z.strictObject({outline:survey(n,max),sourceHeight:z.number().min(0).max(500)});
const raised = point.extend({y:size});
const steps = z.int().min(3).max(32);
export const pavilions = z.strictObject({
  sphere:mapped(20).extend({entry:index,base:size,rise:size,steps,glass:color,cap:color}),
  crystal:mapped(15).extend({entry:index,center:point,scale:size,bay:size,roof:color,
    crown:z.array(raised.extend({index})).length(6),tip:raised}),
  atrium:mapped(4).extend({inset:size,rise:size,pitch:size}),
  quays:z.array(mapped(3,64)).max(32),
  halls:z.array(mapped(3,64).extend({pairs:z.array(z.tuple([index,index])).min(2).max(64),height:size})).max(16),
  glasshouses:z.array(mapped(3,64).extend({cut:index,height:size,ribs:steps,bow:size,fan:size})).length(2),
  shelters:z.array(mapped(3,64)).max(32),
  vestibule:z.strictObject({half:size,height:size,canopy:size,light:color}),
  kiosk:z.strictObject({height:size,detail:visibility,pitch:size,radius:size,wall:color}),
  shelter:z.strictObject({height:size.min(5.42),projection:size,wall:color,roof:color}),
  vault:z.strictObject({rise:size,steps,pitch:size,wall:color}),
  arching:z.strictObject({detail:visibility,near:steps,far:steps,sill:size.min(.4),power:size,glass:color,rib:color}),
});

export function pavilionModels(data:z.output<typeof pavilions>,paint:Record<string,Record<string,unknown>>) {
  const front = fronts(paint),base = {scale:1};
  const {sphere:{outline:s,entry:a,sourceHeight:sh,...globe},crystal:{outline:c,entry:b,sourceHeight:ch,...lantern},
    atrium:{outline:r,sourceHeight:rh,...ridge},kiosk:{wall,...posts},shelter,vault,arching} = data;
  const entry = (at:number) => ({at,...data.vestibule});
  const shore = [
    front(s,'skypark',{kind:'globe',entry:entry(a),...globe},{sourceHeight:sh}),
    front(c,'skypark',{kind:'lantern',entry:entry(b),...lantern},{sourceHeight:ch}),
    front(r,'skypark',{kind:'ridge',base:rh,...ridge},{sourceHeight:rh}),
    ...data.halls.map(({outline,pairs,height,sourceHeight}) =>
      front(outline,'skypark',{kind:'vault',pairs,base:height,...vault},{sourceHeight,height:height+vault.rise})),
    ...data.quays.map(({outline,sourceHeight},i) => {
      const m = members(),h = posts.height;
      m.band(base,base,-.08,h-.3,wall,'crystal');m.edge(base,h+.04,.34,'steel');m.slab(base,h,'pearl');
      return front(outline,'skypark',{kind:'posts',...posts},{sourceHeight,model:m.model('quay-'+i,outline[0],foot(outline))});
    }),
  ];

  const park = [
    ...data.glasshouses.map(({outline,sourceHeight,...house}) => {
      const m = members();
      m.band(base,base,-.08,arching.sill-.32,0x698d91,'crystal');m.edge(base,arching.sill,.32,'pearl');
      return front(outline,'gardens',{kind:'glasshouse',...house,...arching},
        {sourceHeight,height:house.height,model:m.model('sill-'+house.cut,outline[0],foot(outline))});
    }),
    ...data.shelters.map(({outline,sourceHeight},i) => {
      const m = members(),n = outline.length;
      const center = outline.reduce((c,q) => ({x:c.x+q.x/n,z:c.z+q.z/n}),{x:0,z:0});
      const roof = outline.map(q => {
        const x = q.x-center.x,z = q.z-center.z,d = Math.hypot(x,z);
        return {x:q.x+x/d*shelter.projection,z:q.z+z/d*shelter.projection};
      });
      m.band(base,base,-.16,3.91,shelter.wall,'crystal',2);
      m.edge(base,4.75,4.75-3.91,'bronze');m.edge(base,5,.25,shelter.wall);
      m.slab(roof,5.35,shelter.roof);m.edge(roof,5.42,.48,'pearl');
      return front(outline,'gardens',{kind:'covered'},{sourceHeight,height:shelter.height,
        model:m.model('shelter-'+i,center,foot(outline))});
    }),
  ];
  return {shore,park};
}
