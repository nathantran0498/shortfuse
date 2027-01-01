import {viewMelee} from '../weapons/keris-motion.js';
import {meleeImpact} from '../weapons/hatchet-motion.js';
import {guns} from '../weapons/loadout.js';
import {magazines,magazineClip} from '../weapons/magazine-motion.js';
import {refineReload} from '../weapons/reload-motion.js';
import {akReload} from '../weapons/ak-reload.js';
import { AnimationClip, NumberKeyframeTrack, AnimationMixer, LoopOnce, LoopRepeat, Vector3, Quaternion, Euler, Matrix4, MathUtils } from '../../vendor/three.module.min.js';

export const strikes = {
  Slash: { kind:'Slash', impact: meleeImpact.Slash, damage: 50, backDamage: 75, range: 1.78, arc: .72 },
  Stab:  { kind:'Stab', impact: meleeImpact.Stab, damage: 75, backDamage: 150, range: 2.03, arc: .92 },
};
// World forward is (-sin(yaw), -cos(yaw)). Exact flank hits use front damage.
export function knifeDamage(strike,attacker,victim,yaw=victim.lookYaw??victim.group.rotation.y) {
  const behind=(attacker.x-victim.x)*Math.sin(yaw)+(attacker.z-victim.z)*Math.cos(yaw);
  return behind>1e-8?strike.backDamage:strike.damage;
}
const draw = {1:'AKDraw', 2:'Draw', 3:'KnifeDraw', 4:'Draw'};
const hold = {1:'AKHold', 3:'KnifeHold'};

// Spend the first part of the existing draw on holstering. The body stays
// visible, so meet the actual joints of the incoming draw at the cut.
const switchTime=.135;
function lowerGrip(scene,clip,cut=switchTime) {
  const mount=scene.getObjectByName('Presentation');
  const position=mount.position.clone(),rotation=mount.quaternion.clone();
  if(!scene.getObjectByName('WeaponMount')) {
    const pivot=new Vector3(.22,-.14,.04),turn=new Quaternion(),angles=new Euler();
    return t=>{
      const amount=MathUtils.smoothstep(t,0,switchTime);
      turn.setFromEuler(angles.set(-.86*amount,.08*amount,-.19*amount));
      mount.position.copy(position).sub(pivot).applyQuaternion(turn).add(pivot);
      mount.quaternion.copy(turn).multiply(rotation);
    };
  }
  const joints=[];
  for(const track of clip.tracks) {
    if(!/^(UpperArm|forearm|wrist)[LR]\./.test(track.name)) continue;
    const [bone,key]=track.name.split('.');
    const value=scene.getObjectByName(bone)[key];
    const to=value.clone().fromArray(track.createInterpolant().evaluate(cut));
    joints.push({value,from:value.clone(),to});
  }
  // Carry the outgoing weapon with the palm, independently of locomotion.
  const hand=scene.getObjectByName('wristR');
  const relative=new Matrix4(),scale=new Vector3();
  function wristMatrix() {
    hand.updateWorldMatrix(true,false);
    mount.parent.updateWorldMatrix(true,false);
    return relative.copy(mount.parent.matrixWorld).invert().multiply(hand.matrixWorld);
  }
  mount.updateMatrix();
  const grip=wristMatrix().invert().multiply(mount.matrix).clone();
  return t=>{
    const amount=MathUtils.smoothstep(t,0,switchTime);
    for(const {value,from,to} of joints) {
      if(value.isQuaternion) value.slerpQuaternions(from,to,amount);
      else value.lerpVectors(from,to,amount);
    }
    if(t>0) wristMatrix().multiply(grip).decompose(mount.position,mount.quaternion,scale);
    else {mount.position.copy(position);mount.quaternion.copy(rotation);}
  };
}

// The action clock and gameplay still use the shared rifle action names.
export function weaponClip(name,id) {
  if(name==='AKDraw'||name==='AKReload'||name==='AKFire') {
    if(id==='m700') return 'Bolt'+name.slice(2);
    if(name!=='AKFire' && (id==='mp5'||id==='acr')) return 'Left'+name.slice(2);
  }
  return name;
}

