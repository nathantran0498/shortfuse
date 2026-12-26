import {distance,feet} from './arena.js?v=combat1';
import {guns} from './loadout.js?v=armory1';
import {reload} from './inventory.js?v=combat1';

// Keep the head and both shoulders behind solid geometry. Smoke alone
// doesn't stop bullets, and the navigation map only knows observed panels.
export function sheltered(map,point,enemy) {
  const y=map.ground(point.x,point.z);
  if(map.open(enemy,point,0,enemy.y,y+1.8)) return false;
  const k=.29/Math.max(.01,distance(point,enemy));
  const dx=(point.z-enemy.z)*k,dz=(enemy.x-point.x)*k;
  for(const side of [-1,1]) {
    const shoulder={x:point.x+side*dx,z:point.z+side*dz};
    if(map.open(enemy,shoulder,0,enemy.y,y+1.37)) return false;
  }
  return true;
}

// A retreat must be reachable in a straight sprint. Try nearby lateral
// steps first, then wider arcs, avoiding a teammate's chosen position.
export function findCover(p,enemy,map,roster) {
  const range=distance(p,enemy),away=Math.atan2(p.z-enemy.z,p.x-enemy.x);
  for(const radius of [1,2,3.5,5.5]) {
    let best,score=Infinity;
    for(let i=-5;i<=5;i++) {
      const a=away+i*Math.PI/8;
      const q={x:p.x+radius*Math.cos(a),z:p.z+radius*Math.sin(a)};
      if(!map.clear(q.x,q.z) || map.inBase({...q,team:1-p.team}) ||
         !map.open(p,q,.33) || !sheltered(map,q,enemy)) continue;
      if(roster.some(ally=>ally!==p && ally.hp && ally.team===p.team &&
        (distance(q,ally)<.8 || (ally.brain?.cover && distance(q,ally.brain.cover)<.8)))) continue;
      const cost=Math.abs(range-distance(q,enemy))+Math.max(0,range-distance(q,enemy));
      if(cost<score) {best=q;score=cost;}
    }
    if(best) return best;
  }
}

// The caller keeps aiming and can fire the pistol throughout the retreat.
// Return a movement override only when breaking contact or holding cover.
export function prepareWeapon(p,target,now,map,roster,urgent,clue) {
  const b=p.brain,{motion}=p,primary=p.kit?.disarmed?null:p.guns[1],pistol=p.guns[2];
  if(target) b.threat={x:target.x,z:target.z,y:feet(target)+1.63-.44*target.duck,time:now};
  if(b.threat && now-b.threat.time>3.5) b.threat=null;
  const enemy=b.threat;
  const main=(primary?.ammo || primary?.reserve)?primary:pistol;
  if(!main?.ammo && !main?.reserve) {
    b.cover=null;
    motion.equip(3);
    return;
  }
  const low=main.reserve && main.ammo<=guns[main.id].capacity*.35;
  const emptyBackup=primary?.ammo && pistol?.ammo===0 && pistol.reserve;
  const safe=(low || emptyBackup) && enemy && !target && !p.height && sheltered(map,p,enemy);
  const quiet=safe || (!enemy && !clue);
  const pressed=target || (enemy && !safe && now-enemy.time<.75);
  const backup=main===primary && !primary.ammo && pistol?.ammo;
  // Restore an empty backup only once the primary is ready. A fresh
  // contact immediately cancels this maintenance and brings up the rifle.
  const refillBackup=emptyBackup && !low && !urgent && quiet && !target;
  const slot=refillBackup || (backup && (pressed || urgent))?2:main.slot;
  if(motion.slot!==slot) {
    b.burst=0;
    motion.equip(slot);
  }
  // Don't start a partial reload in a firefight. With no loaded gun left,
  // start reloading on the move and let the normal animation transfer ammo.
  const item=p.guns[slot];
  if(!item.ammo || (low && slot===main.slot && !urgent && quiet)) {
    if(motion.active!=='AKFire' && motion.active!=='Fire') reload(p);
  }
  if(!enemy || !(low || refillBackup) || urgent || p.height) {b.cover=null;return;}
  if(safe) {
    b.cover=null;
    return {watch:enemy,hold:true};
  }
  if(main.ammo && !motion.reloading) {b.cover=null;return;}
  // Bound the search cost and reconsider a moving threat or destroyed wall.
  if(!(b.coverCheck>now)) {
    b.coverCheck=now+.35;
    if(!b.cover || distance(p,b.cover)<.15 || !map.clear(b.cover.x,b.cover.z) ||
        !map.open(p,b.cover,.33) || !sheltered(map,b.cover,enemy)) {
      b.cover=findCover(p,enemy,map,roster);
    }
  }
  if(b.cover) return {watch:enemy,goal:b.cover};
  if(!item.ammo || motion.reloading) return {watch:enemy,backpedal:true};
}
