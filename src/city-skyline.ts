import type {z} from 'zod';
import type {skyline} from './city-peninsula.ts';
import {along, assembly, at, circle, plan, radial, square} from './city-structures.ts';

type Models = z.output<typeof skyline>;
const sides = [-1,1];
function pyramid(m: Models['pyramid']) {
  const b = assembly('pyramid',m,'skyline'), q = plan(m.center,m.angle);
  const base = square(q,m.base), neck = square(q,m.shoulder), w = m.wings;
  b.solid(base,-.5,m.arcade+1,'plinth','arcade',2);
  b.band(base,neck,m.arcade,m.crown,'stone','classic',m.levels);
  for (let i=0;i<4;i++) {
    const j = (i+1)%4;
    for (let bay=0;bay<m.bays;bay++) {
      const start = along(base[i],base[j],bay/m.bays), end = along(base[i],base[j],(bay+1)/m.bays);
      b.rod(start,0,end,m.arcade,.52,'stone');
      b.rod(end,0,start,m.arcade,.52,'stone');
      b.rod(start,m.arcade,along(neck[i],neck[j],bay/m.bays),m.crown,bay%3 ? .16 : .32,'stone');
    }
  }
  for (const side of sides) b.box(q(side*w.offset,0),w.width,w.depth,w.base,w.top,'wing',m.angle,'stone',40);
  b.band(neck,square(q,m.tip),m.crown,m.height,'cap');
  for (const corner of neck) b.rod(corner,m.crown,m.center,m.height,.18,'rib');
  return b.finish();
}

function tapered(m: Models['tapered']) {
  const b = assembly('tapered',m);
  let lo = -.16, base = {scale:1};
  for (const [hi,scale] of m.sections) {
    const top = {scale};
    b.add({kind:'loft',base,top,lo,hi,color:0xc7dcea,finish:hi>m.fritAbove ? 'frit' : 'glass',
      rows:Math.max(1,Math.round((hi-lo)/4)), ribs:{every:2,radius:.17,color:0xb5cdd0,range:m.ribRange},
      lid:hi===m.sections.at(-1)![0] ? 0xebf1ed : undefined});
    lo = hi; base = top;
  }
  return b.finish();
}

function lookout(m: Models['lookout']) {
  const b = assembly('lookout',m,'skyline'), point = radial(m.center,32);
  const ring = (radius: number) => circle(m.center,radius,32);
  const {pedestal,shaft,lantern,cap,cornice} = m;
  b.solid(ring(pedestal.radius),-1,pedestal.height,'cream','stone');
  b.band(ring(shaft.base),ring(shaft.top),pedestal.height,shaft.height,'ivory');
  for (let i=0;i<32;i++) {
    const f = m.flutes[i%2];
    b.rod(point(f.base,i),f.fromHeight,point(f.top,i),f.toHeight,f.radius,f.color);
  }
  for (const y of cornice.heights) b.solid(ring(cornice.radius),y,y+cornice.depth,'cream');
  for (let i=0;i<8;i++) {
    const post = point(lantern.radius,4*i);
    b.box(post,lantern.width,lantern.depth,lantern.base,lantern.top,'ivory',(i>4 ? i-8 : i)*Math.PI/4);
    for (const side of sides) b.rod(post,lantern.spring,point(lantern.radius,(4*i+side+32)%32),lantern.arch,.64,'ivory');
  }
  b.solid(ring(cap.radius),cap.base,cap.height,'ivory');
  return b.finish();
}

function mast(m: Models['radio']) {
  const b = assembly('mast',m,'skyline'), node = radial(m.center,3);
  const {braces,antenna} = m;
  for (const [lo,hi,r,s] of m.shaft) {
    const level = (i: number) => lo+(hi-lo)*i/braces;
    const leg = (i: number,k: number) => along(node(r,i),node(s,i),k/braces);
    for (let i=0;i<3;i++) {
      const tip = node(s,i);
      b.rod(node(r,i),lo,tip,hi,1.75,0xe8e1d6);
      for (let k=0;k<braces;k++) b.rod(leg(i,k),level(k),leg((i+1)%3,k+1),level(k+1),.77,0xdf5b38);
      if (hi === m.shaft.at(-1)![1]) for (let k=0;k<antenna.count;k++)
        b.rod(tip,hi+k*antenna.pitch,tip,hi+antenna.pitch+k*antenna.pitch,1.22,k%2 ? 0xd64d37 : 'ivory');
    }
    b.solid(circle(m.center,s,3),hi-3,hi,0xc84832);
  }
  return b.finish();
}

