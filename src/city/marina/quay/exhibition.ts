import {z} from 'zod';
import {planarLength,color,coordinate,footprint,index,label,offsetsCm,point,size,survey,visibility} from '../../shapes.ts';
import {along,at,checkPaint,circle,compact,members} from '../../structures.ts';

type P=z.output<typeof point>;
const length=(a:P,b:P)=>planarLength(a.x-b.x,a.z-b.z);
const pair=z.tuple([coordinate,coordinate]),count=z.int().min(1).max(64);
const tube=size.max(.5),unit=size.lt(1);
const fold = z.tuple([coordinate,coordinate,size,size,coordinate,coordinate]);
export const museum = z.strictObject({
  outline:survey(8),name:label,detail:visibility,columns:z.array(size).min(2).max(16),
  sign:z.tuple([size,size,coordinate,coordinate]),tables:z.array(coordinate).max(16),row:coordinate,
  grove:z.array(pair).max(64),doors:z.array(index).max(8),pitch:size.min(4),bays:count,panes:count,
  pleats:z.int().min(1).max(128),
  apron:z.strictObject({left:coordinate,right:coordinate,edge:coordinate,drains:z.array(coordinate).max(8),
    width:tube,pitch:size.min(1),joint:tube}).refine(a=>a.left<a.right&&a.edge<0&&(a.right-a.left)/a.pitch<=64&&
      a.drains.every(z=>z>=a.edge&&z+a.width<0),'Invalid apron'),
  glazing:z.strictObject({plinth:size,sill:size,head:size,parapet:size,cap:size,mullion:tube,brace:tube,
    bands:z.array(size).max(4),depth:tube,panel:count}).refine(g=>
      g.plinth<g.sill&&g.sill<g.head&&Math.abs(g.head+g.cap-g.parapet)<.001,'Invalid glazing levels'),
  entrance:z.strictObject({half:size,offset:coordinate,height:size,post:size,radius:tube,handle:size,trim:tube})
    .refine(e=>e.handle<e.post&&e.post<e.half&&e.offset<0&&e.height>2,'Invalid entrance'),
  screen:z.strictObject({start:size,pitch:size,z:coordinate,wave:tube,frequency:size,base:size,top:size,
    light:size,lip:size,bars:count,first:size,gap:size,thickness:tube,end:size,face:coordinate})
    .refine(s=>s.base<s.light&&s.light<s.top&&s.top<s.lip&&s.first>s.base&&
      s.first+(s.bars-1)*s.gap<s.lip&&s.face<s.z&&s.z+s.wave<0,'Invalid screen'),
  frit:z.strictObject({columns:count,rows:count.max(16),left:size,low:size,pitch:size,step:size,width:size,height:size,z:coordinate})
    .refine(f=>f.width<f.pitch&&f.height<f.step&&f.z<0,'Invalid frit'),
  cafe:z.strictObject({shade:size.max(2.1),peak:tube,rim:size.min(2.48),top:size.max(3.25),pole:size,stay:tube,
    table:size,level:size,chairs:count.max(12),reach:size,seat:size,height:size})
    .refine(c=>c.height<c.level&&c.table<c.reach&&c.reach+c.seat<=1.26&&c.peak<c.shade&&
      c.rim<c.top&&c.top<c.pole,'Invalid terrace furniture'),
  canopy:z.strictObject({folds:count.max(24),lip:fold,ridge:fold,back:fold,radius:tube,diagonal:tube,
    trim:tube,brace:tube,spread:size,column:coordinate,inset:tube,panel:z.tuple([unit,unit,unit,unit]),
    bars:z.array(unit).max(8),gutter:unit}).refine(c=>c.panel[0]<c.panel[1]&&c.panel[2]<c.panel[3]&&
      c.column<0&&c.bars.every((t,i)=>!i||t>c.bars[i-1]),'Invalid solar panel'),
  hues:z.array(color).min(1).max(16),
}).transform(({outline,doors,canopy,pitch,bays,...art},ctx) => {
  const width = length(outline[0],outline[7]),[l,r,a,b] = art.sign;
  const {lip,ridge,back,folds} = canopy;
  const {frit:f,screen:s,glazing:g,entrance:e}=art;
  if (e.half*2>=pitch || e.height>=g.sill || s.start+art.pleats*s.pitch>width || s.end>width ||
      f.left+(f.columns-1)*f.pitch+f.width>width || f.low+f.rows*f.step>g.head ||
      width>100 || width-(bays-1)*pitch<4 || width>bays*pitch+5 ||
      l>=r || r>width || a>=b || b>=0 || doors.some(i => i>=bays) ||
      new Set(doors).size!==doors.length || art.columns.some((x,i) => x>width || i && x<=art.columns[i-1]) ||
      outline.some((p,i) => length(p,outline[(i+1)%outline.length])>100) ||
      [0,folds].some(i => lip[1]+i*lip[4]>=ridge[1]+i*ridge[4] || ridge[1]+i*ridge[4]>=back[1]+i*back[4] ||
        [lip,ridge,back].some(row => row[2]+i*row[5]<9 || row[2]+i*row[5]>20))) {
    ctx.addIssue({code:'custom',message:'Invalid exhibition hall frontage or canopy'});
    return z.NEVER;
  }
  const shop = Array.from({length:bays},(_,i) => ({
    a:i*pitch,b:i===bays-1 ? width : (i+1)*pitch,door:doors.includes(i),
  }));
  const walls = outline.slice(1).map((p,i) => Math.max(1,Math.round(length(outline[i],p)/2)));
  const feet = art.columns.map(x => ({x,braces:[-1,1].map(k => (x-lip[0]+k*canopy.spread)/lip[3])}));
  const {columns,...rest} = art;
  return {...rest,outline,foot:footprint(outline),cm:offsetsCm(outline),width,shop,walls,feet,canopy};
});

