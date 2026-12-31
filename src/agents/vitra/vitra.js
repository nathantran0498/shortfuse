import {feet,distance} from '../../maps/arena.js';
import {metre} from '../../effects/sand.js';
import {duration} from '../../effects/status-effects.js';

export const optics={mark:10,range:12.5,fuse:.75,sweep:.6,fade:.3};

// Called at application time, never while ticking an existing debuff. Damage
// is resolved separately, even for an attack which would also reveal.
export function reflected(p,effect) {
  const k=p.kit;
  if(!k.reflect || k[effect]) return false;
  k.reflect=0;
  k.shattered=true;
  return true;
}

// A continuous field counts once per entry, not once per simulation frame.
export function fieldContact(o,p,effect,inside) {
  const contacts=o.contacts?.[effect];
  if(!inside) {contacts?.delete(p.kit);return false;}
  if(contacts?.has(p.kit)) return contacts.get(p.kit);
  const applied=!reflected(p,effect);
  o.contacts??={};
  (o.contacts[effect]??=new WeakMap()).set(p.kit,applied);
  return applied;
}

// Distance to the nearest point on the target's vertical hit segment.
export function opticalDistance(center,y,p) {
  const bottom=feet(p);
  return Math.hypot(distance(center,p),Math.max(0,bottom-y,y-bottom-1.86+.44*p.duck));
}

export function opticsKit({onAbility,arena,blasts,roster,remove,pings,onPing,fx,sound}) {
  function recall(p,o) {
    // A new fortification can occupy a previously clear return point.
    if(!arena.clear(o.x,o.z,o.y) || arena.respectsBase?.(p,o.z)===false) return false;
    fx('depart',p,1);
    Object.assign(p,{x:o.x,z:o.z,height:o.height,ground:o.ground,rise:0,plan:0});
    arena.move?.(p,0,0);
    onAbility?.('moved',o,p);fx('arrive',o,1);sound('warp',o);remove(o);
    return true;
  }
  function sweep(wave,age) {
    const radius=wave.radius*Math.min(1,age/wave.sweep);
    for(const q of roster) {
      if(!q.hp || q.team===wave.owner.team || wave.hit.has(q)) continue;
      const y=feet(q);
      if(opticalDistance(wave,wave.y,q)>radius+1e-8) continue;
      wave.hit.add(q);onAbility?.('beam',wave,q);onAbility?.('detect',wave,q);
      if(!reflected(q,'weak')) q.kit.weak=duration.weak;
      const ping={x:q.x,y,z:q.z,team:wave.owner.team,slot:q.slot,life:1};
      pings.add(ping);onPing?.(ping);
    }
  }
  function advance(dt) {
    for(const w of blasts) if(w.kind==='optic' && w.age<w.sweep) {
      // The shared blast clock runs immediately after this step.
      sweep(w,w.age+dt);
    }
  }
  function update(o) {
    const p=o.owner;
    if(!p.hp || p.kit!==o.kit) {remove(o);return;}
    if(o.kind==='anchor') {
      if(o.age+1e-8>=optics.mark) remove(o);
      return;
    }
    p.kit.channel=Math.max(0,duration.channel-o.age);
    if(p.kit.channel>1e-8) return;
    p.kit.channel=0;
    const wave={kind:'optic',owner:p,x:p.x,y:feet(p)+.95,z:p.z,radius:optics.range*metre,
      age:Math.max(0,o.age-duration.channel),sweep:optics.sweep,duration:optics.sweep+optics.fade,hit:new Set()};
    blasts.add(wave);sweep(wave,wave.age);fx('burst',wave,wave.radius);sound('opticBurst',wave);remove(o);
  }
  return {recall,advance,update};
}
