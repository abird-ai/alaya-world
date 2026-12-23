import {readHall} from '../../../packages/sdk/src/hall.ts';
import {checkPassage,checkPlaza} from '../../../packages/sdk/src/assembly.ts';
import {checkBanks} from '../../../packages/sdk/src/planted-strip.ts';
import {checkCrossing} from '../../../packages/sdk/src/trestle.ts';
import {readDetailMounts} from '../../../packages/sdk/src/detail.ts';

// Airport 8. The survey reserves the approach, public floor, both doors
// and water exclusion. A second, smaller room may use the east forecourt.
function check(ok:unknown,why:string):asserts ok {
  if(!ok)throw Error('Invalid airport halls: '+why);
}
export function airportHalls(input:unknown,u:number,pool:number,v:number,half:number,read=readHall){
  check(Array.isArray(input)&&input.length>=1&&input.length<=2&&Number.isFinite(u)&&pool>=14&&pool<=14.5,'site');
  const rooms=input.map((room,i)=>{
    try{return read(room,['pearl','iron','bronze','boutique']);}
    catch(e){throw Error('rooms.'+i+': '+(e as Error).message);}
  });
  const [{hall,open},annex]=rooms;
  const {roof,parts}=hall,[width,depth,,top]=roof.at(-1)!;
  const [r,d,z]=roof[0],[w,b]=roof[hall.section.spring];
  check(hall.at[0]===0&&hall.at[1]===0&&hall.axis===u&&hall.count===112&&r===d&&
    width>=97&&width<=110&&depth>=70&&depth<80&&top>=12&&roof.every(row=>row[3]<=80),'main floor');
  check(open.size===8&&[0,1,54,55,56,57,110,111].every(i=>open.has(i)),'changed surveyed openings');
  const entry=parts.find(p=>p.kind==='passage'),basin=parts.find(p=>p.kind==='basin');
  check(entry&&entry.z===v,'entry threshold');
  checkPassage(entry.model,{half,length:9-depth-v,clear:5,height:5.58});
  check(basin&&basin.radius===pool&&basin.model.apron.every(row=>row[3]<=26),'pool');
  const opening=Math.max(r,...basin.model.fall.rows.map(row=>row[1]));
  const boundary={width:w,depth:b,x:u,z};
  for(const room of rooms)for(const p of room.hall.parts){
    if(p.kind==='plaza'||p.kind==='aisle')check(p.beds.every(bed=>bed.rows.every(row=>row[3]===1||row[3]===6)),'tree slot');
  }
  for(const p of parts){
    switch(p.kind){
      case 'aisle':throw Error('Interior aisle intersects reserved pool');
      case 'plaza':checkPlaza(p.model,{half:70,north:62,south:102,clear:8,start:depth});break;
      case 'detail':readDetailMounts(p.mounts,[60,8,20,170,22,110]);break;
      case 'signs':check(p.rows.every(([,a,b,z,l,h])=>Math.max(Math.abs(a),Math.abs(b))<=16&&
        Math.abs(z)<=90&&l>=3&&h<=12),'sign');break;
      case 'strip':
        checkBanks(p.model,{...boundary,radius:pool+6,clear:8});
        check(p.model.scatter.forms.every(k=>k===3||k===4)&&p.model.steps.every(s=>!s.understory||s.understory[0]===6),'tree form');
        break;
      case 'trestle':{
        const {level,span:[left,right]}=p.model;
        check(left>=-140&&left<=-60&&right>=60&&right<=140&&level>=10&&level<=22,'span');
        checkCrossing(p.model,{...boundary,aisle:8,orbit:pool+6,opening});
      }
    }
  }
  if(annex){
    const {hall:a,open:gaps}=annex,[x,y]=a.at,[rx,rz]=a.roof.at(-1)!;
    check(a.axis===0&&x-rx>=12&&x+rx<=60&&y-rz>=86&&y+rz<=101&&
      a.roof.every(row=>row[3]<=12)&&a.parts.every(p=>p.kind==='perimeter'||p.kind==='aisle'),'forecourt envelope');
    check(a.count%2===0&&[0,a.count-1,a.count/2-1,a.count/2].every(i=>gaps.has(i)),'forecourt doors');
    const plaza=parts.find(p=>p.kind==='plaza');
    check(plaza,'missing forecourt');
    for(const group of plaza.model.groups)if(group.layer==='solid'){
      const edge=group.parts[0];
      check(edge.kind==='edge'&&!Array.isArray(edge.base),'planter');
      const {center,radius}=edge.base;
      for(const [dx,dz] of group.at)
        check(Math.abs(dx+center.x-x)>rx+radius||Math.abs(dz+center.z-y)>rz+radius,'forecourt overlap');
    }
  }
  return rooms;
}
