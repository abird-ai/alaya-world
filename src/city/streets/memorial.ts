import {count,fields,range,tuple} from '../design-checks.ts';

type P=[number,number];
type V=[number,number,number];
type Tier=[bottom:number,radius:number,rise:number,paint:number];
type Bed=[x:number,z:number,width:number,seed:number];
type Parcel={height:number;ring:P[]};
type Box=[x:number,z:number,width:number,depth:number,bottom:number,top:number,paint:number];
type Slab=[x:number,z:number,width:number,depth:number,paint:number,pitch:number];
type Profile=[P,...[station:number,radius:number,paint:number][]];
type Part=['box',...Box]|['wall',z:number,half:number,lo:number,hi:number,paint:number]|
  ['bars',n:number,pitch:number,z:number,w:number,d:number,lo:number,hi:number,paint:number];
export interface Row {run:[first:number,last:number,pitch:number];parts:Part[]}
interface Hood {
  folds:P[];courses:Profile;diamonds:P;fringe:number;pendant:{at:V;section:Profile};
  posts:P[];shaft:Profile;sleeves:[start:number,count:number,pitch:number];colours:number[];finial:Profile;
}
interface Chariot {
  parcel:Parcel;base:[width:number,height:number,paint:number];
  wheels:{z:number;envelope:[span:number,height:number];pairs:[x:number,radius:number,petals:number][];rim:Profile;hub:Profile};
  cornices:Tier[];chamber:Tier[];elevations:Row[];jambs:Box[];
  frieze:{rail:[half:number,pitch:number,z:number];ledges:number[];clay:number[];silk:number[];trim:number};hood:Hood;
}
interface Hall {
  parcel:Parcel;body:[z:number,w:number,d:number,h:number,paint:number];
  roof:[w:number,d:number,lo:number,hi:number,paint:number];
  link:{deck:[z:number,w:number,d:number,lo:number,hi:number,paint:number];rail:Box;
    caps:[start:number,n:number,pitch:number,even:number,odd:number]};
  sides:Row[];rear:Row[];front:Row[];
  entrance:{z:number;spring:number;depth:number;radii:P;segments:number;stone:number;bars:P;sign:[string,string]};
}
// Local metres, +Z towards the court; heading in degrees. Only origin and parcel rings are absolute.
export interface Memorial {
  schema:1;frame:string;walk:string;credit:string;origin:P;heading:number;extent:number;clearings:V[];
  chariot:Chariot;hall:Hall;
  apron:{paving:Slab[];joints:[half:number,pitch:number,width:number,paint:number];
    edges:{at:P;width:number;posts:P;shrubs:P;lights:V[]}[]};
  court:{name:string;bounds:[left:number,right:number,front:number,back:number];paving:Slab;lights:V[];
    sides:{beds:Bed[];crossBeds:Bed[];belts:Box[];sconce:V}[];
    inlays:[x:number,z:number,w:number,d:number,y:number,paint:number][]};
  trees:[x:number,z:number,scale:number,form:number][];
}

function reject(reason:string):never{throw Error('Invalid memorial '+reason);}
const list=<T>(a:T[],max:number,test:(v:T,i:number)=>boolean,min=0)=>
  Array.isArray(a)&&count(a.length,min,max)&&a.every(test);
const rgb=(x:number)=>count(x,0,0xffffff);
const label=(s:string)=>typeof s==='string'&&/^[^\x00-\x1f\x7f]{1,64}$/.test(s);
const close=(a:number,b:number,d:number)=>Math.abs(a-b)<=d;
const end=<T>(a:T[])=>a[a.length-1];
const box=(b:Box)=>tuple(b,7)&&range(b[0],-40,40)&&range(b[1],-10,150)&&range(b[2],.01,88)&&
  range(b[3],.01,32)&&range(b[4],0,30)&&range(b[5],b[4]+.01,32)&&rgb(b[6]);

