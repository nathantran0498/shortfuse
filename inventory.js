import {guns} from './loadout.js';

// The clip controls when rounds enter the weapon. Switching away cancels a reload.
export function reload(p) {
  const {motion}=p, gun=guns[motion.slot];
  if(gun && !motion.busy && p.guns[motion.slot]<gun.capacity)
    motion.play(motion.slot===1?'AKReload':'Reload');
}

export function fireGun(p) {
  const {motion}=p, slot=motion.slot;
  if(!guns[slot] || !p.guns[slot] || p.cooldown>0 || motion.busy) return false;
  motion.play(slot===1?'AKFire':'Fire');
  p.guns[slot]--;
  p.cooldown=guns[slot].delay;
  return true;
}

export function advanceWeapon(p,dt,speed=0) {
  const {motion}=p, slot=motion.slot;
  const loading=motion.reloading;
  const firing=motion.active==="Fire"||motion.active==="AKFire";
  const strike=p.model?.motion===motion ? p.model.update(dt,speed) : motion.advance(dt);
  if(loading && !motion.reloading) p.guns[slot]=guns[slot].capacity;
  if(firing && p.guns[slot]===0 && !motion.busy && !['AKFire','Fire'].includes(motion.active)) reload(p);
  return strike;
}