// X follows the surveyed entrance edge. Compile fixed geometry once;
// only the dense repeating screen and furniture need the local frame.
export function exhibition(input:z.output<typeof museum>,paint:Record<string,unknown>){
  const {outline:r,glazing:g,entrance:e,canopy:c,feet,shop,walls,apron,panes,...site}=input;
  const {width}=site,origin=r[0],end=r[7],x=(end.x-origin.x)/width,z=(end.z-origin.z)/width;
  const pt=(a:number,b:number)=>({x:origin.x+x*a-z*b,z:origin.z+z*a+x*b});
  const model=(id:string,m:ReturnType<typeof members>)=>{
    const source=m.model(id,origin);
    checkPaint(source,paint);
    return compact(source);
  };
  const plinth=members(),box=(l:number,h:number,a:number,b:number)=>[pt(l,a),pt(h,a),pt(h,b),pt(l,b)];
  const {left,right,edge,drains}=apron;
  plinth.slab(box(left,right,edge,0),-.016,'paving');
  for(const v of drains)plinth.slab(box(left,right,v,v+apron.width),-.009,'steel');
  for(let u=left;u<right;u+=apron.pitch)plinth.slab(box(u,u+apron.joint,drains[0]??edge,0),-.01,'seam');
  plinth.edge(r,g.plinth,.3,'steel');
  const sides=walls.map((n,i)=>{
    const a=r[i],b=r[i+1],wall=members(),posts=members();
    wall.face(a,b,g.plinth,g.head,'panes','exhibit',Math.ceil(n/3),2);
    wall.rim(a,b,g.sill+.1,.22,'steel');
    for(let j=0;j<n;j++){
      const q=along(a,b,j/n);
      posts.rod(q,g.plinth-.05,q,g.head+.02,g.brace,'steel');
    }
    return {shell:model('wall-'+i,wall),close:model('posts-'+i,posts)};
  });
  const front=members(),doors=members();
  front.face(origin,end,g.sill,g.head,'glass','exhibit',g.panel);
  front.slab(r,g.head,'steel');
  front.edge(r,g.parapet,g.cap,'steel');
  for(const {a,b,door} of shop){
    front.face(pt(a,0),pt(b,0),g.plinth,g.sill,'shop',door?'exhibit':'design',1);
    if(!door)continue;
    const u=(a+b)/2,l=pt(u-e.half,e.offset),h=pt(u+e.half,e.offset);
    doors.rim(l,h,e.height,.24,'trim');
    for(const side of [-1,1]){
      const jamb=pt(u+side*e.post,e.offset-.01),handle=pt(u+side*e.handle,e.offset);
      doors.rod(jamb,.02,jamb,e.height-.18,e.radius,'trim');
      doors.rod(handle,.84,handle,1.75,e.trim,'handle');
    }
    doors.panel(l,h,h,l,e.height-.22,'lamp',true,e.height-.15);
  }
  for(const y of g.bands)front.rim(pt(0,-.09),pt(width,-.09),y,g.depth,'steel');
  for(let i=0;i<=panes;i++){
    const p=pt(width*i/panes,-.065);
    front.rod(p,.09,p,g.head+.04,g.mullion,'steel');
  }

  const line=([x,z,h,dx,dz,dy]:number[])=>(i:number)=>at(pt(x+dx*i,z+dz*i),h+dy*i);
  const lip=line(c.lip),spine=line(c.ridge),back=line(c.back);
  const roof=Array.from({length:c.folds},(_,i)=>{
    const shell=members(),detail=members(),a=lip(i),b=lip(i+1),d=spine(i),e=spine(i+1);
    shell.add({kind:'sheet',a,b,c:e,d,color:'zinc'});
    shell.add({kind:'sheet',a:d,b:e,c:back(i+1),d:back(i),color:'alloy'});
    const inset=(t:number,h:number)=>at(along(along(a,b,t),along(d,e,t),h),
      (a.y*(1-t)+b.y*t)*(1-h)+d.y*h-c.inset);
    const [u,v,start,stop]=c.panel,l=inset(u,start),m=inset(v,start),n=inset(v,stop),o=inset(u,stop);
    shell.add({kind:'sheet',a:l,b:m,c:n,d:o,color:'solar',finish:'solar',bays:2,rows:4});
    if(i%3!==1){
      const l=inset(.12,.19),r=inset(.89,.19),mid=inset(.5,.77);
      shell.panel(l,r,mid,mid,l.y-.14,'reflector',true,mid.y-.16);
    }
    for(const [p,q] of [[a,b],[a,d],[d,e],[d,back(i)],[back(i),back(i+1)]])
      shell.rod(p,p.y,q,q.y,c.radius,'steel');
    shell.rod(l,l.y,n,n.y,c.diagonal,'steel');
    shell.rod(m,m.y,o,o.y,c.diagonal,'steel');
    shell.rod(a,a.y+.12,b,b.y+.12,c.trim,'trim');
    for(const t of c.bars){
      const p=inset(t,0),q=inset(t,1);
      detail.rod(p,p.y,q,q.y,.053,'steel');
    }
    const p=inset(0,c.gutter),q=inset(1,c.gutter);
    detail.rod(p,p.y-.22,q,q.y-.22,.062,'steel');
    detail.panel(p,q,q,p,p.y-.234,'strip',true,p.y-.17);
    return {shell:model('fold-'+i,shell),close:model('gutter-'+i,detail)};
  });
  const supports=members(),a=lip(c.folds),b=spine(c.folds),d=back(c.folds);
  supports.rod(a,a.y,b,b.y,.16,'steel');
  supports.rod(b,b.y,d,d.y,.16,'steel');
  const columns=feet.map(({x,braces})=>{
    const p=pt(x,c.column),foot=circle(p,.21,8);
    supports.edge(foot,.24,.29,'trim');
    supports.slab(foot,.24,'steel');
    for(const k of braces){
      const q=lip(k);
      supports.rod(p,.12,q,q.y,c.brace,'steel');
    }
    return p;
  });
  return {...site,columns,plinth:model('apron',plinth),sides,front:model('shop',front),roof,
    supports:model('supports',supports),doors:doors.parts.length?model('doors',doors):undefined};
}
