import {distance,feet} from '../maps/arena.js';
import {metre} from '../effects/sand.js';
import {throwRange,throwHeight} from '../agents/throw-motion.js';
import {setupRanges} from '../agents/setup-ranges.js';
import {wardenSpec} from '../agents/warden/warden-devices.js';
import {readyToIntercept,interceptPoint} from '../agents/warden/warden.js';
import {Vector3} from '../../vendor/three.module.min.js';

const bearing=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const {Q,C,X}=wardenSpec;

// Sample the threshold, the near side and incoming arcs. A high mounting
// point can have less usable range or lose the whole lane behind a lintel.
function laneSamples(skills,watch,approach,level) {
  const dx=-Math.sin(approach),dz=-Math.cos(approach);
  const probes=[[0,0,1.35],[2.8,0,1.8],[-1.6,0,.55]];
  if(level>.32) probes.push([1,1.25,1.45],[1,-1.25,1.45]);
  if(level>.65) probes.push([4.5,0,2.35],[.5,0,.4]);
  return probes.map(([along,side,height])=>{
    const x=watch.x+dx*along+dz*side,z=watch.z+dz*along-dx*side;
    return new Vector3(x,(skills.ground?.(x,z)??0)+height,z);
  });
}

function dockScore(at,skills,watch,lane,level) {
  const gap=distance(at,watch);
  const visible=skills.canIntercept?lane.filter(point=>skills.canIntercept(at,point)).length:lane.length;
  if(!visible) return Infinity;
  const high=at.normal?.y<-.8;
  // Better sentries value a clear cross-section over a floor placement
  // on the exact marker. Low ceilings are easier to spot and shoot out.
  const height=at.y-(skills.ground?.(at.x,at.z)??0);
  const elevation=high?Math.min(1,height/(3.5*metre)):0;
  return gap*(1-.58*level)+(1-visible/lane.length)*(4+11*level)
    + (high?2.4:0)-elevation*level*6.5;
}

function ceilingAngles(p,skills,watch,approach,level,consider) {
  if(!skills.ceilingAt) return;
  const eye=feet(p)+1.63-.44*(p.duck||0);
  const samples=2+Math.round(5*level);
  // Start at the doorway and work back toward the defending post.
  for(let i=0;i<samples;i++) {
    const t=i/samples;
    for(const side of level>.45?[0,-1.15,1.15]:[0]) {
      const x=watch.x+(p.x-watch.x)*t+side*Math.cos(approach);
      const z=watch.z+(p.z-watch.z)*t-side*Math.sin(approach);
      const y=skills.ceilingAt(x,z);
      if(!(y>eye)) continue;
      const yaw=bearing(p,{x,z}),pitch=Math.atan2(y-eye,Math.hypot(p.x-x,p.z-z));
      if(pitch<=1.35) consider(yaw,pitch);
    }
  }
}

// Use the player's full placement test, including both mounting surfaces and
// both buy boundaries. Prefer a line across the route, not along it.
export function wardenSetup(p,skills,watch,key,buying=false,entrance=null) {
  if(!watch || !p.kit[key] || !skills.preview) return false;
  const level=p.mastery??.5,forward=bearing(p,watch),gate=key==='E';
  if(!gate && distance(p,watch)>(setupRanges.interceptor.place+Q.radius)*metre+2) return false;
  const candidates=[],probe=gate?skills.gateProbe:skills.dockProbe;
  const approach=entrance?bearing(watch,entrance):forward;
  const turns=gate?[1.57,-1.57,1.14,-1.14,.76,-.76,2,-2,.4,-.4,2.48,-2.48,0,3.14]:
    [0,.68,-.68,1.3,-1.3,2.1,-2.1,3.14];
  const count=Math.ceil(turns.length*(.36+.64*level));
  const angles=turns.slice(0,count).map(delta=>forward+delta);
  if(gate && level>.2) {
    // Aim at both sides of the reported lane, including narrow door frames
    // near the limit of the handheld emitter's reach.
    for(const side of [-1,1]) for(const width of [1.1,2.4,wardenSpec.E.span*metre/2]) {
      angles.push(bearing(p,{x:watch.x+side*width*Math.cos(approach),z:watch.z-side*width*Math.sin(approach)}));
    }
  }
  const lane=!gate && laneSamples(skills,watch,approach,level);
  const kind=gate?'gate':'interceptor';
  function consider(yaw,pitch) {
    const {valid,at}=probe?probe(p,yaw,pitch,buying):skills.preview(p,kind,yaw,pitch,buying);
    if(!valid || !at) return;
    let score;
    if(gate) {
      if(!at.end) return;
      const mid={x:(at.x+at.end.x)/2,z:(at.z+at.end.z)/2};
      const parallel=Math.abs(Math.sin(approach)*at.normal.x+Math.cos(approach)*at.normal.z);
      const height=at.y-feet(p);
      if(height<.09 || height>1.63) return;
      const across=Math.abs((mid.x-watch.x)*Math.cos(approach)-(mid.z-watch.z)*Math.sin(approach));
      const gap=Math.max(0,across-distance(at,at.end)/2);
      score=distance(mid,watch)+level*(3*parallel+2*gap+Math.abs(height-.85));
    } else score=dockScore(at,skills,watch,lane,level);
    if(Number.isFinite(score)) candidates.push({score,yaw,pitch});
  }
  if(!gate) ceilingAngles(p,skills,watch,approach,level,consider);
  for(const yaw of angles)
    for(const pitch of gate?[-.075,-.15,-.36]:[-.34,-.72,-1.12,.04,.52,1.28]) consider(yaw,pitch);
  // Shortlist on collision boxes before the more expensive mesh traces.
  candidates.sort((a,b)=>a.score-b.score);
  for(const {yaw,pitch} of candidates.slice(0,gate?3:3+Math.round(2*level))) {
    if(probe) {
      const {valid,at}=skills.preview(p,kind,yaw,pitch,buying);
      if(!valid || (!gate && !Number.isFinite(dockScore(at,skills,watch,lane,level)))) continue;
    }
    return skills.cast(p,key,yaw,pitch,buying);
  }
  return false;
}

