import {signalFor} from './radio-strategy.js';
import {distance,feet} from '../maps/arena.js';
import {handling} from '../weapons/recoil.js';
import {movementSpeed,walkSpeed} from '../core/movement.js';
import {currentGun} from '../weapons/loadout.js';
import {MathUtils} from '../../vendor/three.module.min.js';
import {handsBusy} from '../agents/hand-actions.js';
import {angleTo,turnToward,turnError,predict,trackKey,moveBot,laneVelocity,navigationPace} from './bot-ai.js';
import {detourGoal} from './bot-perception.js';
import {composure} from './bot-profile.js';
import {findCover} from './bot-combat.js';

const eyeHeight=p=>1.63+feet(p)-.44*p.duck;

// A solo probe exposes one shoulder. A timed partner or recent M700 shot
// can justify a wider swing, provided the path and sightline are clear.
export function peekCorner(p,clue,map,now) {
  const b=p.brain;
  if(!p.mastery || !clue || p.motion.reloading || p.remote) return;
  const coordinated=b.pair?.until>now && distance(b.pair.watch,clue)<4;
  if(b.protect && !coordinated) return;
  const sniper=now<b.boltWindow?.until && b.tracks.get(b.boltWindow.slot);
  const punish=sniper && distance(sniper,clue)<4;
  if(coordinated && now<b.pair.at) return p;
  if(coordinated && !b.pair.started) {
    b.pair.started=true;
    b.nextPeek=now;
  } else if(b.peek && now<b.peek.end && !punish) return now<b.peek.out?b.peek.edge:b.peek.origin;
  if((now<b.nextPeek && !punish) || distance(p,clue)>(punish?22:13)) return;
  b.nextPeek=now+.5;
  if(p.mastery<.35 || map.open(p,clue) || (!coordinated && !punish && Math.random()>p.mastery)) return;
  const yaw=angleTo(p,clue);
  const sign=coordinated?b.pair.side:1;
  const wide=punish || coordinated || (p.mastery>.65 && p.confidence>.3);
  const reach=wide && (!coordinated || sign<0 || punish)?1.7:.75;
  for(const k of [-sign*reach,sign*reach]) {
    const edge={x:p.x+k*Math.cos(yaw),z:p.z-k*Math.sin(yaw)};
    if(!map.clear(edge.x,edge.z) || !map.open(p,edge,.33) || !map.open(edge,clue)) continue;
    b.peek={edge,origin:{x:p.x,z:p.z},out:now+(wide?.46:.18),end:now+(wide?.82:.52)};
    if(punish) b.boltWindow=null;
    b.nextPeek=now+3;
    return edge;
  }
}

// After a kill, or when isolated against several seen threats, break the
// angle from the last sighting. Don't use any hidden attacker's position.
export function disengage(p,threat,now,arena,roster) {
  if(!p.brain || !p.hp || p.mastery==null || p.mastery<.3 || !threat) return;
  const b=p.brain;
  if(b.retryCover>now) return;
  b.retryCover=now+2;
  const exit=findCover(p,{x:threat.x,z:threat.z,y:(threat.ground??p.ground)+1.6},arena,roster);
  if(exit) {
    b.exit=exit;b.disengageUntil=now+(b.alone?1.65:1.1);
    b.peek=null;p.plan=0;
  }
}

export function retreat(p,plan,dt,arena) {
  const {goal,watch}=plan;
  p.plan=0;
  p.waypoint=null;
  if(goal) {
    const d=distance(p,goal),k=movementSpeed(p)/Math.max(d,.1);
    return moveBot(p,arena,(goal.x-p.x)*k,(goal.z-p.z)*k,dt,d);
  }
  const range=distance(p,watch);
  const k=plan.backpedal && range<8?movementSpeed(p)/Math.max(range,.1):0;
  return moveBot(p,arena,(p.x-watch.x)*k,(p.z-watch.z)*k,dt);
}