// These are the lock contacts in the GLBs. The last frames returning
// the hands to rest still play in full unless a shot interrupts them.
export const chamberTime={
  Draw:.633, AKDraw:.633, LeftDraw:.633, BoltDraw:.721,
  Reload:1.77, AKReload:2.216, LeftReload:2.216, BoltReload:2.312
};

// Wall-clock seconds until the chamber locks. The mixer and the sound
// intervals stay in GLB time so spectator seeks sample the same pose.
const reloadSeconds={ak:2.5,m1a:2.5,acr:2.5,mp5:2.4};
export function actionRate(name,id) {
  // The shared pistol clip returns the slide and trigger by 0.18 s.
  // Fit the recoil recovery into one automatic cycle before the next shot.
  if(name==='Fire' && guns[id]?.mode==='auto') return .24*guns[id].rate;
  return name==='AKReload' && reloadSeconds[id]
    ? chamberTime[weaponClip(name,id)]/reloadSeconds[id] : 1;
}

// These clocks belong to the first-person driver only. Keying them on
// the clip keeps the viewer, live mixer and spectator seeks identical.
const viewClips=new WeakMap();
function viewClip(clip) {
  if(viewClips.has(clip)) return viewClips.get(clip);
  const draw=clip.name.endsWith('Draw') && clip.name!=='KnifeDraw';
  if(!(draw || strikes[clip.name]) || !clip.tracks.some(track=>track.name==='forearmL.position')) return clip;
  // Zero means the gun is at rest. Bind the support hand even on frame 0.
  const key=draw?(clip.name==='Draw'?'USP':'AK47')+'.userData[drawTime]':'Dagger.userData[stroke]';
  const end=clip.name==='Stab'?-clip.duration:clip.duration;
  const tracks=clip.tracks.slice();
  let clock=new NumberKeyframeTrack(key,[0,clip.duration],[draw?1e-8:0,end]);
  if(['Draw','AKDraw','BoltDraw'].includes(clip.name)) {
    // Spend more of the free approach on releasing the grip. Retime
    // the entire assembly together and finish before the first rack cue.
    const pistol=clip.name==='Draw',peak=pistol?.212:.273;
    function timing(t) {
      const approach=MathUtils.smoothstep(t,0,peak)-MathUtils.smoothstep(t,peak,pistol?.401:.389);
      return t-(pistol?.046:.061)*approach;
    }
    for(let i=0;i<tracks.length;i++) {
      const track=tracks[i]=tracks[i].clone();
      track.times=track.times.map(timing);
    }
    const times=clip.tracks.find(track=>track.name==='forearmL.position').times;
    const phase=times.slice();
    phase[0]=1e-8;
    clock=new NumberKeyframeTrack(key,times.map(timing),phase);
  }
  if(clip.name==='Draw') {
    const i=tracks.findIndex(track=>track.name==='Presentation.position');
    if(i!==-1) {
      // Ease the slide back towards the chest before pushing out to aim.
      const track=tracks[i];
      track.times.forEach((t,k)=>{
        const tuck=MathUtils.smoothstep(t,.30,.49)-MathUtils.smoothstep(t,.606,.78);
        track.values[3*k+1]-=.032*tuck;
        track.values[3*k+2]+=.026*tuck;
      });
    }
  }
  const result=new AnimationClip(clip.name,clip.duration,[...tracks,clock]);
  viewClips.set(clip,result);
  return result;
}

export function weaponAnimation(animations,name,id) {
  const clip=animations.find(c=>c.name===weaponClip(name,id));
  if(!clip || !name.endsWith('Reload')) return clip && viewClip(clip);
  const source=name==='AKReload' && id==='ak'?akReload(clip):clip;
  return magazineClip(refineReload(source,chamberTime[clip.name]),id);
}

