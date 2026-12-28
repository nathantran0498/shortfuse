import {knownTap} from './bot-concealment.js';
import {Vector3} from '../../vendor/three.module.min.js';
import {distance,feet} from '../maps/arena.js';
import {full,keys,pace} from '../agents/agents.js';
import {runSpeed} from '../core/movement.js';
import {angleTo,turnError} from './bot-ai.js';
import {handsBusy} from '../agents/hand-actions.js';
import {kindOf,metre,radii,throwRanges,satchelReady,inCastRange} from '../agents/skills.js';
import {beams,initBeam,hitsAgent} from '../effects/beams.js';
import {aftershock} from '../agents/coda/coda-motion.js';
import {surge,inSurge} from '../agents/speare/speare.js';
import {barrageDelay} from '../effects/zones.js';
import {checkpoint,defuseTime,plantTime,reach} from '../modes/pvp/objective.js';

// Select by delivery and effect, independently of which agent made the
// screen. New fields inherit the sight and projectile rules from skills.
const piercingFirst=['X',...keys.filter(key=>key!=='X')];
const personal=new Set(['reflect','armor','haste','calm']);
const throws=new Set(['satchel','shockorb','grenade','pressure','quicksand','flash','prism','magnet']);
const eye=p=>feet(p)+1.63-.44*p.duck;
const near=(reservation,goal,now)=>reservation?.until>now && distance(reservation,goal)<6;

