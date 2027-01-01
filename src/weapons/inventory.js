import {handsBusy} from '../agents/hand-actions.js';
import {currentGun,guns,magazineSize} from './loadout.js';

// The spent case stays with the M700 until the bolt opens, even when
// switching weapons interrupts the shot before the extraction frame.
export const boltEjection=.345;

export function reload(p) {
  if(p.kit?.cocoon || p.kit?.disarmed && p.motion.slot===1 || p.kit?.dash || handsBusy(p)) return;
  const {motion}=p, item=p.guns[motion.slot];
  if(item && !item.infinite && item.reserve && !motion.busy && !p.bolt && item.ammo<magazineSize(p,currentGun(p)))
    motion.play(item.slot===1?'AKReload':'Reload');
}

export function shotDelay(gun,cooldown,held) {
  return gun.delay+(held?Math.min(0,cooldown):0);
}

// Only automatic guns accept a held trigger. Carry fractional time between
// shots so that a 13 Hz weapon doesn't silently round down to 10 Hz.
export function fireGun(p,held=false) {
  if(p.kit?.cocoon || p.kit?.disarmed && p.motion.slot===1 || p.kit?.dash || handsBusy(p)) return false;
  const {motion}=p, gun=currentGun(p);
  if(!gun || (held && gun.mode!=='auto') || !p.guns[gun.slot].ammo ||
     p.cooldown>1e-8 || (motion.fireBlocked??motion.busy) || p.bolt) return false;
  motion.play(gun.slot===1?'AKFire':'Fire');
  if(!p.guns[gun.slot].infinite) p.guns[gun.slot].ammo--;
  p.cooldown=shotDelay(gun,p.cooldown,held);
  if(gun.mode==='bolt') {
    p.bolt=gun.delay;
    p.guns[gun.slot].spentCase=true;
  } else p.onEject?.(gun.id);
  return true;
}

export function advanceWeapon(p,dt,speed=0,travel) {
  const {motion}=p, item=p.guns[motion.slot],gun=currentGun(p);
  if(handsBusy(p)) {
    // Continue locomotion, but pause the reload, bolt and their sound cues.
    if(p.model?.motion===motion) p.model.update(dt,p.height?0:speed,p.duck,true,travel);
    return;
  }
  const loading=motion.reloading, drawing=motion.active==='AKDraw';
  const strike=p.model?.motion===motion ? p.model.update(dt,p.height?0:speed,p.duck,false,travel) : motion.advance(dt);
  if(p.bolt) {
    p.bolt=Math.max(0,p.bolt-dt*(motion.boltRate??1));
  }
  if(!item || motion.slot!==item.slot) return strike;
  if(item.spentCase && (drawing
    ? motion.active!=='AKDraw' || motion.time>=.54
    : gun.delay-p.bolt>=boltEjection)) {
    delete item.spentCase;
    p.onEject?.(gun.id);
  }
  if(loading && !motion.reloading) {
    const count=Math.min(magazineSize(p,gun)-item.ammo,item.reserve);
    item.ammo+=count;
    item.reserve-=count;
  }
  // Bots decide whether to draw a loaded backup before committing to a reload.
  if(!p.brain && !item.ammo && !['AKFire','Fire'].includes(motion.active)) reload(p);
  return strike;
}

export function refillInventory(p) {
  for(const item of Object.values(p.guns)) {
    if(!item) continue;
    const gun=guns[item.id];
    delete item.spentCase;
    item.ammo=magazineSize(p,gun);
    item.reserve=gun.reserve;
  }
}
