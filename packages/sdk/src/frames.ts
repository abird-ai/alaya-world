import {RigidPose} from './rigid.ts';

// An attachment snapshot, not a world ID. A sampler belongs to the trusted
// caller; no functions are read from content. Time is seconds on one clock.
type PoseAt=RigidPose|((seconds:number)=>RigidPose);
const identity=new RigidPose();
export class ReferenceFrame {
  private readonly root:ReferenceFrame;
  private readonly depth:number;
  private constructor(private readonly parent?:ReferenceFrame,private readonly pose?:PoseAt){
    this.root=parent?.root??this;
    this.depth=parent?parent.depth+1:0;
    if(this.depth>64)throw Error('Frame depth exceeded');
    Object.freeze(this);
  }
  static root(){return new ReferenceFrame();}
  child(pose:PoseAt){return new ReferenceFrame(this,pose);}

  private sample(seconds:number){
    const value=typeof this.pose==='function'?this.pose(seconds):this.pose;
    if(!(value instanceof RigidPose))throw Error('Missing frame pose');
    return value;
  }

  // Resolve once per crossing or observation, not per point. Never sample
  // a shared ancestor, even if it is moving far outside local precision.
  relativeTo(target:ReferenceFrame,seconds:number):RigidPose{
    if(!Number.isFinite(seconds))throw Error('Invalid frame time');
    if(this.root!==target.root)throw Error('Disconnected reference frames');
    if(this===target)return identity;
    if(this.parent===target)return this.sample(seconds);
    let a:ReferenceFrame=this,b=target,from=identity,to=identity;
    while(a!==b){
      if(a.parent===b.parent){
        // Cancel large sibling offsets before applying the smaller local poses.
        const across=a.sample(seconds).relativeTo(b.sample(seconds));
        const placed=from===identity?across:across.compose(from);
        return to===identity?placed:placed.relativeTo(to);
      }
      if(a.depth>b.depth){
        from=a.sample(seconds).compose(from);a=a.parent!;
      }else{
        to=b.sample(seconds).compose(to);b=b.parent!;
      }
    }
    return to===identity?from:from.relativeTo(to);
  }
}