// Count the close mesh, including all copies of every screen and grille.
function rows(a:Row[],width:number,depth:number,height:number){
  if(!Array.isArray(a)||!count(a.length,1,16))reject('elevations');
  let faces=0;
  for(const r of a){
    if(!fields(r,2)||!tuple(r.run,3)||!Array.isArray(r.parts)||!count(r.parts.length,1,24))reject('row');
    const [first,last,pitch]=r.run;
    if(!count(first,-24,24)||!count(last,first,24)||!range(pitch,.2,12))reject('repeat');
    const fits=(x:number,w:number)=>first*pitch+x-w/2>=-width/2-.4&&last*pitch+x+w/2<=width/2+.4;
    for(const p of r.parts){
      if(!Array.isArray(p))reject('member');
      const n=last-first+1;
      if(p[0]==='box'){
        if(p.length!==8)reject('box');
        const b=p.slice(1) as Box;
        if(!box(b)||!fits(b[0],b[2])||!range(b[1],0,depth)||b[3]>2||b[5]>height)reject('box');
        faces+=6*n;
      }else if(p[0]==='wall'){
        if(p.length!==6||!range(p[1],0,depth)||!range(p[2],.05,12)||!fits(0,2*p[2])||
          !range(p[3],0,height)||!range(p[4],p[3]+.01,height)||!rgb(p[5]))reject('wall');
        faces+=n;
      }else if(p[0]==='bars'&&p.length===9&&count(p[1],1,21)&&range(p[2],.1,2)&&
        range(p[3],0,depth)&&range(p[4],.01,p[2])&&fits(0,(p[1]-1)*p[2]+p[4])&&range(p[5],.01,1)&&
        range(p[6],0,height)&&range(p[7],p[6]+.01,height)&&rgb(p[8]))faces+=n*p[1]*6;
      else reject('member');
    }
  }
  return faces;
}

// Profiles are axial sections, starting with an unpainted point. The
// wheel rim can return on itself; vertical courses must rise in order.
function section(p:Profile,lo:number,hi:number,r:number,rising=true){
  return list<P|V>(p,24,(v,i)=>tuple(v,i?3:2)&&range(v[0],lo,hi)&&range(v[1],i===p.length-1?0:.001,r)&&
    (!i||rgb(v[2]!)&&(!rising||v[0]>p[i-1][0])&&(v[0]!==p[i-1][0]||v[1]!==p[i-1][1])),2);
}

function canopy(h:Hood,base:number,seat:number){
  if(!fields(h,10)||!list(h.folds,16,p=>tuple(p,2)&&range(p[0],-6,12)&&range(p[1],1,12),3)||
    !section(h.courses,seat,42,1)||!tuple(h.diamonds,2)||!h.diamonds.every(x=>range(x,.4,3))||
    !range(h.fringe,.4,3)||!fields(h.pendant,2)||!tuple(h.pendant.at,3)||!section(h.pendant.section,-.4,0,2,false)||
    !section(h.shaft,base,seat+.01,1)||
    !tuple(h.sleeves,3)||!list(h.colours,8,rgb,1)||!section(h.finial,seat,48,5))reject('canopy');
  const {folds,courses,shaft,sleeves:[y,n,pitch],finial}=h,[x,z]=folds[0],top=end(courses);
  // Four quarter sweeps close the roof. Preserve the seam, support and finial seat.
  if(end(folds)[0]!==z||end(folds)[1]!==-x||!close(courses[0][0],seat,.01)||courses[0][1]!==1||
    !close(shaft[0][0],base,.35)||!close(end(shaft)[0],seat,.01)||!count(n,1,20)||!range(pitch,.52,1.6)||
    y<shaft[0][0]||y+(n-1)*pitch+.51>seat||!range(top[1],.08,.4)||!range(finial[0][0],top[0]-1,top[0])||
    finial[0][1]<z*top[1]||end(finial)[0]<top[0]||end(finial)[1]!==0||
    !list(h.posts,8,p=>tuple(p,2)&&range(p[0],x,z)&&range(p[1],-x,z),1))reject('canopy fit');
  const [u,v,d]=h.pendant.at;
  if(!range(u,x,-x)||!close(v,seat,.1)||!range(d,-x,z-h.pendant.section[0][1]))reject('pendant');
  let faces=24*(h.pendant.section.length-1)+h.posts.length*((shaft.length-1)*9+n*23);
  for(let i=1;i<folds.length;i++){
    const [a,b]=folds[i-1],[u,v]=folds[i],w=Math.hypot(a-u,b-v);
    if(a>u||b<v||w<.1)reject('fold');
    faces+=1+2*Math.ceil(w*h.fringe);
    for(let j=1;j<courses.length;j++){
      const [bottom,r]=courses[j-1],[level,s]=courses[j];
      if(s>r)reject('flared hood');
      faces+=3+Math.ceil(w*r*h.diamonds[0])*Math.ceil((level-bottom)*h.diamonds[1]);
    }
  }
  return 4*faces+16*(finial.length-1);
}

