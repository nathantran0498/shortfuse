import {duration} from '../effects/status-effects.js';
import {alloyAge,alloyTime} from './bastion/bastion-motion.js';

export const sprayTime=.8;
export const sprayAge=kit=>duration.calm-(kit?.calm||0);
export const mythTimes={haste:.45,jump:.5,boost:.75};
export const handsBusy=p=>p.hero==='Amore'?sprayAge(p.kit)<sprayTime-1e-8:
  p.hero==='Vitra'?p.kit?.lightKey==='Q' && p.kit.lightAge<alloyTime-1e-8:
  p.hero==='Myth'?!!p.kit?.mythGesture:
  p.hero==='Bastion' && alloyAge(p.kit)<alloyTime-1e-8;

// Gesture time is independent of the buffs. In particular E keeps sweeping
// for 170 ms after takeoff, and X's gauntlets remain when the weapon returns.
export function advanceGesture(p,dt) {
  if(p.kit.lightKey) p.kit.lightAge+=dt;
  const action=p.kit.mythGesture;
  if(action && (!p.hp || (action.age+=dt)>=mythTimes[action.kind]-1e-8)) p.kit.mythGesture=null;
}
