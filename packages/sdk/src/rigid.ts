// Right-handed local metres. Columns are child axes expressed in the parent.
export interface Vector3 {readonly x:number;readonly y:number;readonly z:number}
const zero={x:0,y:0,z:0},east={x:1,y:0,z:0},up={x:0,y:1,z:0};
const dot=(a:Vector3,b:Vector3)=>a.x*b.x+a.y*b.y+a.z*b.z;
function vector(x:number,y:number,z:number){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))throw Error('Non-finite frame vector');
  return {x,y,z};
}
const snapshot=({x,y,z}:Vector3)=>Object.freeze(vector(x,y,z));

export class RigidPose {
  readonly origin:Vector3;
  readonly xAxis:Vector3;
  readonly yAxis:Vector3;
  readonly zAxis:Vector3;

  constructor(origin:Vector3=zero,xAxis:Vector3=east,yAxis:Vector3=up){
    this.origin=snapshot(origin);
    const a=this.xAxis=snapshot(xAxis),b=this.yAxis=snapshot(yAxis);
    if(Math.abs(dot(a,a)-1)>1e-12||Math.abs(dot(b,b)-1)>1e-12||Math.abs(dot(a,b))>1e-12)
      throw Error('Expected orthonormal frame axes');
    this.zAxis=Object.freeze({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
    Object.freeze(this);
  }

  // Directions do not inherit translation.
  rotate({x,y,z}:Vector3){
    const {xAxis:a,yAxis:b,zAxis:c}=this;
    return vector(x*a.x+y*b.x+z*c.x,x*a.y+y*b.y+z*c.y,x*a.z+y*b.z+z*c.z);
  }
  unrotate(v:Vector3){return vector(dot(v,this.xAxis),dot(v,this.yAxis),dot(v,this.zAxis));}
  toParent(point:Vector3){
    const {x,y,z}=this.rotate(point),o=this.origin;
    return vector(o.x+x,o.y+y,o.z+z);
  }
  toLocal({x,y,z}:Vector3){
    const o=this.origin;
    return this.unrotate({x:x-o.x,y:y-o.y,z:z-o.z});
  }
  // child → this → parent
  compose(child:RigidPose){
    return new RigidPose(this.toParent(child.origin),this.rotate(child.xAxis),this.rotate(child.yAxis));
  }
  // Both poses have the same parent. Subtract origins before rotating.
  relativeTo(other:RigidPose){
    return new RigidPose(other.toLocal(this.origin),other.unrotate(this.xAxis),other.unrotate(this.yAxis));
  }
}

// A surveyed baseline defines local +X; +Z runs to its right on an east/south map.
// Bind once, then project XZ directly without intermediate points or matrices.
type XZ=Pick<Vector3,'x'|'z'>;
export function baselineFrame(start:XZ,end:XZ){
  const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);
  if(!(length>0&&Number.isFinite(length)))throw Error('Invalid frame baseline');
  const pose=new RigidPose({x:start.x+dx*.5,y:0,z:start.z+dz*.5},{x:dx/length,y:0,z:dz/length});
  const {origin:o,xAxis:a,zAxis:b}=pose;
  function point(s:number,t:number){return {x:o.x+s*a.x+t*b.x,z:o.z+s*a.z+t*b.z};}
  function local({x,z}:XZ){
    x-=o.x;z-=o.z;
    return {x:x*a.x+z*a.z,z:x*b.x+z*b.z};
  }
  return {pose,point,local};
}
