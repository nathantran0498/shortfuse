import {setupRanges} from '../agents/setup-ranges.js';
import {seamPoint} from '../maps/mount-surface.js';
import {intersectCover} from '../maps/wall-box.js';
import {Vector3,Ray,MathUtils} from '../../vendor/three.module.min.js';
import {distance,feet} from '../maps/arena.js';
import {noticeDevice,bypass,angleTo,turnToward,turnError} from './bot-ai.js';
import {metre} from '../effects/sand.js';

const wallRay=new Ray();
const aim=new Vector3(),screen=new Vector3(),edge=new Vector3();

// Test the near face, not the centre inside the solid. A nearer static
// obstacle can hide the panel just as it hides a player.
function exposed(eye,box,skills,p) {
  box.getCenter(aim);
  edge.copy(aim).sub(eye).normalize();
  if(!intersectCover(wallRay.set(eye,edge),box,aim)) return false;
  aim.addScaledVector(edge,-.008);
  return !skills.covered(eye,aim) && !skills.blocked(eye,aim,p);
}

export function navigationMap(p,skills,arena) {
  const known=[];
  let index=0;
  for(const o of skills.objects) {
    if(o.kind!=='wall' && !o.barrier) continue;
    const box=o.barrier||o.box;
    if(o.owner.team!==p.team && !o.spotted) {
      const eye=p.eyes.position;
      box.getCenter(aim);
      screen.copy(aim).project(p.eyes);
      const inView=!p.remote && !p.kit.flash && Math.abs(screen.x)<=1 && Math.abs(screen.y)<=1 &&
        Math.abs(screen.z)<=1 && (!p.scoped || Math.hypot(screen.x*p.eyes.aspect,screen.y)<=.88*Math.min(1,p.eyes.aspect));
      if(box.distanceToPoint(eye)<.56 || (inView && exposed(eye,box,skills,p))) o.spotted=true;
    }
    if(o.owner.team===p.team || o.spotted) known.push(index);
    index++;
  }
  return index?arena.knownMap(known):arena;
}

// Keep the authoritative device list on the perception side of the boundary.
// Behind walls, in smoke, outside the camera or invisible means no observation.
export function visibleDevice(p,skills) {
  if(p.remote || p.kit.flash || p.kit.stun) return;
  const eye=p.eyes.position;
  let best,nearest=Infinity;
  for(const o of skills.objects) {
    if(o.kind==='cocoon') continue; // Rescue timing is handled before ordinary devices.
    const seam=o.kind==='rift' && !o.barrier;
    if(!seam && (!o.box || o.hp===undefined)) continue;
    if(o.owner.team===p.team || !skills.detectable(o,p.team,seam?eye:p)) continue;
    if(seam) seamPoint(o,aim);
    else o.box.getCenter(aim);
    const d=eye.distanceTo(aim);
    if(d>=nearest || d>(o.kind==='wall'?6:18)) continue;
    screen.copy(aim).project(p.eyes);
    if(Math.abs(screen.x)>1 || Math.abs(screen.y)>1 || Math.abs(screen.z)>1 ||
        (p.scoped && Math.hypot(screen.x*p.eyes.aspect,screen.y)>.88*Math.min(1,p.eyes.aspect))) continue;
    if(skills.blocked(eye,aim,p)) continue;
    if(o.kind==='wall') {
      if(!exposed(eye,o.box,skills,p)) continue;
    } else if(skills.covered(eye,aim)) continue;
    nearest=d;best=o;
  }
  return best;
}

export function inspectDevice(p,skills,arena,now,dt,mode,random=Math.random) {
  const b=p.brain,o=visibleDevice(p,skills);
  if(!noticeDevice(b,o,dt*(.5+(p.mastery??.5)),mode,random)) return;
  if(b.detour?.until>now) return;
  const rift=o.kind==='rift';
  const stealth=mode==='quiet' && !o.trigger && (rift || ['alarm','trap','camera','sensor','atomizer','gate','gateEnd','interceptor'].includes(o.kind));
  if(stealth && b.scan.choice<.66 && now>=(b.retryAt||0)) {
    const hazard=rift?o.seam:o;
    const path=bypass(p,hazard,arena,o.kind==='alarm'?setupRanges.alarm.trigger*metre:1.35);
    if(path) {
      b.detour={path,origin:{x:hazard.x,z:hazard.z},until:now+(path.length===1?2.6:7),retreat:path.length===1};
      b.retryAt=now+12;
      p.plan=0;
      return;
    }
  }
  if(!rift) return o; // The seam is indestructible.
}

// Turn the actual camera. Recoil, spread, ammunition and cover still apply
// to each shot, including the final round that frees a teammate.
export function aimDevice(p,o,dt) {
  const rescue=o.kind==='cocoon';
  o.box.getCenter(aim);
  const range=distance(p,aim),grip=rescue?(p.mastery??.5):0;
  const yaw=angleTo(p,aim)-p.recoil.yaw*grip;
  turnToward(p,yaw,dt,true);
  const goal=Math.atan2(aim.y-feet(p)-1.63+.44*p.duck,range)-p.recoil.pitch*grip;
  if(rescue) p.scoped=p.guns[p.motion.slot]?.id==='m700' && range>5 && !p.motion.busy;
  p.pitch=MathUtils.damp(p.pitch,goal,14,dt);
  const tolerance=Math.min(.05,(rescue ? .35 : .1)/Math.max(.1,range));
  return Math.abs(p.pitch-goal)<tolerance && Math.abs(turnError(yaw,p.group.rotation.y))<tolerance;
}

export function detourGoal(p,now) {
  const plan=p.brain.detour;
  if(!plan) return;
  if(plan.until<=now) {p.brain.detour=null;p.plan=0;return;}
  if(distance(p,plan.path[0])<.22 && !plan.retreat) {
    plan.path.shift();p.plan=0;
    if(!plan.path.length) {p.brain.detour=null;return;}
  }
  return plan.path[0];
}
