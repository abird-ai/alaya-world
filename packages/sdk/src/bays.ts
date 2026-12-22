// Bays 1. Finite local arrangements, not nested references. Mirror the
// anchors and offsets together; each mount chooses how to face its model.
export type Bays<K extends string>=Record<string,[K,number,number][]>;
export interface Wing {
  sides:(-1|1)[];
  runs:[string,[number,number][]][];
}
export interface Mount<K extends string>{kind:K;x:number;z:number;side:-1|1}

const list=(a:unknown[],n:number)=>Array.isArray(a)&&a.length>0&&a.length<=n;
const metres=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=512;
function check(ok:unknown,where:string):asserts ok{
  if(!ok)throw Error('Invalid bays: '+where);
}

export function readBays<K extends string>(input:unknown,kinds:readonly K[]){
  const bays=input as Bays<K>;
  check(bays&&typeof bays==='object'&&!Array.isArray(bays),'library');
  const ids=Object.keys(bays);
  check(list(ids,32),'count');
  for(const id of ids){
    const parts=bays[id];
    check(/^[a-z][a-z0-9-]{0,47}$/.test(id)&&list(parts,32),id);
    for(const p of parts)check(Array.isArray(p)&&p.length===3&&kinds.includes(p[0])&&metres(p[1])&&metres(p[2]),id+': member');
  }
  function place(input:unknown){
    const wings=input as Wing[],mounts:Mount<K>[]=[];
    check(list(wings,8),'wings');
    for(const wing of wings){
      check(wing&&Object.keys(wing).length===2&&list(wing.sides,2)&&list(wing.runs,32)&&
        wing.sides.every(s=>s===-1||s===1)&&wing.sides[0]!==wing.sides[1],'wing');
      for(const side of wing.sides)for(const run of wing.runs){
        check(Array.isArray(run)&&run.length===2&&typeof run[0]==='string'&&Object.hasOwn(bays,run[0])&&list(run[1],64),'run');
        const [id,at]=run,parts=bays[id];
        check(mounts.length+parts.length*at.length<=256,id+': placement budget');
        for(const anchor of at){
          check(Array.isArray(anchor)&&anchor.length===2&&anchor.every(metres),id+': anchor');
          for(const [kind,dx,dz] of parts){
            const x=side*(anchor[0]+dx),z=anchor[1]+dz;
            check(metres(x)&&metres(z),id+': extent');
            mounts.push({kind,x,z,side});
          }
        }
      }
    }
    return mounts;
  }
  return {bays,place};
}
