import {distance,feet} from './arena.js';
import {metre} from './sand.js';
import {throwRange} from './throw-motion.js';
import {wardenSpec} from './warden-devices.js';
import {readyToIntercept,interceptPoint} from './warden.js';
import {Vector3} from './vendor/three.module.min.js';

const bearing=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const {Q,C,X}=wardenSpec;

// Use the player's full placement test, including both mounting surfaces and
// both buy boundaries. Prefer a line across the route, not along it.
export function wardenSetup(p,skills,watch,key,buying=false,entrance=null) {
  if(!watch || !p.kit[key] || !skills.preview) return false;
  const level=p.mastery??.5,forward=bearing(p,watch),gate=key==='E';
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
  for(const yaw of angles) {
    for(const pitch of gate?[-.075,-.15,-.36]:[-.34,-.72,-1.12,.04,.52,1.28]) {
      const {valid,at}=probe?probe(p,yaw,pitch,buying):skills.preview(p,gate?'gate':'interceptor',yaw,pitch,buying);
      if(!valid || !at) continue;
      let score=distance(at,watch);
      if(gate) {
        if(!at.end) continue;
        const mid={x:(at.x+at.end.x)/2,z:(at.z+at.end.z)/2};
        const parallel=Math.abs(Math.sin(approach)*at.normal.x+Math.cos(approach)*at.normal.z);
        const height=at.y-feet(p);
        if(height<.09 || height>1.63) continue;
        const across=Math.abs((mid.x-watch.x)*Math.cos(approach)-(mid.z-watch.z)*Math.sin(approach));
        const gap=Math.max(0,across-distance(at,at.end)/2);
        score=distance(mid,watch)+level*(3*parallel+2*gap+Math.abs(height-.85));
      } else {
        // Keep the unit off the obvious centre line while covering the choke.
        score+=level*(Math.abs(Math.cos(yaw-forward))*2+Math.max(0,score-Q.radius*metre));
      }
      candidates.push({score,yaw,pitch});
    }
  }
  // Shortlist on collision boxes before the more expensive mesh traces.
  candidates.sort((a,b)=>a.score-b.score);
  for(const {yaw,pitch} of candidates.slice(0,3)) {
    if(probe && !skills.preview(p,gate?'gate':'interceptor',yaw,pitch,buying).valid) continue;
    return skills.cast(p,key,yaw,pitch,buying);
  }
  return false;
}

// React only to a nearby visible projectile / recon device, or to known
// pressure in the installation's coverage. A remote switch needs no equip.
function threatened(p,skills,device,contact,worker,level) {
  if(contact && distance(device,contact)<(Q.radius+2*level)*metre) return true;
  if(level>.45 && worker?.team===p.team && distance(device,worker)<device.radius) return true;
  if(distance(p,device)>device.radius+5*level) return false;
  const eye=new Vector3(p.x,feet(p)+1.58,p.z);
  for(const o of skills.objects||[]) {
    if(o.owner?.team===p.team) continue;
    const spot=interceptPoint(o);
    if(!spot || distance(spot,device)>device.radius+level*2 ||
        (o.box && !skills.detectable?.(o,p.team,p))) continue;
    if(Math.cos(bearing(p,spot)-(p.group?.rotation.y??0))<.35) continue;
    if(!skills.covered?.(eye,spot) && !skills.blocked?.(eye,spot,p)) return true;
  }
  return false;
}

function toss(p,skills,key,goal,level) {
  const d=distance(p,goal),ult=key==='X',kind=ult?'disarm':'magnet';
  if(d<.6 || d>(throwRange+(ult?6:1))*metre || skills.separated?.(p,goal)) return false;
  const yaw=bearing(p,goal),base=Math.atan2(-1.45,Math.min(d,throwRange*metre));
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
  if(target || k.wait>0) return;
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
  if(!used && !planned && goal && !q && k.Q) used=wardenSetup(p,skills,goal,'Q');
  if(!used && !planned && !gate && k.E && (goal || site)) {
    const watch=goal||task?.watch||site;
    used=wardenSetup(p,skills,watch,'E');
  }
  k.wait=used?1.55-.76*level:.66-.39*level;
  return used;
}