// The player controls one action timeline. The full-body mixer mirrors it.
export function createHandMotion({scene, animations}, companion) {
  const mixer = new AnimationMixer(scene);
  // Build and bind the extra tracks while the rig loads. A first reload
  // during combat must cost no more than a repeat of the same action.
  const primary=scene.getObjectByName('AK47'),secondary=scene.getObjectByName('USP');
  for(const gun of [primary,secondary]) if(gun) gun.userData.magTime=0;
  if(primary) primary.userData.drawTime=0;
  if(secondary) secondary.userData.drawTime=0;
  const blade=scene.getObjectByName('Dagger');
  const viewBlade=scene.getObjectByName('WeaponMount')?null:blade;
  const baseHand=viewBlade && scene.getObjectByName('HandR');
  if(viewBlade) viewBlade.userData.stroke=0;
  let slashSide=-1;
  const actions=new Map();
  for(const clip of animations) {
    const pose=clip.name.endsWith('Reload')?refineReload(clip,chamberTime[clip.name]):clip;
    actions.set(clip.name,mixer.clipAction(viewClip(pose)));
  }
  const reloads=new Map();
  for(const [id,profile] of Object.entries(magazines)) {
    const name=profile.front?'AKReload':'Reload';
    if(actions.has(name)) reloads.set(id,mixer.clipAction(weaponAnimation(animations,name,id)));
  }
  let current, action, weaponId, slot = 2, queued, lowering;
  const name = () => lowering ? draw[slot] : action;
  const chambered = () => !lowering && !!current &&
    current.time>=chamberTime[weaponClip(action,weaponId)];
  const reloading = () => (name()==='Reload' || name()==='AKReload') && !chambered();
  const busy = () => name()===draw[slot] || reloading();

  function poseMelee(clip,time) {
    if(slot!==3 || !viewBlade) return;
    // While spectator sleeves load, the stock fist follows the baked dagger
    // track. Only the fan has a separate folded pose for that fist.
    if(baseHand?.visible && !viewBlade.userData.warFan) return;
    viewMelee(viewBlade,clip,time,slashSide);
  }

  function stopLowering() {
    if(!lowering) return;
    lowering.sample(0);
    lowering=undefined;
  }
  function reset() {
    stopLowering();
    mixer.stopAllAction();
    companion?.reset();
    motion.skinEffects?.forEach(effect=>effect.sample(null,0));
    current = queued = action = undefined;
    slot = 2;
    slashSide=-1;
  }
  function play(clip,offset=0,direction) {
    stopLowering();
    mixer.stopAllAction();
    if(clip==='Slash') slashSide=direction??-slashSide;
    if(!offset || companion?.active!==clip || companion?.lowering) companion?.play(clip,offset,slashSide);
    slot=clip.startsWith('AK')?1:clip.startsWith('Knife')||strikes[clip]?3:2;
    action=clip;
    const reload=clip==='Reload' || clip==='AKReload';
    current = (reload && reloads.get(weaponId)) || actions.get(weaponClip(clip,weaponId));
    const loop=clip==='KnifeHold'||clip==='AKHold';
    current.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    current.play();
    current.time=offset;
    mixer.update(0);
    poseMelee(clip,offset);
    motion.skinEffects?.forEach(effect=>effect.sample(clip,offset));
    motion.onInterval?.(clip,-1,offset);
  }
  function equip(number,force=false) {
    if(number===1 && motion.primaryLocked?.()) {
      if(!force) return;
      number=motion.backupSlot();
    }
    if (!draw[number]) return;
    if (strikes[name()] && !force) {
      queued = number;
      return;
    }
    if (slot === number && (!force || slot===4)) return;
    // The case owns its draw, two-hand grip and interaction, independently
    // of the pistol mixer. Restore the bind pose before handing it control.
    if(!force && number!==4 && slot!==4 && !lowering && !busy()) {
      lowering={sample:lowerGrip(scene,actions.get(draw[number]).getClip()),time:0};
      companion?.equip(number);
      slot=number;
      queued=undefined;
      motion.onEquip?.(slot);
      return;
    }
    if(number===4) reset();
    queued=undefined;
    slot = number;
    motion.onEquip?.(slot);
    if(slot!==4) play(draw[slot]);
  }
  // Skills take over at the lowered pose instead of drawing a new weapon.
  function holster() {
    if(slot===4 || lowering) return;
    const sample=lowerGrip(scene,actions.get(draw[slot]).getClip(),0);
    return fraction=>sample(fraction*switchTime);
  }
  function attack(heavy) {
    if (slot !== 3 || name() !== 'KnifeHold') return false;
    play(heavy ? 'Stab' : 'Slash');
    return true;
  }
  function advance(seconds) {
    if(lowering) {
      lowering.time+=seconds;
      if(lowering.time<switchTime) {lowering.sample(lowering.time);return;}
      seconds=lowering.time-switchTime;
      play(draw[slot],switchTime);
    }
    if (!current) return;
    if(action==='AKFire' && weaponId==='m700') seconds*=motion.boltRate;
    if(action==='AKReload'||action==='Fire') seconds*=actionRate(action,weaponId);
    // Snap sub-frame rounding at the lock so the final cue and the
    // inventory transfer are delivered together, even on an immediate shot.
    const lock=chamberTime[weaponClip(action,weaponId)];
    if(lock && current.time<lock && Math.abs(current.time+seconds-lock)<1e-8)
      seconds=lock-current.time;
    const strike = strikes[name()];
    const contact = strike && current.time < strike.impact && current.time + seconds >= strike.impact;
    motion.onInterval?.(name(),current.time,current.time+seconds);
    mixer.update(seconds);
    motion.skinEffects?.forEach(effect=>effect.sample(action,current.time));
    poseMelee(action,current.time);
    if (!current.isRunning()) {
      if (queued && queued!==slot) equip(queued,true);
      else if (hold[slot]) play(hold[slot]);
      else reset();
    }
    if (contact) return strike;
  }
  // The spectator mixer samples the existing action without advancing gameplay
  // or triggering audio, strikes, reloads or a second shot.
  function mirror(source) {
    if(source.lowering) {
      if(!lowering) {
        lowering={sample:lowerGrip(scene,actions.get(draw[source.slot]).getClip()),time:0};
        slot=source.slot;
        motion.onEquip?.(slot);
      }
      lowering.time=source.time;
      lowering.sample(lowering.time);
      return;
    }
    if(lowering || slot!==source.slot || motion.weaponId!==source.weaponId) equip(source.slot,true);
    if(!source.active) {
      if(current) reset();
      return;
    }
    slashSide=source.slashSide??1;
    if(name()!==source.active) play(source.active,0,slashSide);
    current.time=source.time;
    mixer.update(0);
    motion.skinEffects?.forEach(effect=>effect.sample(source.active,source.time));
    poseMelee(source.active,source.time);
  }
  const motion={
    play, reset, advance, equip, attack, mirror, holster, boltRate:1,
    set weaponId(id) {
      weaponId=id;
      const gun=magazines[id]?.front?primary:secondary;
      if(gun && magazines[id]) gun.userData.weaponId=id;
      if(companion) companion.weaponId=id;
    },
    get weaponId() {return weaponId;},
    get time() { return lowering?.time??current?.time??0; },
    get lowering() { return !!lowering; },
    get holsterDip() { return lowering?MathUtils.smoothstep(lowering.time,0,switchTime):0; },
    get slot() { return slot; },
    get slashSide() {return slashSide;},
    get warFan() {return !!blade?.userData.warFan;},
    get keris() {return !!blade?.userData.keris;},
    get hatchet() {return !!blade?.userData.hatchet;},
    get active() { return name(); },
    get reloading() { return reloading(); },
    get busy() { return busy(); },
    get fireBlocked() { return busy() && !chambered(); },
    get kick() {
      if(name()==='AKFire') return 1.6*Math.max(0,1-Math.abs(current.time-.036)/.071);
      return name()==='Fire'?Math.max(0,1-Math.abs(current.time-.07)/.07):0;
    }
  };
  return motion;
}
