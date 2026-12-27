import {fields} from '../design-checks.ts';

type Pair=[string,string];
export interface RailService {
  name:string;via:string;termini:[Pair,Pair];shared:string[];median:Pair[];closeView:Pair[];
  operator:string;car:string;cards:Pair;
}

// One circuit with two destinations. Resolve source ids to directed calls
// once. Never infer a terminal or camera instruction from a platform name.
export function railService(value:unknown,stops:{ref:string}[]){
  const s=value as RailService;
  const label=(v:string,max=48)=>typeof v==='string'&&v.length<=max&&!!v.trim()&&!/[\x00-\x1f\x7f]/.test(v);
  const pair=(p:Pair)=>Array.isArray(p)&&p.length===2;
  if(!fields(s,9)||!label(s.name)||!/^[A-Z0-9] \S/.test(s.name)||!label(s.via,14)||
    !label(s.operator)||!label(s.car,6)||!pair(s.cards)||!s.cards.every(c=>label(c))||
    !Array.isArray(s.termini)||s.termini.length!==2||!s.termini.every(t=>pair(t)&&label(t[1],28))||
    !Array.isArray(s.shared)||s.shared.length>8||new Set(s.shared).size!==s.shared.length)return;
  const refs=new Map(stops.map(({ref},i)=>[ref,i]));
  const turn=refs.get(s.termini[1][0]);
  if(refs.size!==stops.length||refs.get(s.termini[0][0])!==0||!turn||turn>=stops.length-1||
    !s.shared.every(ref=>refs.has(ref)))return;
  function intervals(spans:Pair[]){
    if(!Array.isArray(spans)||spans.length>8)return;
    const out:[number,number][]=[];
    let end=0;
    for(const span of spans){
      if(!pair(span))return;
      const a=refs.get(span[0]),b=refs.get(span[1]);
      if(a===undefined||b===undefined||a<end||a>=b)return;
      out.push([a,b]);end=b;
    }
    return out;
  }
  const median=intervals(s.median),closeView=intervals(s.closeView);
  if(median&&closeView)return {service:s,turn,median,closeView};
}
