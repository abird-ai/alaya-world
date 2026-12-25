type Point={x:number;z:number};
export interface FerrySource {
  schema:number;ports:{place:string;shore:number[];head:number[]}[];course:number[][];
}

// Positive along the pier, right facing seaward. The berth is broadside.
export function passage(source:FerrySource,entrance:(id:string)=>Point|undefined){
  function point(pair:number[]){
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(x=>Number.isFinite(x)&&Math.abs(x)<=40000))
      throw Error('Invalid ferry position');
    return {x:pair[0],z:pair[1]};
  }
  if(source?.schema!==1||!Array.isArray(source.ports)||source.ports.length!==2||
    source.ports[0].place===source.ports[1].place||!Array.isArray(source.course)||!source.course.length||source.course.length>32)
    throw Error('Invalid ferry');
  const ports=source.ports.map(({place,shore,head})=>{
    const arrival=entrance(place),a=point(shore),b=point(head);
    const length=Math.hypot(b.x-a.x,b.z-a.z),x=(b.x-a.x)/length,z=(b.z-a.z)/length;
    const at=(u:number,v=0)=>({x:b.x+u*x-v*z,z:b.z+u*z+v*x});
    if(!arrival||length<20||length>150||Math.hypot(arrival.x-b.x,arrival.z-b.z)>16||
      Math.abs((arrival.x-b.x)*z-(arrival.z-b.z)*x)>1||(arrival.x-b.x)*x+(arrival.z-b.z)*z>-3)
      throw Error('Invalid ferry landing: '+place);
    return {place,head:b,shore:a,at,length,angle:Math.atan2(z,x),berth:at(5.8)};
  });
  const path=[ports[0].berth,...source.course.map(point),ports[1].berth];
  let distance=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],leg=Math.hypot(b.x-a.x,b.z-a.z);
    if(leg<5||leg>700)throw Error('Invalid ferry leg');
    distance+=leg;
  }
  if(distance<100||distance>3000)throw Error('Invalid ferry distance');
  return {ports,path,distance};
}
export type Passage=ReturnType<typeof passage>;