function clock(m: Models['clock']) {
  const b = assembly('clock',m,'skyline'), {center,angle,bays,pitch,depth} = m;
  const q = plan(center,angle), length = bays*pitch, tower = q(0,6.2);
  b.box(center,length+7,depth,-.94,14,'cream',angle,'classic',3);
  b.box(center,length+12,depth+4,13,14.3,'ivory',angle);
  b.box(center,length+4,depth-6,14,16,0x7a8e90,angle);
  for (const side of sides) for (let i=0;i<bays;i++) {
    const x = (i-bays/2)*pitch,z = side*(depth/2+.2);
    b.add({kind:'face',a:q(x,z),b:q(x+pitch,z),lo:0,hi:8,color:'ivory',finish:'arcade',bays:1});
    b.box(q(x,side*(depth/2+.5)),.76,1.1,0,12.95,'ivory',angle);
  }
  b.box(tower,16,15,0,39,0xe1c5a1,angle,'stone',5);
  b.box(tower,17,16,38,40,'ivory',angle);
  b.box(tower,13,13,40,52,'ivory',angle,'clock');
  for (let i=0;i<4;i++) {
    const wall = plan(tower,angle+i*Math.PI/2);
    b.add({kind:'face',a:wall(-6.5,6.56),b:wall(6.5,6.56),lo:39.6,hi:52,color:'ivory',finish:'clock',bays:1});
    b.add({kind:'face',a:wall(-6,5.9),b:wall(6,5.9),lo:52,hi:59,color:'cream',finish:'arcade',bays:3});
  }
  for (const y of [51.5,58]) b.box(tower,15,15,y,y+1.2,'ivory',angle);
  const roof = plan(tower,angle);
  b.band(square(roof,7.5),square(roof,.84),59,73,'bronze');
  b.rod(tower,72,tower,m.height,.26,0xdd9a38);
  return b.finish();
}

function rotunda(m: Models['rotunda']) {
  const b = assembly('rotunda',m,'skyline'), {center,columns,radius} = m;
  const point = radial(center,columns), stone = 0xecc58b;
  for (let i=0;i<columns;i++) {
    const a = point(radius,i), end = point(radius,(i+1)%columns);
    for (const t of [0,.235]) {
      const post = along(a,end,t);
      b.solid(circle(post,1.95,10),-.72,3.3,0xb9875c);
      b.solid(circle(post,1.34,12),3,23,stone);
      b.solid(circle(post,1.88,12),21,23.2,'cream');
      b.solid(circle(post,1.75,10),24,29.4,0xdeae73);
    }
    b.rod(a,21,along(a,end,.44),27,1.36,stone);
    b.rod(end,21,along(a,end,.56),27,1.36,stone);
  }
  for (const y of [23,28.3,31.2]) b.solid(circle(center,radius+2),y,y+1.26,stone);
  b.solid(circle(center,radius+.5),27.9,31.6,0xd2a470,'classic');
  b.dome(center,radius+.8,32.1,48,0xa85d41,0x628777);
  b.solid(circle(center,4),47.5,48.4,'bronze');
  return b.finish();
}

function hall(m: Models['hall']) {
  const b = assembly('hall',m,'skyline'), {center,angle,portico} = m, q = plan(center,angle);
  b.solid({scale:1},-1,28,'ivory','classic',5);
  for (const side of sides) {
    b.box(q((portico.offset-4)*side,0),12,64,24,29,'cream',angle);
    for (let i=0;i<portico.columns;i++) {
      const p = q(portico.offset*side,(i-(portico.columns-1)/2)*portico.pitch);
      b.solid(circle(p,1.68,10),4,24,'ivory');
      b.box(p,4,4,22,24,'cream',angle);
    }
  }
  for (const [r,lo,hi] of [[24,26,32],[20,32,48],[22,48,50],[18,50,57]])
    b.solid(circle(center,r,32),lo,hi,'cream','classic',2);
  const point = radial(center,32);
  for (let i=0;i<32;i++) b.rod(point(20,i),32,point(20,i),49,1.04,'ivory');
  b.dome(center,19,56.8,82.8,'slate',0xd8b673);
  b.solid(circle(center,4.4),82,89,0xedce80,'arcade');
  b.dome(center,4.6,89,92.5,'slate',0xe7c679);
  b.rod(center,92,center,m.height,.63,0xffc447);
  return b.finish();
}

function glasshouse(m: Models['glasshouse']) {
  const b = assembly('glasshouse',m,'skyline'), {center,angle,pitch,rise} = m, q = plan(center,angle);
  const count = (m.bays-1)/2;
  for (let k=-count;k<=count;k++) {
    const p = q(k*pitch,0),w = k ? pitch/2 : 10.5,h = k ? 4.7 : 9;
    b.box(p,2*w,2*w,-.9,h,'ivory',angle,'rooflight',2);
    for (let j=-4;j<=4;j++) b.box(q(k*pitch+j*w/4,w),.25,.53,0,h,'ivory',angle);
    if (!k) b.dome(p,w,h,h+10,0xc6dee0,'ivory');
    else for (const side of sides) {
      const v = plan(p,angle);
      b.add({kind:'panel',a:at(v(-w,side*w),h),b:at(v(w,side*w),h),c:at(v(w,0),h+rise),d:at(v(-w,0),h+rise),
        color:0xd4e7e9,tint:0xd4e7e9});
      for (let j=-6;j<=6;j++) b.rod(v(j*w/6,side*w),h,v(j*w/6,0),h+rise,.126,'ivory');
    }
  }
  b.solid(circle(center,2),18.5,21.1,'ivory','classic');
  b.dome(center,2,21.1,22.7,'bronze','ivory');
  return b.finish();
}

export function skylineModels(s: Models) {
  return [pyramid(s.pyramid),tapered(s.tapered),lookout(s.lookout),clock(s.clock),rotunda(s.rotunda),
    glasshouse(s.glasshouse),hall(s.hall),mast(s.radio)];
}
