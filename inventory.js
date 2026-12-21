import {currentGun,guns} from './loadout.js?v=armory1';

export function reload(p) {
  if(p.kit?.dash) return;
  const {motion}=p, item=p.guns[motion.slot];
  if(item && item.reserve && !motion.busy && !p.bolt && item.ammo<currentGun(p).capacity)
    motion.play(item.slot===1?'AKReload':'Reload');
}

// Only automatic guns accept a held trigger. Carry fractional time between
// shots so that a 13 Hz weapon doesn't silently round down to 10 Hz.
export function fireGun(p,held=false) {
  if(p.kit?.dash) return false;
  const {motion}=p, gun=currentGun(p);
  if(!gun || (held && gun.mode!=='auto') || !p.guns[gun.slot].ammo ||
     p.cooldown>1e-8 || motion.busy || p.bolt) return false;
  motion.play(gun.slot===1?'AKFire':'Fire');
  p.guns[gun.slot].ammo--;
  p.cooldown=gun.delay+(held?Math.min(0,p.cooldown):0);
  if(gun.mode==='bolt') p.bolt=gun.delay;
  return true;
}

export function advanceWeapon(p,dt,speed=0) {
  const {motion}=p, item=p.guns[motion.slot],gun=currentGun(p);
  const loading=motion.reloading;
  const strike=p.model?.motion===motion ? p.model.update(dt,speed,p.duck) : motion.advance(dt);
  if(p.bolt) {
    p.bolt=Math.max(0,p.bolt-dt);
    p.cycleBolt?.(p.bolt);
  }
  if(!item || motion.slot!==item.slot) return strike;
  if(loading && !motion.reloading) {
    const count=Math.min(gun.capacity-item.ammo,item.reserve);
    item.ammo+=count;
    item.reserve-=count;
  }
  if(!item.ammo && !['AKFire','Fire'].includes(motion.active)) reload(p);
  return strike;
}

export function refillInventory(p) {
  for(const item of Object.values(p.guns)) {
    if(!item) continue;
    const gun=guns[item.id];
    item.ammo=gun.capacity;
    item.reserve=gun.reserve;
  }
}