function safeArea(allies,centre,radius,delay) {
  return allies.every(q=>{
    if(distance(q,centre)<=radius+.25) return false;
    const dx=(q.brain?.vx||0)*delay,dz=(q.brain?.vz||0)*delay;
    const t=Math.max(0,Math.min(1,((centre.x-q.x)*dx+(centre.z-q.z)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(q.x+dx*t-centre.x,q.z+dz*t-centre.z)>radius+.25;
  });
}

function throwPlan(p,kind,goal,yaw,map,allies,budget) {
  const skills=p.castSkills,d=distance(p,goal);
  if(!skills.predictThrow || d<5 || d>throwRanges[kind]*metre || skills.owned(p,kind)) return;
  const flash=kind==='flash'||kind==='prism';
  // Compensate for the forward bounce, then verify the actual detonation.
  const first=kind==='shockorb'||kind==='flash'?Math.max(2,d-3.9):d;
  const pitch=Math.atan2(map.ground(goal.x,goal.z)+.1-eye(p),first);
  const at=skills.predictThrow(p,kind,yaw,pitch);
  if(!at || distance(at,goal)>2.6 || Math.abs(at.y-map.ground(goal.x,goal.z))>1.9) return;
  const delay=.55+at.time+(kind==='satchel'?.5:kind==='pressure'?.8:0);
  if(delay+.15>=budget) return;
  if(flash) {
    // A flash must land on the far side. The screen protects the entry team.
    if(skills.screened(at,goal) || allies.some(q=>map.open(q,at,0,eye(q),at.y) && !skills.blocked(q,at))) return;
  } else if(kind!=='magnet' && !safeArea(allies,at,radii[kind]*metre,delay)) return;
  return {pitch};
}

function beamPlan(p,kind,goal,yaw,allies) {
  const start=new Vector3(p.x,eye(p),p.z);
  const dir=new Vector3(goal.x,goal.y,goal.z).sub(start);
  if(dir.length()>beams[kind].range*metre) return;
  const beam={kind,yaw};
  initBeam(beam,start,dir.normalize());
  if(allies.some(q=>q!==p && hitsAgent(beam,q))) return;
  return {pitch:Math.asin(dir.y)};
}

// These effects do not fly. They can interrupt behind a wall or after
// a cyclone closes over a previously heard defuse.
function ultimatePlan(p,kind,goal,yaw,map,allies,budget) {
  if(kind==='laser' && budget>beams.laser.delay+.25)
    return beamPlan(p,kind,goal,yaw,allies);
  if(kind==='barrage' && budget>barrageDelay+1.6 && inCastRange(p,goal) && map.clear(goal.x,goal.z) &&
      safeArea(allies,goal,radii.barrage*metre,barrageDelay)) return {pitch:0};
  if(kind==='aftershock' && budget>aftershock.delay+.7 && distance(p,goal)<aftershock.range &&
      Math.abs(feet(p)-map.ground(goal.x,goal.z))<=aftershock.height) return {pitch:0};
  if(kind==='surge' && budget>surge.delay+.25 && distance(p,goal)<surge.range) {
    const wave={x:p.x,z:p.z,dir:{x:-Math.sin(yaw),z:-Math.cos(yaw)}};
    if(!allies.some(q=>inSurge(q,wave))) return {pitch:0};
  }
}

// No opponent references or defuse progress. A tap is a copied sound event.
// Return true even on abstention so generic casting cannot override a veto.
export function entryUtility(p,call,task,bomb,mission,response,map,roster,now,left) {
  const skills=p.castSkills,k=p.kit,b=p.brain;
  if(!skills?.screened || p.remote || p.action || b.escape || task?.saving || map.inBase(p)) return false;
  const planted=bomb?.site,guard=planted && p.team && call;
  const tap=knownTap(p,guard),checking=guard && call.checkSlot===p.slot;
  const goalPoint=tap || (checking && bomb.position) || response?.push || mission || p.waypoint;
  if(!goalPoint || (!tap && !checking && (task?.waitFor || task?.anchor || now<b.disengageUntil))) return false;
  const d=distance(p,goalPoint);
  if(d<1 || d>23) return false;
  const yaw=angleTo(p,goalPoint);
  if(!tap && Math.abs(turnError(yaw,p.group.rotation.y))>.92) return false;
  const goal={x:goalPoint.x,z:goalPoint.z,y:map.ground(goalPoint.x,goalPoint.z)+1};
  const sealed=skills.separated(p,goal);
  const screen=!sealed && skills.screened(p,goal);
  if(!tap && !sealed && !screen && !skills.objects?.size) return false;
  const solid=!map.open(p,goal,0,eye(p),goal.y);
  if(!solid && !sealed && !screen) return false;
  // Only known temporary panels differ from the bare map. A room wall
  // alone isn't evidence of an opponent or a reason to use a charge.
  if(solid && !tap) {
    const base=(bomb?.arena||map).knownMap?.([]);
    if(!base?.open(p,goal,0,eye(p),goal.y)) return false;
  }
  if(k.suppressed || k.stun || k.flash || k.channel || k.pulling || k.dash || handsBusy(p) ||
      p.motion.reloading || now<b.keepUntil || now<b.entryRetry) return true;

  const satchel=p.hero==='Scout' && skills.owned?.(p,'satchel');
  const waiting=k.wait || now<b.entryUntil || (response?.spray && !tap);
  if(!satchel && waiting) return true;
  const allies=roster.filter(q=>q.hp && q.team===p.team);
  if(satchel && satchelReady(satchel) && distance(satchel,goal)<satchel.radius &&
      !skills.separated(satchel,goal) && safeArea(allies,satchel,satchel.radius,0)) {
    skills.burst(satchel);
    return true;
  }
  if(waiting) return true;
  const skill=p.mastery??.5;
  // Leave time to reach the objective. A half tap has a shorter deadline.
  const budget=tap?Math.min(left,(tap.half?checkpoint:defuseTime)-(now-tap.time)):left;
  const travel=Math.max(0,d-reach)/Math.max(.1,runSpeed(p)*pace(p));
  const retake=planted && !p.team && mission===bomb.position;
  if((retake && left<travel+(bomb.half?checkpoint:defuseTime)+1.2) ||
      (bomb?.carrier===p && left<travel+plantTime+1) || (tap && now-tap.time<.4-.28*skill)) return true;
  if(!tap) {
    if(!near(b.entryGoal,goal,now)) b.entryGoal={...goal,ready:now+.38-.3*skill,until:now+1.2};
    if(now<b.entryGoal.ready) return true;
  }
  b.entryRetry=now+.22;
  const reserved=call?.reserved;
  // Keep one gun covering the initial crossing. Don't send a second
  // explosive into the same pocket during the first player's wind-up.
  const covering=tap && call.coverSlot===p.slot && now-tap.time<.85;
  const crowded=['entry','damage','blind','stun','slow'].some(type=>near(reserved?.[type],goal,now));
  const priority=tap && (solid || sealed)?piercingFirst:keys;
  for(const key of priority) {
    if(!k[key] || (key==='X' && (!tap || k.X<full(p)))) continue;
    const kind=kindOf(p,key),self=personal.has(kind);
    let plan;
    if(self) {
      if(k[kind] || covering || (guard && !checking) || (solid && !tap) || d<3 || budget<travel+1) continue;
      plan={pitch:0};
    } else {
      if(crowded || covering || budget<1 || (tap && now-tap.time>2.2)) continue;
      if(key==='X') {
        plan=ultimatePlan(p,kind,goal,yaw,map,allies,budget);
      } else if(!sealed && (!solid || kind==='warp')) {
        if(kind==='warp'||kind==='mistJet') plan=beamPlan(p,kind,goal,yaw,allies);
        if(throws.has(kind) && (tap || (kind!=='grenade' && kind!=='quicksand')))
          plan=throwPlan(p,kind,goal,yaw,map,allies,budget);
      }
    }
    if(!plan || !skills.cast(p,key,yaw,plan.pitch,false,goal)) continue;
    if(call && !self) {
      call.reserved??={};
      call.reserved.entry={...goal,until:now+(key==='X'?4:2.4)};
    }
    b.entryUntil=now+3;
    k.wait=1.4;
    return true;
  }
  return true;
}
