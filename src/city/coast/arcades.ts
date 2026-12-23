import {count,fields,range,tuple} from '../design-checks.ts';
type P={x:number;z:number};
type Pair=[number,number];
type Triple=[number,number,number];
type Four=[number,number,number,number];
type Six=[number,number,number,number,number,number];
type Section={head:number;eave:number;name:Pair;canvas:number;light:Pair};
export interface Arcades {
  base:number;return:number;vent:number;planks:number;lip:number;
  awning:{front:number;drop:number;trim:number};
  pendant:{sides:number;neck:number;rise:number};
  screen:{depth:number;slats:number[];width:number;pitch:Pair;glass:boolean[]};
  cafe:Section&{glass:boolean[];sign:Pair;frame:Triple;brace:Four;trough:Six;
    bar:[number,number,number,number,number];lamps:number[];seats:Six};
  stall:Section&{counter:Four;hatch:number;pelmet:Pair;menu:Four;strip:Four;grill:Four;case:Triple;
    service:('grill'|'case'|'drinks')[]};
  shed:{inset:number;front:number;low:number;trim:number;post:number};
  hip:{inset:number;vent:number;cap:number;rim:number;slope:number;tile:number};
}
interface Drawing {
  shop:number;board:number;stall:number;shade:number;lamp:number;awning:number;post:number;
  pitch:number;span:number;glass:number;hip:number;vent:number;top:number;rise:number;
}
interface Site {
  foot:P&{count:number};cm:number[];bays:number[];starts?:number[];signs:number[][];
}
interface Host {
  arcades?:unknown;lettering:{dishes:string[]};
  terraces:(Site&{height:number;roofs:number[][]})[];
  markets:(Site&{roofs:{a:number;b:number;width:number;hall:boolean;from:number;to:number}[]})[];
}

const cycle=(a:boolean[])=>Array.isArray(a)&&count(a.length,1,16)&&a.every(x=>typeof x==='boolean');
function check(ok:unknown,why:string):asserts ok{
  if(!ok)throw Error('Invalid arcade '+why);
}

// A recess runs into the building, never out over a lane. Reject a return
// crossing any part of the rectangle, including between its corners.
function clear(r:P[],i:number,length:number,jamb:number,depth:number){
  const a=r[i],b=r[(i+1)%r.length],u=(b.x-a.x)/length,v=(b.z-a.z)/length;
  const w=length/2-jamb,h=depth/2;
  const local=(p:P)=>({x:(p.x-a.x)*u+(p.z-a.z)*v-length/2,z:(p.x-a.x)*v-(p.z-a.z)*u-h});
  let p=local(r.at(-1)!);
  for(let j=0;j<r.length;j++){
    const q=local(r[j]);
    // Separating axes: both box axes and the normal to the boundary edge.
    if(j!==(i+1)%r.length&&Math.min(p.x,q.x)<=w&&Math.max(p.x,q.x)>=-w&&
      Math.min(p.z,q.z)<=h&&Math.max(p.z,q.z)>=-h&&
      Math.abs(p.x*q.z-p.z*q.x)<=w*Math.abs(q.z-p.z)+h*Math.abs(q.x-p.x))return false;
    p=q;
  }
  return true;
}

