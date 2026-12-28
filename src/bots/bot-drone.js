import {angleTo,turnError} from './bot-ai.js';
import {distance} from '../maps/arena.js';
import {lensY} from '../effects/remote-effects.js';
import {defuseTime,checkpoint} from '../modes/pvp/objective.js';

function urgent(p,objective) {
  if(!objective) return false;
  if(objective.carrier===p || objective.worker===p) return true;
  if(!objective.site) return false;
  return p.team || objective.fuse<(objective.half?checkpoint:defuseTime)+4+distance(p,objective.position)/5;
}

// Plan from a copied call or a public map marker. The pilot needs protection
// and a usable first metre, but the destination can be around a corner.
export function launchDrone(p,skills,map,goal,objective,roster) {
  if(!goal || urgent(p,objective)) return false;
  const level=p.mastery??.5,d=distance(p,goal);
  if(d<5 || d>13+10*level || skills.separated?.(p,goal)) return false;
  const direct=map.open(p,goal,.33);
  if(direct && !roster.some(q=>q!==p && q.team===p.team && q.hp && !q.remote &&
      distance(q,p)<9 && distance(q,goal)<d+1)) return false;
  const next=direct?goal:map.next?.(p,goal);
  if(!next || distance(p,next)+distance(next,goal)>20+9*level) return false;
  const facing=angleTo(p,next);
  for(const offset of [0,.55,-.55,1.15,-1.15]) {
    const yaw=facing+offset;
    if(skills.preview && !skills.preview(p,'drone',yaw,0).valid) continue;
    return skills.cast(p,'C',yaw,0,false,goal);
  }
  return false;
}

// Keep route and sight history on the temporary device. Steering is separate
// from the lens so a drone can check the next corner while strafing.
export function pilotDrone(p,skills,dt,{map,objective,call,now}={}) {
  const o=p.remote,level=p.mastery??.5;
  if(p.hp<o.pilotHP || urgent(p,objective) || p.brain?.escape || o.age>3.2+4.6*level) {
    skills.remove(o);return;
  }
  if(o.kit.suppressed || o.kit.flash || o.kit.stun) return;
  const nav=o.patrol??={goal:{x:o.x-Math.sin(o.yaw)*12,z:o.z-Math.cos(o.yaw)*12}};
  const {goal}=nav;
  const seen=nav.seen;
  if(seen) {
    nav.firstSeen??=seen.at;
    if(call && Number.isFinite(now) && level>.45 && o.age-nav.firstSeen>.3-.22*level)
      call.pressUntil=Math.max(call.pressUntil||0,now+.65+level);
    if(o.age-nav.firstSeen>1.15-.75*level) {skills.remove(o);return;}
  }
  const arrived=distance(o,goal)<1.4;
  if(arrived) nav.arrived??=o.age;
  if(nav.arrived!=null && o.age-nav.arrived>.6+.8*level) {skills.remove(o);return;}
  if(!arrived && (!nav.next || o.age>=nav.review || distance(o,nav.next)<.28)) {
    if(nav.last && distance(o,nav.last)<.14) nav.stuck+=o.age-nav.last.at;
    else nav.stuck=0;
    if(nav.stuck>.65) {skills.remove(o);return;}
    nav.last={x:o.x,z:o.z,at:o.age};
    nav.review=o.age+.42-.29*level;
    nav.next=map?.next?map.next(o,goal):goal;
    if(!nav.next) {skills.remove(o);return;}
  }
  const next=nav.next||goal,heading=angleTo(o,next);
  const looking=seen || (arrived?goal:next);
  const sweep=seen?0:Math.sin(o.age*(3+level))*(arrived?1.1:.16+.27*level);
  const yaw=angleTo(o,looking)+sweep,limit=dt*(3+5*level);
  o.yaw+=Math.max(-limit,Math.min(limit,turnError(yaw,o.yaw)));
  const ground=map?.ground?.(looking.x,looking.z)??o.ground;
  const tilt=Math.atan2(ground+1.25-lensY(o),Math.max(3,distance(o,looking)));
  o.pitch+=(Math.max(-1.15,Math.min(.87,tilt))-o.pitch)*Math.min(1,dt*9);
  if(arrived || seen) return;
  const speed=Math.min(.66+.34*level,distance(o,next)/(8*dt));
  skills.drive(o,dt,speed*Math.sin(o.yaw-heading),-speed*Math.cos(o.yaw-heading));
}
