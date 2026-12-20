import type {z} from 'zod';
import type {downtown} from './city-downtown.ts';
import {along, assembly, at, circle} from './city-structures.ts';

type District = z.output<typeof downtown>;

function market({way,center,foot,ridge,finial,spokes}: District['market']) {
  const b = assembly('market',{way,center,foot:{...foot,anchors:spokes}});
  const ring = (r: number) => circle(center,r,8);
  b.solid({scale:1},-.12,5.2,0xffefd4,'market',1,4.4);
  b.band({scale:1.045},{scale:.72},4.85,8.3,0x9e523b);
  b.band({scale:1.045},{scale:1.045},4.64,4.85,0xf5dfba);
  b.solid({scale:.72},8.26,9.35,0xf3e3c9,'parking',1,3.2);
  b.band({scale:.765},{scale:.2},ridge,12,0xb46244);
  for (const p of spokes) {
    const eave = along(p,center,.26), peak = along(p,center,.84);
    const dx = (p.z-center.z)*.09, dz = (center.x-p.x)*.09;
    const offset = (a: typeof center,k: number,y: number) => ({x:a.x+dx*k,z:a.z+dz*k,y});
    for (const side of [-1,1]) b.add({kind:'panel',a:offset(eave,side,ridge-.08),b:offset(peak,side*.4,11.9),
      c:at(peak,12.5),d:at(eave,ridge+.85),color:0x9a4634,tint:0xd98657});
    const top = at(eave,ridge+.85);
    b.add({kind:'rim',a:offset(eave,-1,ridge),b:top,depth:1,color:0xf3dfba});
    b.add({kind:'rim',a:top,b:offset(eave,1,ridge),depth:1,color:0xf3dfba});
  }
  b.solid(ring(6.7),11.8,14.6,0xf8eed9,'market',1,4);
  b.band(ring(7.6),ring(3.9),14.5,16.4,0x8f4c38);
  b.solid(ring(3.9),16.4,19.6,0xfff5d7,'clock',1,3);
  b.band(ring(4.6),ring(1),19.5,22.6,0x518076);
  b.band(ring(1),ring(.08),22.6,finial,0xc89d54);
  return b.finish();
}

// Long side of the nave, then inward. Bind both surveyed endpoints.
function halls({way,foot,second,depth,tiers,step,inset,lift,height}: District['temple']) {
  const dx = second.x-foot.x,dz = second.z-foot.z,w = Math.hypot(dx,dz),u = dx/w,v = dz/w;
  const q = (x: number,z: number) => ({x:foot.x+u*x+v*z,z:foot.z+v*x-u*z});
  const box = (x: number,z: number) => [q(x,z),q(w-x,z),q(w-x,depth-z),q(x,depth-z)];
  const b = assembly('halls',{way,center:q(w/2,depth/2),foot:{...foot,anchors:[{index:1,...second}]}});
  b.solid({scale:1},-.15,6.5,0xffe7c5,'temple',1,4.8);
  for (let i=0;i<tiers;i++) {
    const lo = 5.8+i*step,x = i*inset.x,z = i*inset.z,top = box(x+2.65,z+1.4);
    if (i) b.solid(box(x,z),lo-4.15,lo+.7,0xffe2b1,'temple',1,4.2);
    b.add({kind:'eaves',base:box(x-1.9,z-1.9),top,lo,hi:lo+2.45,lift,power:7,steps:16,
      color:0x9f4731,tint:0xd78740,trim:[{offset:0,depth:.36,color:0xbf3a21},{offset:.12,depth:.13,color:0xffcc70}]});
    if (i+1 < tiers) b.band(top,top,lo+1.65,lo+2.45,0x973521);
    else b.band(top,box(x+7,depth/2-.02),lo+2.45,height,0xc26133);
  }
  return b.finish();
}

export function roofModels(d: District) {
  return [market(d.market),halls(d.temple)];
}
