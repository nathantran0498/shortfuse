import {Vector3,Ray} from '../../vendor/three.module.min.js';
import {rate} from '../agents/agents.js';
import {cocoon} from '../agents/suture/cocoon.js';
import {cocoonRelease} from '../agents/cast-motion.js';
import {distance,feet} from '../maps/arena.js';
import {opticalDistance} from '../agents/vitra/vitra.js';
import {angleTo} from './bot-ai.js';
import {cameraSeesPoint} from './spotting.js';
import {damageAt,guns} from '../weapons/loadout.js';

// Aim at a surface near the predicted feet. A sidestep can dodge the direct
// ray, but the ground or the near face of a wall can still trigger the burst.
export function castCocoon(p,skills,target,{now,map,objective}={}) {
  const b=p.brain,hidden=target===b?.lastSeen;
  if(p.kit.flash || p.kit.paranoia || p.kit.stun || target.team===p.team ||
     target.kit?.cocoon || target.kit?.reflect || target.shield || now<b?.readyAt) return false;
  if(hidden?(now-target.time>.65 || now==null):!(target.hp>0)) return false;
  const d=distance(p,target),working=!hidden && objective?.worker===target;
  if(d>cocoon.range || (!working && !hidden && d<6) || skills.separated?.(p,target)) return false;
  if(now<b?.cocoonRetry) return false;
  if(b && now!=null) b.cocoonRetry=now+.15;
  const track=b?.tracks.get(target.slot);
  const goal={x:target.x,z:target.z,height:target.height||0,ground:target.ground||0,duck:target.duck||0};
  if(!hidden && !working && track?.kind==='sight' && now-track.time<.1) {
    const lead=(cocoonRelease+d/cocoon.speed)*(.6+.4*(p.mastery??.5));
    const next={x:target.x+lead*track.vx,z:target.z+lead*track.vz};
    if(map?.clear(next.x,next.z) && map.open(target,next,.3) && distance(p,next)<cocoon.range) {
      goal.x=next.x;goal.z=next.z;goal.ground=map.ground(next.x,next.z);
    }
  }
  const yaw=angleTo(p,goal),eye=feet(p)+1.63-.44*p.duck;
  const reach=Math.sqrt(Math.max(0,cocoon.range**2-(goal.ground-eye)**2));
  const pitch=Math.atan2(goal.ground-eye,Math.min(reach-.02,distance(p,goal)+.1));
  const at=skills.preview(p,'cocoon',yaw,pitch).at;
  if(!at || opticalDistance(at,at.y,goal)>cocoon.radius) return false;
  return skills.cast(p,'X',yaw,pitch,false,goal);
}

const point=new Vector3(),ray=new Ray(),noBoxes=[];
function visible(p,skills,at) {
  return cameraSeesPoint(p.eyes,p.scoped,noBoxes,at,(a,b)=>skills.blocked(a,b,p)||skills.covered(a,b));
}

// Predict only from the travelling bolt and terrain. The visual aim point
// can depend on another actor, so it must not be used to predict collisions.
export function cocoonMargin(o,q) {
  const {start,dir,traveled,length}=o;
  const along=((q.x-start.x)*dir.x+(q.z-start.z)*dir.z)/Math.max(.001,dir.x**2+dir.z**2);
  point.copy(start).addScaledVector(dir,Math.max(traveled,Math.min(length,along)));
  const line=opticalDistance(point,point.y,q)-.42;
  if(!o.solid) return line;
  point.copy(start).addScaledVector(dir,length);
  return Math.min(line,opticalDistance(point,point.y,q)-cocoon.radius);
}

export function incomingCocoon(p,o,skills) {
  if(o.impact || o.owner.team===p.team || p.kit.flash || !p.eyes || cocoonMargin(o,p)>1.6) return false;
  return visible(p,skills,point.copy(o.start).addScaledVector(o.dir,o.traveled));
}

// A nearby duel takes precedence. Against a distant threat a short finishing
// burst can be worth it. Estimate time from the actual magazine and weapon.
export function rescueCocoon(p,skills,roster,target,clue,now,urgent) {
  const b=p.brain,k=p.kit;
  const previous=b.rescue;
  b.rescue=null;
  if(!p.eyes || !skills?.objects?.size || urgent || b.escape || p.remote || k.stun || k.flash ||
     k.channel || k.paranoia || k.cocoon || p.motion.reloading) return;
  const item=!k.disarmed && p.guns[1]?.ammo?p.guns[1]:p.guns[2];
  if(!item?.ammo) return;
  const gun=guns[item.id],enemy=target?distance(p,target):Infinity;
  if(enemy<9 || (clue?.sound && now-clue.sound.time<.55 && distance(p,clue.sound)<9)) return;
  let best,score=Infinity;
  for(const o of skills.objects) {
    if(o.kind!=='cocoon' || !o.hp || o.owner.team===p.team || o.target?.team!==p.team ||
       !o.captive?.cocoon || o.target===p) continue;
    const eye=p.eyes.position,center=o.box.getCenter(point),range=eye.distanceTo(center);
    if(range>30 || !visible(p,skills,center)) continue;
    ray.set(eye,ray.direction.subVectors(center,eye).normalize());
    if(skills.intersect(ray,range)?.o!==o) continue;
    const shots=Math.ceil(o.hp/damageAt(gun,range).body);
    const delay=previous?.shell===o?previous.ready:now+.16+.3*(1-(p.mastery??.5));
    const speed=rate(p);
    const time=Math.max(0,delay-now,(p.cooldown||0)/speed,(p.bolt||0)/speed)+(shots-1)*gun.delay/speed;
    if(time+.12>=o.captive.cocoon || (enemy<17 && (shots>2 || shots>item.ammo))) continue;
    // Let the first shooter work while others watch the lane, unless the
    // shooter needs help to break it before release.
    if(roster.some(q=>q!==p && q.hp && q.team===p.team && q.brain?.rescue?.shell===o &&
        q.brain.rescue.until>now && q.brain.rescue.sufficient)) continue;
    const cost=time+range*.025+(shots>item.ammo?1:0);
    if(cost<score) {
      score=cost;
      best={shell:o,ready:delay,until:now+.12,sufficient:shots<=item.ammo && time<1.1};
    }
  }
  b.rescue=best;
  if(best && now>=best.ready) return best.shell;
}