export function readArcades(host:Host,d:Drawing,outline:(s:Site)=>P[]){
  const m=host.arcades as Arcades;
  check(fields(m,12)&&range(m.base,.05,.3)&&range(m.return,.05,.5)&&range(m.vent,.3,1)&&
    range(m.planks,2,10)&&range(m.lip,.03,.15),'section');
  const {cafe:c,stall:s,screen:w,awning:a,pendant:p,shed:t,hip:h}=m;
  check(fields(a,3)&&range(a.front,.02,.2)&&range(a.drop,.05,.3)&&range(a.trim,.01,.1)&&
    fields(p,3)&&count(p.sides,4,12)&&range(p.rise,.1,.4)&&range(p.neck,.05,p.rise),'awning or pendant');
  const section=(v:Section,depth:number)=>tuple(v.name,2)&&range(v.name[0],1,6)&&range(v.name[1],v.eave,6)&&
    range(v.eave,v.head+.1,5)&&range(v.canvas,2.5,v.head-.1)&&tuple(v.light,2)&&
    range(v.light[0],d.shade,depth-d.shade)&&range(v.light[1],1.5,v.head-p.rise);
  check(fields(w,5)&&cycle(w.glass)&&range(w.depth,.6,1.5)&&range(w.width,.05,.3)&&tuple(w.pitch,2)&&
    range(w.pitch[0],.02,.3)&&range(w.pitch[1],w.pitch[0]+.1,w.depth)&&Array.isArray(w.slats)&&
    count(w.slats.length,1,8)&&w.slats.every((x,i)=>range(x,i?w.slats[i-1]+w.width:.05,2)),'screen');
  check(fields(c,13)&&range(c.head,3.4,4.5)&&range(d.shop,2,4)&&section(c,d.shop)&&cycle(c.glass)&&
    tuple(c.sign,2)&&range(c.sign[0],2,c.canvas)&&range(c.sign[1],.3,c.canvas-c.sign[0])&&
    tuple(c.frame,3)&&range(c.frame[2],.05,.18)&&range(c.frame[0],c.frame[2],.4)&&range(c.frame[1],c.frame[2],.5)&&
    tuple(c.brace,4)&&range(c.brace[0],2,c.brace[2])&&range(c.brace[1],.3,1.5)&&range(c.brace[2],2.5,c.head)&&
    range(c.brace[3],.03,c.frame[2]),'café frame');
  const {trough:b,bar,seats}=c;
  check(tuple(b,6)&&tuple(bar,5)&&tuple(seats,6)&&range(b[0],.2,.5)&&range(bar[0],.2,.5)&&b[0]+bar[0]<=.85&&
    range(b[1],.2,.6)&&range(b[2],.05,.3)&&range(b[3],b[2]+.3,d.shop)&&range(b[4],.5,1)&&range(b[5],b[4],1.6)&&
    range(bar[1],.2,.6)&&range(bar[2],.05,.3)&&range(bar[3],.45,1)&&range(bar[4],1,1.5)&&
    range(seats[4],.15,.32)&&range(seats[0],seats[4],1)&&range(seats[1],seats[4],1)&&
    range(seats[2],seats[4]*2,2)&&range(seats[3],bar[3]+seats[4],d.shop-seats[4])&&
    range(seats[5],.5,bar[4]-.1)&&Array.isArray(c.lamps)&&count(c.lamps.length,1,6)&&
    c.lamps.every((x,i)=>range(x,.05,.95)&&(!i||x>c.lamps[i-1])),'bar or planting');
  check(fields(s,13)&&range(s.head,2.9,4)&&range(d.stall,1.1,2)&&section(s,d.stall)&&
    tuple(s.counter,4)&&tuple(s.case,3)&&tuple(s.grill,4)&&tuple(s.pelmet,2)&&tuple(s.menu,4)&&
    tuple(s.strip,4)&&range(s.hatch,.35,.62)&&Array.isArray(s.service)&&s.service.length===host.lettering.dishes.length&&
    s.service.every(x=>x==='grill'||x==='case'||x==='drinks'),'stall');
  const [front,wall,sill,top]=s.counter;
  check(range(front,.03,.16)&&range(wall,front,.25)&&range(sill,.75,1)&&range(top,sill,1.12)&&
    range(s.case[0],wall,.38)&&range(s.case[1],.7,d.stall)&&range(s.case[2],top+.46,s.light[1]-d.lamp)&&
    range(s.grill[0],wall,.4)&&range(s.grill[1],.84,d.stall)&&range(s.grill[2],top+.03,top+.2)&&
    range(s.grill[3],.1,.3)&&range(s.pelmet[0],.1,.45)&&range(s.pelmet[1],2.4,s.canvas)&&
    range(s.menu[0],.1,.5)&&range(s.menu[1],.05,s.pelmet[0])&&range(s.menu[2],1.8,2.3)&&
    range(s.menu[3],.3,s.pelmet[1]-s.menu[2])&&range(s.strip[0],.05,.5)&&range(s.strip[1],.05,s.pelmet[0])&&
    range(s.strip[2],s.case[2],s.menu[2])&&range(s.strip[3],.02,s.menu[2]-s.strip[2]),'counter or menu');
  check(fields(t,5)&&range(t.inset,.15,.8)&&range(t.front,.1,d.glass-.05)&&range(t.post,t.front,d.glass)&&
    range(t.low,c.eave+m.lip+.05,6)&&range(t.trim,.05,.4)&&fields(h,6)&&range(h.inset,.05,.4)&&
    range(h.cap,1,h.vent-.15)&&range(h.vent,1,8)&&range(h.rim,.05,.4)&&range(h.slope,.3,1)&&
    range(h.tile,.05,.3)&&d.vent>s.eave+m.lip&&d.vent<d.top,'roof section');

  function runs(site:Site,park:boolean){
    const r=outline(site),{bays,starts}=site;
    const next=(i:number)=>r[(i+1)%r.length];
    const length=(i:number)=>Math.hypot(next(i).x-r[i].x,next(i).z-r[i].z);
    check(bays.length===r.length&&starts?.length===r.length&&
      r.reduce((n,a,i)=>n+a.x*next(i).z-a.z*next(i).x,0)<0,'survey');
    for(const [i,x] of site.signs){
      const half=(park?c:s).name[0]+.2;
      check(count(i,0,r.length-1)&&range(x,half,length(i)-half),'nameboard');
    }
    for(const [i,n] of bays.entries()){
      check(count(n,park?-64:0,64)&&count(starts[i],0,n?255:0),'run');
      if(!n)continue;
      const depth=n<0?w.depth:park?d.shop:d.stall,jamb=depth+m.return,len=length(i),width=(len-2*jamb)/Math.abs(n);
      const min=n<0?w.slats.at(-1)!+w.width+.25:park?Math.max(5,2*d.board+.2,1.3/bar[0]):Math.max(2.5,1.2/s.hatch);
      check(range(width,min,24)&&clear(r,i,len,jamb,depth),'recess or bay width');
    }
    return r;
  }
  for(const site of host.terraces){
    const r=runs(site,true);
    check(site.height>=c.eave+m.lip&&site.roofs.every(([i,j,y])=>r[i]&&r[j]&&
      Math.hypot(r[i].x-r[j].x,r[i].z-r[j].z)>2*t.inset+.2&&range(y,t.low,site.height)),'terrace roof');
  }
  for(const site of host.markets){
    const r=runs(site,false);
    for(const {a,b,width,from,to,hall} of site.roofs){
      const span=Math.min(width,(to-from)*Math.hypot(r[a].x-r[b].x,r[a].z-r[b].z));
      check(span*d.hip>(hall?h.cap:h.inset)&&(!hall||span>2*h.vent),'market hip');
    }
  }
  return m;
}