function chariot(c:Chariot){
  if(!fields(c,9)||!tuple(c.base,3)||!range(c.base[0],9,18)||!range(c.base[1],10,18)||!rgb(c.base[2]))reject('base');
  const [width,h]=c.base,w=c.wheels;
  if(!fields(w,5)||!range(w.z,width/2-.1,width/2)||!tuple(w.envelope,2)||
    !range(w.envelope[0],width+.5,width+2.5)||!range(w.envelope[1],3,8)||
    !section(w.rim,0,1.7,1,false)||w.rim[0][0]!==0||w.rim[0][1]<.8||end(w.rim)[1]!==0||
    !section(w.hub,0,.6,.24)||!list(w.pairs,4,p=>tuple(p,3)&&range(p[1],.6,4)&&
      range(p[0],p[1],w.envelope[0]/2+.1-p[1])&&count(p[2],8,72),1))reject('wheels');
  // The low collision square encloses the four wheel banks, not just the core.
  if(!w.rim.some(([,r])=>r===1)||!w.rim.some(([z,r])=>w.z+z>=w.envelope[0]/2-.1&&r>=.8)||
    !close(Math.max(...w.pairs.map(([x,r])=>x+r)),w.envelope[0]/2,.45)||
    !close(Math.max(...w.pairs.map(([,r])=>2*r)),w.envelope[1],.65))reject('wheel contact');
  if(!list(c.cornices,32,b=>tuple(b,4)&&range(b[0],0,h)&&range(b[1],width/2,width/2+1.5)&&
    range(b[2],.05,1)&&b[0]+b[2]<=h+.01&&rgb(b[3]),1))reject('cornice');
  let seat=h;
  if(!list(c.chamber,12,b=>{
    if(!tuple(b,4)||!range(b[0],seat-1,seat+.01)||!range(b[1],2,width/2)||!range(b[2],.1,14)||
      b[0]+b[2]<=seat||!rgb(b[3]))return false;
    seat=b[0]+b[2];return true;
  },1)||!range(seat,h+4,30)||!list(c.jambs,24,b=>box(b)&&range(b[0],0,width/2)&&range(b[1],0,width/2)&&
    b[2]<=3&&b[3]<=4&&b[4]>=h&&b[5]<=seat))reject('chamber');
  const f=c.frieze;
  if(!fields(f,5)||!tuple(f.rail,3)||!count(f.rail[0],2,16)||!range(f.rail[1],.35,1.25)||
    !range(f.rail[2],width/2,width/2+1)||f.rail[0]*f.rail[1]>width/2+1||
    !list(f.ledges,8,(v,i)=>range(v,i?f.ledges[i-1]+1:1,h-.6),1)||!list(f.clay,4,rgb,4)||
    !list(f.silk,6,rgb,6)||!rgb(f.trim))reject('frieze');
  const wheels=w.pairs.reduce((n,p)=>n+36*(w.rim.length-1)+2*p[2]+18*(w.hub.length-1)+72,0);
  const face=rows(c.elevations,width+2,width/2+1,seat)+12*c.jambs.length+
    (2*f.rail[0]+1)*12+(f.rail[0]+1)*f.ledges.length*56;
  return 6*(1+c.cornices.length+c.chamber.length)+4*(wheels+face)+canopy(c.hood,h,seat);
}

