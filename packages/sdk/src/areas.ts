// Area 1 · partition only authored scenery. The city owns coordinates,
// routes and shared resources; its release owns every part's digest.
export const areaLimit=512*1024;
const maxAreas=32;
export const bundleLimit=(maxAreas+1)*areaLimit;
interface City {
  key:string;grid:{frame:string};walkFrame:string;
  areas?:Record<string,string[]>;
}

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const areaName=(name:string)=>name.length<=48&&/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name);

function owners({areas}:City){
  if(areas===undefined)return [];
  if(!record(areas))throw Error('Invalid areas');
  const entries=Object.entries(areas),seen=new Set<string>();
  if(!entries.length||entries.length>maxAreas)throw Error('Expected 1–32 areas');
  for(const [id,paths] of entries){
    if(!areaName(id)||!Array.isArray(paths)||!paths.length||paths.length>64)throw Error('Invalid area: '+id);
    for(const path of paths){
      if(typeof path!=='string'||!/^(art|layout)(\.[a-z][a-zA-Z0-9-]{0,47}){1,4}$/.test(path)||
         seen.has(path))throw Error('Invalid or repeated area field: '+path);
      seen.add(path);
    }
  }
  for(const path of seen){
    let parent=path;
    while(parent.includes('.')){
      parent=parent.slice(0,parent.lastIndexOf('.'));
      if(seen.has(parent))throw Error('Overlapping area fields: '+path);
    }
  }
  return entries;
}

// Copy only the ancestors of a replaced field. Never edit the approved
// source or expose a partially assembled root, even if another read fails.
function slot(root:City,path:string){
  let owner=root as unknown as Record<string,unknown>;
  const keys=path.split('.'),key=keys.pop()!;
  for(const k of keys){
    const value=owner[k];
    if(!Object.hasOwn(owner,k)||!record(value))throw Error('Unknown area group: '+path);
    owner=owner[k]={...value};
  }
  if(!Object.hasOwn(owner,key))throw Error('Unknown area field: '+path);
  return {owner,key};
}

export function areaParts(city:City){
  const root={...city},parts=new Map<string,Uint8Array<ArrayBuffer>>();
  function emit(key:string,value:unknown){
    const bytes=new TextEncoder().encode(JSON.stringify(value));
    if(bytes.length>areaLimit)throw Error(key+' exceeds 512 KiB; split out a named area');
    parts.set(key,bytes);
  }
  for(const [area,paths] of owners(city)){
    const fields:Record<string,unknown>={};
    for(const path of paths){
      const {owner,key}=slot(root,path),value=owner[key];
      if(!record(value)&&!Array.isArray(value))throw Error('Expected complete area group: '+path);
      fields[path]=value;
      owner[key]=null;
    }
    emit(city.key+'/'+area,{schema:1,key:city.key,frame:city.grid.frame,walkFrame:city.walkFrame,area,fields});
  }
  emit(city.key,root);
  return parts;
}

export async function joinAreas<T extends City>(root:T,read:(key:string)=>Promise<unknown>):Promise<T>{
  if(root.areas===undefined)return root;
  const city={...root};
  await Promise.all(owners(root).map(async ([area,paths])=>{
    const id=root.key+'/'+area,part=await read(id);
    if(!record(part)||part.schema!==1||part.key!==root.key||part.area!==area||
       part.frame!==root.grid.frame||part.walkFrame!==root.walkFrame||!record(part.fields)||
       Object.keys(part.fields).length!==paths.length)throw Error('Incompatible area: '+id);
    for(const path of paths){
      const {owner,key}=slot(city,path),value=part.fields[path];
      if(owner[key]!==null||!record(value)&&!Array.isArray(value))throw Error('Invalid area field: '+path);
      owner[key]=value;
    }
  }));
  return city;
}