// React only to a nearby visible projectile / recon device, or to known
// pressure in the installation's coverage. A remote switch needs no equip.
function threatened(p,skills,device,contact,worker,level) {
  if(contact && distance(device,contact)<(Q.radius+2*level)*metre) {
    const {x,z}=contact;
    const arc=new Vector3(x,(skills.ground?.(x,z)??0)+1.6,z);
    if(level<.45 || !skills.canIntercept || skills.canIntercept(device,arc)) return true;
  }
  if(level>.45 && worker?.team===p.team && distance(device,worker)<device.radius) return true;
  if(distance(p,device)>device.radius+5*level) return false;
  const eye=new Vector3(p.x,feet(p)+1.58,p.z);
  for(const o of skills.objects||[]) {
    if(o.owner?.team===p.team) continue;
    const spot=interceptPoint(o);
    if(!spot || distance(spot,device)>device.radius+level*2 ||
        (o.box && !skills.detectable?.(o,p.team,p))) continue;
    if(Math.cos(bearing(p,spot)-(p.group?.rotation.y??0))<.35) continue;
    if(skills.covered?.(eye,spot) || skills.blocked?.(eye,spot,p)) continue;
    if(level<.45 || !skills.canIntercept || skills.canIntercept(device,spot)) return true;
    if(o.velocity && skills.canIntercept(device,spot.clone().addScaledVector(o.velocity,.15))) return true;
  }
  return false;
}

function toss(p,skills,key,goal,level) {
  const d=distance(p,goal),ult=key==='X',kind=ult?'disarm':'magnet';
  if(d<.6 || d>(throwRange+(ult?6:1))*metre || skills.separated?.(p,goal)) return false;
  const yaw=bearing(p,goal),base=Math.atan2(-throwHeight,Math.min(d,throwRange*metre));
  let pitch=base;
  if(skills.predictThrow) {
    let best=Infinity;
    // A sticky charge on the near wall is useful if its wave reaches the site.
    for(const delta of level>.65?[0,.09,-.09,.24]:level>.3?[0,.09]:[0]) {
      const at=skills.predictThrow(p,kind,yaw,base+delta);
      if(!at) continue;
      const miss=distance(at,goal);
      if(miss<best) {best=miss;pitch=base+delta;}
      if(best<.8) break;
    }
    if(best>(ult?X.radius*.78:C.radius*.9)*metre) return false;
  }
  return skills.cast(p,key,yaw,pitch,false,goal);
}

export function wardenDecision(p,skills,{target,clue,task,site,slot,objective,prep,retake,deny,now,dt,roster=[]}) {
  const k=p.kit,level=p.mastery??.5;
  if(k.stun || k.flash || k.suppressed || k.channel || k.pulling || p.action) return;
  const brain=p.brain??={};
  const q=skills.owned?.(p,'interceptor'),gate=skills.owned?.(p,'gate');
  const trip=gate?.trigger && !gate.disabled?{x:(gate.x+gate.end.x)/2,z:(gate.z+gate.end.z)/2}:null;
  const contact=target||trip||clue||task?.screen;
  if(readyToIntercept(q) && threatened(p,skills,q,contact,objective?.worker,level)) {
    brain.interceptDelay=(brain.interceptDelay||0)+dt;
    if(brain.interceptDelay>=.055+.37*(1-level) && skills.cast(p,'Q',0,0)) {
      brain.interceptDelay=0;
      return true;
    }
  } else brain.interceptDelay=0;
  // Never take a device out in the middle of a duel. Probe geometry at
  // decision intervals, not once per rendered frame.
  if(target || skills.keepGun || k.wait>0) return;
  const execute=prep||retake||deny;
  const goal=trip||clue||task?.screen||(execute?site:null);
  const planned=slot?.key==='C';
  if(!goal && !planned && !objective?.site) return;
  const ready=planned && now>=slot.at;
  const nearby=goal && roster.some(a=>a!==p && a.hp && a.team===p.team && distance(a,goal)<15);
  const enoughTime=(objective?.fuse??Infinity)>X.fuse+X.sweep+1;
  const useX=goal && k.X>=8 && enoughTime && !deny &&
    (!trip || !k.C) && (execute || !task || level<.38 || nearby || trip || task.screen);
  let used=false;
  if(useX && !ready) used=toss(p,skills,'X',goal,level);
  if(!used && k.C && (!planned || ready || trip || deny) && (goal || ready)) {
    const point=trip || (ready?site:goal);
    if(ready || trip || deny || clue || task?.screen || (retake && level>.3))
      used=toss(p,skills,'C',point,level);
  }
  if(!used && !planned && goal && !q && k.Q) {
    const door=!p.team && task?.door;
    const lane=door && distance(door.edge,goal)<6 && distance(p,door.edge)<10;
    used=wardenSetup(p,skills,lane?door.edge:goal,'Q',false,lane?door.smoke:null);
  }
  if(!used && !planned && !gate && k.E && (goal || site)) {
    const watch=goal||task?.watch||site;
    used=wardenSetup(p,skills,watch,'E');
  }
  k.wait=used?1.55-.76*level:.66-.39*level;
  return used;
}