// Project both directed surveys into the same axes. The narrow neck of
// the hall is an overhead link; it must share the two chariot corners.
function fit(m:Memorial){
  const {origin:[x,z],heading,chariot:c,hall:h}=m,a=heading*(Math.PI/180),s=Math.sin(a),t=Math.cos(a);
  const check=(p:Parcel,expected:P[],tolerance:number)=>{
    if(!fields(p,2)||!range(p.height,0,80)||!list(p.ring,expected.length,(v,i)=>{
      if(!tuple(v,2))return false;
      const u=v[0]-x,w=v[1]-z;
      return close(u*t+w*s,expected[i][0],tolerance)&&close(w*t-u*s,expected[i][1],tolerance);
    },expected.length))reject('parcel fit');
  };
  const [b,w,d]=h.body,l=w/2,f=b+d/2,r=b-d/2,n=h.link.deck[1]/2;
  const i=c.wheels.envelope[0]/2,j=c.base[0]/2;
  check(c.parcel,[[-i,j],[-n,j],[n,j],[i,j],[i,-j],[-i,-j]],.32);
  check(h.parcel,[[-l,f],[l,f],[l,r],[n,r],[n,j],[-n,j],[-n,r],[-l,r]],.8);
  for(const k of [1,2])if(c.parcel.ring[k].some((v,i)=>v!==h.parcel.ring[6-k][i]))reject('shared wall');
}

function hall(h:Hall,c:Chariot){
  if(!fields(h,8)||!tuple(h.body,5)||!tuple(h.roof,5)||!fields(h.link,3)||!tuple(h.link.deck,6)||
    !box(h.link.rail)||!tuple(h.link.caps,5))reject('hall');
  const [z,w,d,y,wall]=h.body,[rw,rd,lo,hi,paint]=h.roof;
  if(!range(z,40,80)||!range(w,22,60)||!range(d,42,90)||!range(y,8,18)||!rgb(wall)||
    !range(rw,w,w+3)||!range(rd,d,d+3)||!range(lo,y-.5,y)||!range(hi,y+.2,y+2)||!rgb(paint))reject('hall mass');
  const {deck:[u,width,depth,bottom,top,tint],rail:b,caps:[start,n,pitch,even,odd]}=h.link;
  const back=u-depth/2,front=u+depth/2;
  if(!range(u,12,26)||!range(width,5,c.base[0])||!range(depth,8,40)||!range(bottom,6,top-.2)||!rgb(tint)||
    !close(top,c.base[1],.05)||!close(top,hi,.05)||!range(front,z-d/2,z-d/2+1)||
    !range(back,c.base[0]/2,c.base[0]/2+1.5)||!c.cornices.some(([y,r,rise])=>r>=back&&y+rise>=top-.05)||
    !close(b[0],width/2,.3)||!close(b[1],u,.1)||!range(b[2],.1,.5)||!close(b[3],depth,.25)||
    !close(b[4],top,.03)||!range(b[5]-top,.6,1.3)||!count(n,4,36)||!range(pitch,.65,2)||
    !range(start,back,back+1.5)||!range(start+(n-1)*pitch,front-1.5,front)||!rgb(even)||!rgb(odd))reject('link');
  const e=h.entrance;
  if(!fields(e,8)||!range(e.z,z+d/2-.15,z+d/2+.15)||!range(e.spring,3,4)||!range(e.depth,3,7)||
    !tuple(e.radii,2)||!range(e.radii[0],3,6)||!range(e.radii[1]-e.radii[0],1.2,2)||
    e.spring+e.radii[1]+1>y||!count(e.segments,12,48)||!rgb(e.stone)||!tuple(e.bars,2)||
    !count(e.bars[0],3,16)||!range(e.bars[1],.25,1)||!range(e.bars[0]*e.bars[1],e.radii[0]-1,e.radii[0])||
    !list(e.sign,2,label,2))reject('entrance');
  return 2*rows(h.sides,d,1,hi+1)+rows(h.rear,w,1,hi+1)+rows(h.front,w,1,hi+1)+
    6*(5+2*n+2*e.bars[0])+24*e.segments+320;
}

