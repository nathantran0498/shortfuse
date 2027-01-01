import {incomingCocoon,cocoonMargin} from './bot-cocoon.js';
import {distance,feet} from '../maps/arena.js';
import {beams,hitsAgent} from '../effects/beams.js';
import {barrageDelay,barrageDuration} from '../effects/zones.js';
import {checkpoint,defuseTime,plantTime} from '../modes/pvp/objective.js';
import {angleTo,turnError} from './bot-ai.js';

// Respect the same warnings as the player. Never track an untriggered alarm,
// an unseen projectile or a grenade on a different floor.
function warning(p,o,map,skills) {
  if(o.disabled || o.flying || o.owner===p && o.kind==='laser') return false;
  if(o.kind==='laser') return o.owner.hp && o.age<beams.laser.delay && hitsAgent(o,p);
  const d=distance(p,o);
  if(d>o.radius+4) return false;
  if(o.kind==='disarm') return o.owner.team!==p.team && p.kit.disarmWarning>0 &&
    !!p.guns?.[1] && !p.kit.disarmed && p.kit.disarmWarning<2.3+2.5*(p.mastery??.5);
  if(o.kind==='barrage') return o.age<barrageDelay+barrageDuration;
  if(o.kind==='alarm') {
    if(!o.trigger || o.trigger<=o.age || Math.abs(feet(p)-map.ground(o.x,o.z))>o.radius) return false;
    if(!p.kit.deaf && !skills.separated?.(p,o)) return true;
  }
  if(o.kind==='grenade') {
    if(Math.abs(feet(p)-o.y)>1.9) return false;
    if(d<=o.radius || p.brain.warning?.source===o) return true;
  }
  return !p.kit.flash && Math.abs(turnError(angleTo(p,o),p.group.rotation.y))<.87 &&
    map.open(p,o,0,feet(p)+1.63,o.y+.1) && !skills.blocked?.(p,o,p);
}

function margin(o,q,map) {
  if(o.kind==='cocoon') return cocoonMargin(o,q.height!=null?q:{...q,duck:0,height:0,ground:map.ground(q.x,q.z)});
  if(o.kind==='laser') {
    const point={x:q.x,z:q.z,duck:0,height:0,ground:map.ground(q.x,q.z)};
    return hitsAgent(o,point)?-1:1;
  }
  return distance(o,q)-o.radius;
}

// Test walkable exits around the bot. Prefer the shortest exit that clears
// every overlapping effect. In a corner take the path reducing exposure most.
function exitPoint(p,hazards,map,roster,mission) {
  const first=hazards[0],beam=first.kind==='laser';
  const away=first.kind==='cocoon'?Math.atan2(-first.dir.z,first.dir.x):beam?first.yaw+Math.PI/2:angleTo(first,p);
  const bearing=mission?angleTo(p,mission):p.group.rotation.y;
  let best,top=-Infinity;
  const near=hazards.some(o=>margin(o,p,map)<.35);
  const yaw=near?away:bearing;
  for(let i=0;i<16;i++) {
    const angle=yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
    const x=-Math.sin(angle),z=-Math.cos(angle);
    for(const r of [1.2,2,3,4,5,6.4,7.5]) {
      const q={x:p.x+r*x,z:p.z+r*z};
      if(!map.clear(q.x,q.z) || map.respectsBase?.(p,q.z)===false || !map.open(p,q,.33)) break;
      let clearance=Infinity,enter=false;
      for(const o of hazards) {
        if(o.kind!=='laser' && o.kind!=='cocoon') {
          const t=Math.max(0,Math.min(r,(o.x-p.x)*x+(o.z-p.z)*z));
          if(Math.hypot(p.x+t*x-o.x,p.z+t*z-o.z)<Math.min(o.radius,distance(p,o))-.05) {enter=true;break;}
        }
        clearance=Math.min(clearance,margin(o,q,map));
      }
      if(enter) break;
      if(roster.some(a=>a!==p && a.hp && a.team===p.team && distance(a,q)<.85)) continue;
      const score=Math.min(.65,clearance)*6-r*(near?1:.12)+Math.cos(angle-bearing)*(near?.3:2);
      if(score>top) {best=q;top=score;}
      if(clearance>.5) break;
    }
  }
  return best;
}

export function avoidDanger(p,skills,map,roster,objective,mission,now,left) {
  const b=p.brain;
  b.escape=null;
  if(p.remote || p.kit.stun || p.kit.pulling || p.kit.channel) return;
  const active=[];
  for(const o of skills.objects) {
    if(o.kind==='cocoon') {
      if(incomingCocoon(p,o,skills)) active.push(o);
      continue;
    }
    if(o.kind!=='laser' && o.kind!=='barrage' && o.kind!=='grenade' && o.kind!=='alarm' && o.kind!=='disarm') continue;
    if(warning(p,o,map,skills)) active.push(o);
  }
  if(!active.length) {b.warning=null;return;}
  if(!active.includes(b.warning?.source)) {
    b.warning={source:active[0],ready:now+.12+.34*(1-(p.mastery??.5))};
  }
  const alert=b.warning;
  if(now<alert.ready) return;
  const working=objective?.worker===p;
  if(working) {
    const total=p.team?plantTime:defuseTime;
    const restart=total-(!p.team && objective.half?checkpoint:0);
    if(left<restart+1.5 || total-objective.progress<.32) return;
  }
  const hit=active.some(o=>margin(o,p,map)<.3);
  const goal=p.waypoint||mission;
  if(!hit) {
    if(!goal || working || p.target!=null) return;
    const d=Math.max(.01,distance(p,goal)),k=Math.min(1,2.6/d);
    const next={x:p.x+k*(goal.x-p.x),z:p.z+k*(goal.z-p.z)};
    if(!active.some(o=>margin(o,next,map)<.25)) return;
  }
  if(!alert.goal || now>=alert.review || distance(p,alert.goal)<.35 ||
      !map.open(p,alert.goal,.33) || alert.count!==active.length) {
    alert.goal=exitPoint(p,active,map,roster,goal);
    alert.review=now+.35;alert.count=active.length;
  }
  if(!alert.goal) return;
  b.escape=alert.goal;
  if(working) objective.interrupt(p);
  p.plan=0;
}
