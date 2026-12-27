import {count,fields,range,tuple} from '../design-checks.ts';

type Point={x:number;z:number};
type Side=-1|1;
type Screen='glass'|'rail';
interface Arm {side:Side;screen:Screen;profile:[station:number,step:number][]}
interface Survey {
  way:number;kind:string;grade:number;half:number;flags:number;
  foot:Point&{count:number};steps:number[];
}
export interface Overpass {
  schema:1;frame:string;walk:string;name:string;survey:Survey[];
  origin:Point;angle:number;rise:number;steps:number;entrance:Side;arms:Arm[];
  gallery:{turn:number;end:number;piers:number[];pitch:number;
    lamps:[start:number,pitch:number];boards:[number,number];clearance:string};
  return:{side:Side;landing:number;rest:number;step:number};
}

function surveyFits(row:Survey,origin:Point){
  if(!fields(row,7)||!count(row.way,1,0xffffffff)||!range(row.half,.4,3)||
    !(row.kind==='steps'?row.grade===0&&row.flags===0:row.kind==='footway'&&row.grade===1&&count(row.flags,0,255))||
    !fields(row.foot,3)||!range(row.foot.x,-40000,40000)||!range(row.foot.z,-40000,40000)||!count(row.foot.count,2,32)||!tuple(row.steps,(row.foot.count-1)*2))return false;
  let {x,z}=row.foot;
  for(let i=0;i<row.foot.count;i++){
    if(i){
      const dx=row.steps[2*i-2],dz=row.steps[2*i-1];
      if(!Number.isInteger(dx)||!Number.isInteger(dz)||(!dx&&!dz))return false;
      x+=dx/100;z+=dz/100;
    }
    if(!range(Math.hypot(x-origin.x,z-origin.z),0,96))return false;
  }
  return true;
}

// A covered gallery with one or two perpendicular approaches and a
// folded return. Distances in metres, levels in whole risers. Both the
// drawing and the continuous walking/camera strips consume these runs.
export function readOverpass(value:unknown,frame:string,walk:string){
  const o=value as Overpass;
  function reject():never{throw Error('Invalid pedestrian overpass');}
  const side=(n:number)=>n===-1||n===1;
  if(!fields(o,13)||o.schema!==1||o.frame!==frame||o.walk!==walk||typeof o.name!=='string'||
    !/^[^\x00-\x1f\x7f]{1,48}$/.test(o.name)||!o.name.trim()||!fields(o.origin,2)||
    !range(o.origin.x,-40000,40000)||!range(o.origin.z,-40000,40000)||!range(o.angle,-Math.PI,Math.PI)||
    !range(o.rise,.14,.19)||!count(o.steps,26,56)||!range(o.rise*o.steps,5.1,8)||
    !Array.isArray(o.arms)||!count(o.arms.length,1,2)||!side(o.entrance)||
    !Array.isArray(o.survey)||!count(o.survey.length,2,16)||!o.survey.every(row=>surveyFits(row,o.origin))||
    !o.survey.some(row=>row.kind==='footway')||!o.survey.some(row=>row.kind==='steps')||
    new Set(o.survey.map(row=>row.way)).size!==o.survey.length)reject();
  const {gallery:g,return:r}=o;
  if(!fields(g,7)||!range(g.turn,-.24,.24)||!range(g.end,14,80)||!range(g.pitch,1.6,3.5)||
    !tuple(g.lamps,2)||!range(g.lamps[0],1.6,g.end-1)||!range(g.lamps[1],2,10)||
    typeof g.clearance!=='string'||!/^\d\.\d$/.test(g.clearance)||!range(Number(g.clearance),2,o.rise*o.steps-.55)||
    !Array.isArray(g.piers)||!count(g.piers.length,1,8)||!g.piers.every((z,i)=>range(z,i?g.piers[i-1]+2:2,g.end-1))||
    !fields(r,4)||!side(r.side)||!range(r.landing,g.end-3,g.end-1.6)||!range(r.rest,4,r.landing-4)||
    !count(r.step,8,o.steps-8)||o.rise*r.step<2.4||!tuple(g.boards,2)||!g.boards.every(z=>range(z,1.6,r.landing-1.5)))reject();
  // Every removed ribbon must be on the same surveyed crossing. A grade
  // or name alone cannot select another flight across the neighbourhood.
  const joins=o.survey.map(({foot,steps})=>{
    let x=Math.round(foot.x*100),z=Math.round(foot.z*100);
    const points=[x+','+z];
    for(let i=0;i<steps.length;i+=2){
      x+=steps[i];z+=steps[i+1];
      points.push(x+','+z);
    }
    return points;
  });
  const connected=new Set(joins.shift()!);
  while(joins.length){
    const i=joins.findIndex(line=>line.some(p=>connected.has(p)));
    if(i<0)reject();
    for(const p of joins.splice(i,1)[0])connected.add(p);
  }
  const run=r.landing-.9-(r.rest+.91);
  if(!range(run/r.step,.24,.4)||!range(run/(o.steps-r.step),.24,.4))reject();

  const flights:[a:number,b:number,from:number,to:number,screen:Screen][]=[];
  let left=-1.08,right=1.08;
  for(const arm of o.arms){
    if(!fields(arm,3)||!side(arm.side)||arm.screen!=='glass'&&arm.screen!=='rail'||
      !Array.isArray(arm.profile)||!count(arm.profile.length,1,9))reject();
    let x=1.08,step=o.steps;
    for(const row of arm.profile){
      if(!tuple(row,2)||!step||!range(row[0],x+.8,32)||!count(row[1],0,step))reject();
      const [end,next]=row;
      if(next===step?step===o.steps||end-x>4:!range((end-x)/(step-next),.24,.4))reject();
      flights.push(arm.side===1?[x,end,step,next,arm.screen]:[-end,-x,next,step,arm.screen]);
      x=end;step=next;
    }
    if(step)reject();
    if(arm.side===1)right=x;else left=-x;
  }
  if(new Set(o.arms.map(a=>a.side)).size!==o.arms.length||!o.arms.some(a=>a.side===o.entrance))reject();
  const returns:[x:number,a:number,b:number,from:number,to:number][]=[
    [r.side*3.48,r.rest+.91,r.landing-.9,r.step,o.steps],
    [r.side*1.82,r.rest+.91,r.landing-.9,r.step,0],
  ];
  const level=(i:number)=>.012+o.rise*i;
  return {source:o,level,deck:level(o.steps),flights,returns,left,right};
}
export type OverpassPlan=ReturnType<typeof readOverpass>;