function grounds(m:Memorial){
  const {apron:a,court:c,hall:h}=m;
  const onSite=(x:number,z:number)=>range(x,-52,52)&&range(z,-52,145)&&Math.hypot(x,z)<m.extent;
  const paving=(p:Slab)=>tuple(p,6)&&onSite(p[0],p[1])&&range(p[2],2,64)&&range(p[3],2,80)&&rgb(p[4])&&range(p[5],.4,4);
  const light=(l:V)=>tuple(l,3)&&onSite(l[0],l[1])&&range(l[2],2,8);
  if(!fields(a,3)||!tuple(a.joints,4)||!count(a.joints[0],1,12)||!range(a.joints[1],1,20)||
    !range(a.joints[2],.04,.5)||!rgb(a.joints[3])||!list(a.paving,8,p=>paving(p)&&
      a.joints[0]*a.joints[1]<p[3]/2,1)||!Array.isArray(a.edges)||a.edges.length>4)reject('apron');
  let faces=0,lights=0;
  for(const b of a.edges){
    if(!fields(b,5)||!tuple(b.at,2)||!range(Math.abs(b.at[0]),m.chariot.wheels.envelope[0]/2+1,24)||
      !range(b.at[1],-15,15)||!range(b.width,4,38)||!tuple(b.posts,2)||!count(b.posts[0],4,64)||
      !range(b.posts[1],.24,.48)||!range(b.posts[0]*b.posts[1],b.width/2-.5,b.width/2)||
      !tuple(b.shrubs,2)||!count(b.shrubs[0],1,20)||!range(b.shrubs[1],.6,2)||b.shrubs[0]*b.shrubs[1]>b.width/2||
      !list(b.lights,8,light))reject('edging');
    faces+=12+7*(2*b.posts[0]+1)+11*(2*b.shrubs[0]+1);lights+=b.lights.length;
  }
  if(!fields(c,6)||!label(c.name)||!tuple(c.bounds,4)||!paving(c.paving)||!list(c.lights,12,light)||
    !Array.isArray(c.sides)||c.sides.length>4)reject('court');
  const [l,r,f,b]=c.bounds,[x,z,w,d]=c.paving;
  if(!close(b,h.entrance.z,.35)||!close(l,-h.body[1]/2,2)||!close(r,h.body[1]/2,2)||!range(f,b+10,b+36)||
    !close(l,x-w/2,1)||!close(r,x+w/2,1)||!close(f,z+d/2,1)||!close(b,z-d/2,1)||Math.hypot(f,Math.max(-l,r))>m.extent||
    !list(c.inlays,16,p=>tuple(p,6)&&range(p[0],l,r)&&range(p[1],b,f)&&range(p[2],1,r-l)&&
      range(p[3],.02,1)&&range(p[4],.04,.1)&&rgb(p[5])))reject('court fit');
  const bed=(v:Bed)=>tuple(v,4)&&onSite(v[0],v[1])&&range(v[2],1,24)&&count(v[3],0,1000);
  for(const side of c.sides){
    if(!fields(side,4)||!list(side.beds,8,bed)||!list(side.crossBeds,8,bed)||!tuple(side.sconce,3)||
      !range(Math.abs(side.sconce[0]),...h.entrance.radii)||!close(side.sconce[1],h.entrance.z+h.entrance.depth,.8)||
      !range(side.sconce[2],1,h.entrance.spring+1)||!list(side.belts,8,p=>box(p)&&close(p[1],b,.75)&&
        Math.abs(p[0])+p[2]/2<=r+1&&p[3]<1&&p[4]>=1&&p[5]<=h.body[3]))reject('court edge');
    faces+=7+side.belts.length*6;
    for(const p of [...side.beds,...side.crossBeds])faces+=18+16*Math.floor(p[2]);
  }
  for(const p of [...a.paving,c.paving])faces+=8+Math.ceil((p[2]+p[3])/p[5])+2*a.joints[0];
  if(!list(m.clearings,8,p=>tuple(p,3)&&onSite(p[0],p[1])&&range(p[2],4,50))||
    !list(m.trees,64,t=>tuple(t,4)&&onSite(t[0],t[1])&&range(t[2],.5,1.6)&&count(t[3],1,2)))reject('garden');
  return faces+44*(lights+c.lights.length)+c.inlays.length;
}

export function readMemorial(input:unknown,frame:string,walk:string):Memorial{
  const m=input as Memorial;
  if(!fields(m,13)||m.schema!==1||m.frame!==frame||m.walk!==walk||m.credit!=='© OpenStreetMap contributors · ODbL 1.0'||
    !tuple(m.origin,2)||!m.origin.every(v=>range(v,-40000,40000))||!range(m.heading,-180,180)||
    !range(m.extent,100,210))reject('survey');
  const faces=chariot(m.chariot)+hall(m.hall,m.chariot)+grounds(m);
  if(faces>48000)reject('drawing budget');
  fit(m);
  return m;
}