export function engage(p,target,plan,dt,map,arena,elapsed) {
  p.goal=null;
  p.plan=0;
  const range=distance(p,target);
  const track=p.brain.tracks.get(trackKey(p,target));
  // Hitscan at a pre-aimed corner: track the visible crossing itself.
  // Leading by a full stride here sends the burst past a close runner.
  const aim=p.mastery<.25 || p.brain.holding || p.brain.prepared?track:predict(track,elapsed,map);
  const skill=composure(p);
  const gun=currentGun(p);
  // Compensation moves the sight against the last kick. Never change the
  // gun profile, random dispersion, damage or the actual recoil accumulator.
  const grip=gun && p.recoil.id===gun.id && p.mastery!=null?
    skill*(1-handling[gun.id].sway*.16):0;
  turnToward(p,angleTo(p,aim)-p.recoil.yaw*grip,dt,true);
  const aimHeight=(p.mastery==null?1.23:1.17+.36*skill)-.4*target.duck+feet(target);
  p.pitch=MathUtils.damp(p.pitch,Math.atan2(aimHeight-eyeHeight(p),range)-p.recoil.pitch*grip,16,dt);
  if(handsBusy(p)) {
    if(p.brain.escape && plan) retreat(p,plan,dt,arena);
    return;
  }
  const dx=(target.x-p.x)/Math.max(.001,range),dz=(target.z-p.z)/Math.max(.001,range);
  if(p.motion.slot===3) {
    if(p.brain.escape && plan) {retreat(p,plan,dt,arena);return;}
    if(p.kit.stun || target.team===p.team || Math.abs(feet(target)-feet(p))>1.6) return;
    if(range<1.6) p.motion.attack(Math.random()<.48);
    else {
      const speed=movementSpeed(p);
      moveBot(p,arena,dx*speed,dz*speed,dt,range);
    }
    return;
  }

  if(!gun) return;
  p.scoped=gun.id==='m700' && range>5 && !p.motion.busy;
  const reach=gun.id==='m700'?35:gun.slot===2?21:gun.id==='mp5'?23:29;
  // Close the gap when out of range, then stop to group shots.
  const closing=range>reach-2;
  const stride=movementSpeed(p);
  const advance=closing?stride:range<2.3?-stride:0;
  const b=p.brain;
  if(!(b.stepUntil>elapsed)) {
    b.stepUntil=elapsed+.36+Math.random()*.57*(1.6-1.2*(p.mastery??.5));
    b.strafe=Math.random()<.18?0:b.strafe?-b.strafe:Math.random()<.5?1:-1;
  }
  const stopping=p.mastery==null?.115:.02+.14*skill;
  // Reaction and burst control affect the trigger, never the gun timer.
  const wait=Math.max(p.cooldown,(b.readyAt||0)-elapsed,(b.resumeAt||0)-elapsed);
  const pair=b.pair?.until>elapsed && distance(target,b.pair.watch)<4;
  if(pair) b.strafe=elapsed<b.pair.at?0:b.pair.side;
  // When set at the choke, stay planted for the opening burst rather
  // than strafing into the doorway before the weapon has settled.
  const steady=b.holding && elapsed<b.readyAt+.25 && range>3;
  const moving=steady || closing || wait<stopping?0:b.strafe;
  if(moving && !map.clear(p.x-dz*moving*.5,p.z+dx*moving*.5)) b.strafe=-moving;
  const strafe=moving===b.strafe?moving*stride:0;
  const speed=plan?retreat(p,plan,dt,arena):moveBot(p,arena,dx*advance-dz*strafe,dz*advance+dx*strafe,dt);
  const facing=Math.abs(turnError(angleTo(p,target),p.group.rotation.y));
  if(range>reach || facing>.18 || p.kit.flash || p.kit.stun) return;
  if(elapsed<b.readyAt || elapsed<b.resumeAt) return;
  if(p.mastery!=null && skill>.32 && range>5 && !plan && !closing && speed>2.6-1.9*skill) return;
  return {gun,speed,range};
}

