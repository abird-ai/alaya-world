// Cross section of a Lattice roof. The spring course and the eave
// share a centre; neither is a sampled polygon or a walking surface.
export interface LatticeSection {
  spring:number;
  lip:[number,number,string];
  panes:string;lift:number;
  ribs:[number,string,'near'|'both'|'none'];
}
export interface LatticeFrame {
  sections:{near:number;far:number};stagger:number;
  rows:{stride:number;coat:number;solid:boolean}[];
  ribs:{every:number;radial:number;diagonal:number};
  finish:{period:number;advance:number;paint:number};
}
const range=(x:number,a:number,b:number)=>Number.isFinite(x)&&a<=x&&x<=b;
const count=(x:number,n:number)=>Number.isInteger(x)&&range(x,1,n);

export function readLatticeSection(input:unknown,profile:number[][],shell:LatticeFrame,paints:string[]):LatticeSection {
  const s=input as LatticeSection;
  if(!s||Object.keys(s).length!==5||!Array.isArray(profile)||!count(profile.length,64)||
    !count(s.spring,profile.length-2)||!paints.includes(s.panes)||!range(s.lift,.001,.1)||
    !Array.isArray(s.lip)||s.lip.length!==3||!range(s.lip[0],0,.5)||!range(s.lip[1],s.lip[0]+.01,2)||
    !paints.includes(s.lip[2])||!Array.isArray(s.ribs)||s.ribs.length!==3||!range(s.ribs[0],0,1)||
    !paints.includes(s.ribs[1])||!['near','both','none'].includes(s.ribs[2]))
    throw Error('Invalid lattice section');
  for(const [i,row] of profile.entries()){
    if(!Array.isArray(row)||row.length!==4)throw Error('Invalid lattice course');
    const [w,d,z,y]=row;
    if(!range(w,.1,512)||!range(d,.1,512)||!range(z,-512,512)||!range(y,2,512)||
      i&&(w<=profile[i-1][0]||d<=profile[i-1][1]+Math.abs(z-profile[i-1][2])))
      throw Error('Invalid lattice course '+i);
  }
  if(profile[s.spring][2]!==0||profile.at(-1)![2]!==0)throw Error('Off-centre lattice join');
  const {sections:{near,far},ribs:r,finish:f,rows}=shell;
  if(!count(near,192)||!count(far,near)||far<12||!range(shell.stagger,-1,1)||
    !count(r.every,near)||near%r.every||s.ribs[2]==='both'&&far%r.every||
    !range(r.radial,.001,.5)||!range(r.diagonal,.001,.5)||!count(f.period,192)||!count(f.advance,192)||
    !Number.isInteger(f.paint)||!range(f.paint,0,0xffffff)||!Array.isArray(rows)||rows.length!==profile.length-1||
    rows.some(({stride,coat,solid})=>!count(stride,far/3)||near%stride||far%stride||
      !Number.isInteger(coat)||!range(coat,0,f.period)||typeof solid!=='boolean'))
    throw Error('Invalid lattice pitch');
  // Lip + panes + coating + two crossed quads per rod. A coarser
  // repeat need not be a subset of the finer one.
  for(const close of [true,false]){
    const n=close?near:far,braced=s.ribs[2]==='both'||close&&s.ribs[2]==='near';
    let quads=n;
    for(const {stride,coat,solid} of rows)for(let i=0;i<n;i+=stride){
      quads++;
      if(i*f.advance%f.period<coat)quads++;
      if(braced&&(solid||i%r.every===0))quads+=4;
    }
    if(quads>6144)throw Error('Lattice surface budget exceeded');
  }
  return s;
}
