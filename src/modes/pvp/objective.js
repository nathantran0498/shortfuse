import {distance} from '../../maps/arena.js';

export const plantTime=4, defuseTime=7, checkpoint=3.5, fuseTime=40, reach=1.7;
const pickupRadius=.85, epsilon=1e-8;

// One shared case per round. Only the case owns the checkpoint, never the actor.
export class Objective {
  constructor(layout,arena) {
    this.layout=layout;
    this.arena=arena;
    this.reset();
  }
  reset() {
    const [x,z]=this.layout.bomb;
    Object.assign(this,{position:{x,z},carrier:null,dropped:false,site:null,worker:null,progress:0,
      half:false,fuse:fuseTime,winner:null,bombResult:null,reason:'',excluded:null});
  }
  siteAt(p) {
    return this.layout.sites.find(s=>Math.abs(p.x-s.x)<=3 && Math.abs(p.z-s.z)<=3);
  }
  pickup(roster) {
    if(this.carrier || this.site || this.winner!==null) return;
    if(this.excluded && distance(this.excluded,this.position)>pickupRadius) this.excluded=null;
    // Resolve simultaneous movement by the time of entry into the pickup circle.
    let first=Infinity;
    for(const p of roster) {
      if(!p.hp || p.team!==1 || p===this.excluded || !this.arena.open(p,this.position)) continue;
      const start=p.lastPosition||p;
      const x=start.x-this.position.x,z=start.z-this.position.z;
      const dx=p.x-start.x,dz=p.z-start.z;
      const a=dx*dx+dz*dz,b=x*dx+z*dz,c=x*x+z*z-pickupRadius**2;
      if(c>0 && (!a || b>=0 || b*b<a*c)) continue;
      const entry=c<=0?0:(-b-Math.sqrt(b*b-a*c))/a;
      if(entry<=1 && entry<first) {first=entry;this.carrier=p;}
    }
    if(this.carrier) this.dropped=false;
    return this.carrier;
  }
  drop(p,yaw) {
    this.interrupt(p);
    if(this.carrier!==p) return;
    this.position=this.arena.dropPoint?.(p)??{x:p.x,z:p.z};
    // Manual tosses stop on the near side of cover and buy barriers.
    if(Number.isFinite(yaw) && !this.arena.perchAt?.(p.x,p.z)) {
      for(let step=1;step<=20;step++) {
        const point={x:p.x-step*.1*Math.sin(yaw),z:p.z-step*.1*Math.cos(yaw)};
        if(!this.arena.clear(point.x,point.z) || !this.arena.open(p,point)) break;
        this.position=point;
      }
    }
    this.carrier=null;
    this.excluded=p;
    this.dropped=true;
  }
  action(p) {
    if(!p.hp || this.winner!==null || this.arena.perchAt?.(p.x,p.z)) return;
    if(p===this.carrier && this.siteAt(p)) return 'plant';
    if(this.site && p.team===0 && distance(p,this.position)<=reach+epsilon &&
       this.arena.open(p,this.position)) return 'defuse';
  }
  interrupt(p) {
    if(this.worker!==p) return;
    this.worker=null;
    this.progress=this.half?checkpoint:0;
  }
  hold(p,dt,yaw=0) {
    const action=this.action(p);
    if(!action) {this.interrupt(p);return;}
    if(this.worker && this.worker!==p) return;
    this.worker=p;
    this.progress+=dt;
    if(action==='plant' && this.progress+epsilon>=plantTime) {
      this.site=this.siteAt(p);
      // Keep the case in front of the crouching actor, inside the painted site.
      const front={x:p.x-.75*Math.sin(yaw),z:p.z-.75*Math.cos(yaw)};
      this.position=this.siteAt(front) && this.arena.clear(front.x,front.z)?front:{x:p.x,z:p.z};
      this.worker=this.carrier=null;
      this.progress=0;
      return 'planted';
    }
    if(action==='defuse') {
      if(this.progress+epsilon>=checkpoint) this.half=true;
      if(this.progress+epsilon>=defuseTime) {
        this.progress=defuseTime;
        this.finish(0,'Đã gỡ bom ở '+this.site.name,'bomb-defused');
        return 'defused';
      }
    }
    return action;
  }
  finish(team,reason,bombResult=null) {
    this.bombResult=bombResult;
    this.winner=team;
    this.reason=reason;
    this.worker=null;
  }
  advance(dt,roster,remaining,solo) {
    if(this.winner!==null) return;
    if(this.site) this.fuse=Math.max(0,this.fuse-dt);
    if(this.site && this.fuse<=epsilon) this.finish(1,'Bom đã nổ tại '+this.site.name,'bomb-detonated');
    else if(!this.site && remaining<=0) this.finish(0,'Đã hết giờ đặt bom');
    else if(!solo) {
      const alive=team=>roster.some(p=>p.hp && p.team===team);
      if(!alive(0)) this.finish(1,'Đội xanh đã bị hạ');
      else if(!alive(1) && !this.site) this.finish(0,'Đội đỏ đã bị hạ');
    }
  }
}

// Thresholds are exact multiples of 1/8 second. Test the boundary crossed
// during the simulation step, rather than resetting a timer after each tick.
export function fusePulse(before,after) {
  if(after<=1e-8 || before<=after) return false;
  const step=before>20?1:before>10?.5:before>5?.25:.125;
  return Math.ceil((before-1e-8)/step)>Math.ceil((after-1e-8)/step);
}
