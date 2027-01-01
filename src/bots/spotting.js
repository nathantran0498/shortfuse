import {intersectCover} from '../maps/wall-box.js';
import {Ray,Vector3} from '../../vendor/three.module.min.js';

const sample=new Vector3(),screen=new Vector3(),hit=new Vector3(),ray=new Ray();
export function cameraSeesPoint(camera,scoped,boxes,point,blocked) {
  ray.origin.copy(camera.position);
  sample.set(point.x,point.y,point.z);
  screen.copy(sample).project(camera);
  if(Math.abs(screen.z)>1 || Math.abs(screen.x)>1 || Math.abs(screen.y)>1) return false;
  if(scoped && Math.hypot(screen.x*camera.aspect,screen.y)>.88*Math.min(1,camera.aspect)) return false;
  if(blocked?.(ray.origin,sample)) return false;
  ray.direction.subVectors(sample,ray.origin);
  const distanceSq=ray.direction.lengthSq();
  ray.direction.normalize();
  return !boxes.some(box=>!box.transparent && intersectCover(ray,box,hit) && hit.distanceToSquared(ray.origin)<distanceSq);
}

// Use the actual view (including recoil, chase camera and zoom). Test several
// heights so a visible head can be spotted even with the torso behind cover.
export function cameraSees(camera,scoped,boxes,target,blocked) {
  const {x,z,height,duck}=target;
  for(const y of [1.68-.44*duck,1.2-.34*duck,.5-.14*duck]) {
    sample.set(x,(target.ground||0)+height+y,z);
    if(cameraSeesPoint(camera,scoped,boxes,sample,blocked)) return true;
  }
  return false;
}

// The two squads share separate maps. Copy positions, never expose a moving
// actor to a teammate who only has a last-known location.
export function createSpotting() {
  const teams=[new Map(),new Map()];
  function clear() {
    for(const team of teams) team.clear();
  }
  function forget(target) {
    teams[1-target.team].delete(target.slot);
  }
  // The allied radar already shows the prison through cover. Share that
  // fixed point and Suture's firing lane, never the captive's live position.
  function capture(o,roster,now) {
    const {owner,target,start}=o;
    const mark={x:o.x,z:o.z,lost:0,cocoonFrom:{x:start.x,z:start.z}};
    teams[owner.team].set(target.slot,mark);
    for(const p of roster) {
      if(!p.hp || p.team!==owner.team || !p.brain) continue;
      const b=p.brain;
      b.tracks.delete(target.slot);
      if(b.lastSeen?.slot===target.slot) b.lastSeen=null;
      b.callout={...mark,time:now};
    }
  }
  function update(roster,canSee,dt,buying=false) {
    if(buying) {clear();return;}
    for(const target of roster) {
      const team=teams[1-target.team];
      if(!target.hp) {forget(target);continue;}
      const mark=team.get(target.slot);
      if(mark?.cocoonFrom) {
        if(target.kit?.cocoon) continue;
        delete mark.cocoonFrom;
      }
      let seen=false;
      for(const p of roster) {
        if(!p.hp || p.kit?.cocoon || p.team===target.team) continue;
        const drone=p.remote?.kind==='drone' && p.remote.patrol;
        if((seen && !drone) || !canSee(p,target)) continue;
        seen=true;
        // Even if a teammate spotted the same enemy first, the pilot may
        // act on their own feed. A reveal alone is not a camera sighting.
        if(drone && !target.kit?.reveal)
          drone.seen={x:target.x,z:target.z,at:p.remote.age};
      }
      if(seen) {
        const contact=mark || {};
        contact.x=target.x;
        contact.z=target.z;
        contact.lost=0;
        if(!mark) team.set(target.slot,contact);
      } else if(mark) {
        mark.lost+=dt;
        if(mark.lost>=2-1e-8) forget(target);
      }
    }
  }
  function nearest(p) {
    let best,range=Infinity;
    for(const mark of teams[p.team].values()) {
      const d=Math.hypot(mark.x-p.x,mark.z-p.z);
      if(best && !best.cocoonFrom && mark.cocoonFrom) continue;
      if(d<range || (best?.cocoonFrom && !mark.cocoonFrom)) {range=d;best=mark;}
    }
    return best;
  }
  return {clear,forget,capture,update,nearest,reports:team=>teams[team],contacts:team=>teams[team].values()};
}
