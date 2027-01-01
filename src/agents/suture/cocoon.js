import {Box3,Ray,Vector3} from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';
import {feet} from '../../maps/arena.js';
import {opticalDistance,reflected} from '../vitra/vitra.js';

export const cocoon={range:25*metre,radius:2.5*metre,speed:20*metre,life:7,hp:200};
const eligible=(p,o)=>p.hp>0 && p.team!==o.owner.team && !(p.shield>0) && !p.kit.cocoon;

export function launchCocoon(o,start,dir,surface,roster) {
  const wall=surface.trace(start,dir,cocoon.range);
  Object.assign(o,{start,dir,length:wall?start.distanceTo(wall.pos):cocoon.range,solid:!!wall,traveled:0,radius:cocoon.radius});
  // Freeze a visual aim point at release, without locking the victim.
  // The shot can still miss a moving target or intercept another one.
  const {stop}=traceBodies(o,roster,o.length);
  o.aim=ray.at(stop,new Vector3());
  o.aimDistance=stop;
}

// Sweep only the segment travelled this tick. The target may have moved since release.
const ray=new Ray(),body=new Box3(),contact=new Vector3();
function traceBodies(o,roster,next) {
  ray.set(o.start,o.dir);
  let direct,stop=next;
  for(const q of roster) {
    if(!eligible(q,o)) continue;
    const y=feet(q);
    body.min.set(q.x-.29,y,q.z-.29);
    body.max.set(q.x+.29,y+1.82-.44*q.duck,q.z+.29);
    if(!ray.intersectBox(body,contact)) continue;
    const entry=body.containsPoint(o.start)?0:o.start.distanceTo(contact);
    const d=Math.max(entry,o.traveled);
    if(d>stop || (d===o.traveled && !body.containsPoint(ray.at(d,contact)))) continue;
    if(!direct || d<stop || q.slot<direct.slot) {direct=q;stop=d;}
  }
  return {direct,stop};
}
export function advanceCocoon(o,roster,ground) {
  const {direct,stop}=traceBodies(o,roster,Math.min(o.length,o.age*cocoon.speed));
  o.traveled=stop;
  if(!direct && stop<o.length) return;
  o.impact=ray.at(stop,new Vector3());
  o.travel=stop/cocoon.speed;
  o.floor=ground(o.impact.x,o.impact.z);
  o.burst=!!direct || o.solid;
  if(!o.burst) return;

  // Only the incoming ray tests cover. The blast measures to the vertical
  // body segment, including enemies on the far side of the impact surface.
  let target=direct,best=cocoon.radius+1e-8;
  if(!direct) for(const q of roster) {
    if(!eligible(q,o)) continue;
    const d=opticalDistance(o.impact,o.impact.y,q);
    if(d<best || (d===best && q.slot<target?.slot)) {target=q;best=d;}
  }
  if(!target || reflected(target,'cocoon')) return;
  const y=feet(target);
  Object.assign(o,{target,captive:target.kit,x:target.x,y,z:target.z,hp:cocoon.hp,w:1.32,h:2.46,d:1.32});
  o.box=new Box3(new Vector3(o.x-.66,y,o.z-.66),new Vector3(o.x+.66,y+o.h,o.z+.66));
  target.kit.cocoon=cocoon.life;
  return target;
}