export function navigate(p,mission,dt,mode,clue,map,arena,roster,order,objective,elapsed,left,patrolPoint) {
  const defuse=!!objective;
  const b=p.brain,task=order?.assignments.get(p);
  const assigned=defuse && (objective.carrier===p || mission===objective.position);
  const urgent=defuse && (objective.site?assigned || !p.team:!!p.team && left<22);
  const rear=task?.guardUntil>elapsed && task.rear && !assigned && !objective.site;
  const signal=signalFor(p,objective,elapsed);
  const nearbyCast=!clue?.cocoonFrom || distance(p,clue.cocoonFrom)<10;
  const investigate=nearbyCast && !b.protect && !signal && !task?.anchor && !task?.holdBomb && !task?.saving && !task?.waitFor && !task?.deny && !task?.trade && !task?.retake && !task?.decoy && elapsed>=(b.disengageUntil||0) && clue && !assigned && !urgent && !rear && !task?.flank &&
    distance(p,clue)<(order?11:17) && distance(p,clue)>.9;
  const detour=!urgent && !(objective?.carrier===p && mode==='rush') && detourGoal(p,elapsed);
  if(p.goal && distance(p,p.goal)<.45) p.goal=null;
  const peek=!clue?.cocoonFrom && !signal?.goal && (!task?.anchor || b.pair?.until>elapsed || b.boltWindow?.until>elapsed) && !urgent && !assigned && !detour && !task?.saving &&
    peekCorner(p,clue,map,elapsed);
  const goal=peek || detour || (investigate?clue:mission||p.goal||patrolPoint(p));
  const quiet=mode==='quiet'||!!detour;
  const hurry=task?.anchor && task.reinforce && distance(p,goal)>6;
  const speed=hurry?movementSpeed(p):quiet?movementSpeed(p,true):
    mode==='rush'?movementSpeed(p):navigationPace(p,clue,goal,urgent,defuse);
  b.quiet=speed<=walkSpeed;

  p.plan-=dt;
  if(peek || p.plan<=0 || (p.waypoint && distance(p,p.waypoint)<.12 && distance(p,goal)>.12)) {
    // Keep the next visible corner while the goal is stable. Dynamic cover
    // invalidates it immediately and moving contacts force a fresh route.
    const keep=b.routeGoal && distance(b.routeGoal,goal)<.25 && p.waypoint &&
      distance(p,p.waypoint)>.12 && map.open(p,p.waypoint,.33);
    if(peek || !keep) {
      p.waypoint=peek || map.next(p,goal);
      b.routeGoal=peek?null:{x:goal.x,z:goal.z};
    }
    p.plan=.36-.26*(p.mastery??.5);
  }
  const waypoint=p.waypoint||goal,d=distance(p,waypoint);
  if(d>.04 && p.waypoint || b.passing?.until>elapsed) {
    if((peek || detour) && d>.04) moveBot(p,arena,(waypoint.x-p.x)*speed/d,(waypoint.z-p.z)*speed/d,dt,d);
    else {
      const {vx,vz,yielding}=laneVelocity(p,roster,map,waypoint,speed,objective,elapsed);
      moveBot(p,arena,vx,vz,dt,yielding?Infinity:d);
    }
  } else {b.vx=b.vz=0;}
  const fallen=b.loss && elapsed<b.checkUntil && distance(p,b.loss)<16;
  const watching=rear?task.route[Math.max(0,task.index-3)]:signal?.watch||task?.watch;
  const posted=task?.anchor && !task.trade && distance(p,goal)<1.25;
  // Hearing changes the held angle even through cover. It grants neither
  // a visible target nor permission to leave the assigned post.
  const sound=clue?.sound && distance(p,clue.sound)>.18?clue.sound:null;
  let look=sound;
  if(!look && posted && !(clue && distance(p,clue)<6 && map.open(p,clue))) {
    const flank=task.guardDrop && task.flankWatch?.until>elapsed && task.flankWatch;
    look=signal?.watch||flank||task.look||watching;
  } else if(!look) {
    look=clue && distance(p,clue)>.55 && distance(p,clue)<20?clue:
      fallen?b.loss:task?.look && distance(p,task.look)>.5?task.look:detour?b.detour.origin:distance(p,goal)>.5?waypoint:watching;
  }
  if(!look || distance(p,look)<.18) {
    if(!(b.glanceUntil>elapsed)) {
      b.glanceUntil=elapsed+.65+Math.random()*1.1;
      b.glance=(p.team?Math.PI:0)+(Math.random()-.5)*1.8;
    }
    turnToward(p,b.glance,dt);
  } else {
    let yaw=angleTo(p,look);
    if(look===waypoint && d<2 && distance(waypoint,goal)>1)
      yaw+=MathUtils.clamp(turnError(angleTo(waypoint,goal),yaw),-.85,.85)*(1-d/2);
    turnToward(p,yaw,dt,!!sound);
  }
  // Only count a prepared angle while stationary, aligned and unoccupied.
  // Either side can set one up (including attackers guarding the bomb).
  if(order?.calls && look && Math.hypot(b.vx,b.vz)<.6 && !handsBusy(p) && !p.motion.busy &&
      !p.kit.flash && !p.kit.stun && Math.abs(turnError(angleTo(p,look),p.group.rotation.y))<.32) {
    if(!b.held || elapsed-b.held.last>.18 || Math.abs(turnError(b.held.yaw,p.group.rotation.y))>.34)
      b.held={since:elapsed,yaw:p.group.rotation.y};
    b.held.last=elapsed;
  } else b.held=null;
  const aimOffset=p.mastery==null?0:1.2+.42*composure(p)-1.63;
  const slope=look?Math.atan2(arena.ground(look.x,look.z)-feet(p)+aimOffset,Math.max(3,distance(p,look))):0;
  p.pitch=MathUtils.damp(p.pitch,slope-(p.mastery!=null?0:quiet&&!clue?.155:.045),7,dt);
}
