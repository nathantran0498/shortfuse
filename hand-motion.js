import { AnimationMixer, LoopOnce, LoopRepeat } from 'three';

export const strikes = {
  Slash: { kind:'Slash', impact: .14, damage: 35, range: 1.78, arc: .72 },
  Stab:  { kind:'Stab', impact: .30, damage: 80, range: 2.03, arc: .92 },
};
const draw = {1:'AKDraw', 2:'Draw', 3:'KnifeDraw', 4:'Draw'};
const hold = {1:'AKHold', 3:'KnifeHold'};

// The player controls one action timeline. The full-body mixer mirrors it.
export function createHandMotion({scene, animations}, companion) {
  const mixer = new AnimationMixer(scene);
  const actions = new Map(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  let current, slot = 2, queued;
  const name = () => current?.getClip().name;
  const reloading = () => name()==='Reload' || name()==='AKReload';
  const busy = () => name()===draw[slot] || reloading();

  function reset() {
    mixer.stopAllAction();
    companion?.reset();
    current = queued = undefined;
    slot = 2;
  }
  function play(clip) {
    mixer.stopAllAction();
    companion?.play(clip);
    current = actions.get(clip);
    const loop=clip==='KnifeHold'||clip==='AKHold';
    current.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    current.play();
    mixer.update(0);
    motion.onInterval?.(clip,-1,0);
  }
  function equip(number,force=false) {
    if (!draw[number]) return;
    if (strikes[name()] && !force) {
      queued = number;
      return;
    }
    if (slot === number && (!force || slot===4)) return;
    // The case owns its draw, two-hand grip and interaction, independently
    // of the pistol mixer. Restore the bind pose before handing it control.
    if(number===4) reset();
    queued=undefined;
    slot = number;
    motion.onEquip?.(slot);
    if(slot!==4) play(draw[slot]);
  }
  function attack(heavy) {
    if (slot !== 3 || name() !== 'KnifeHold') return false;
    play(heavy ? 'Stab' : 'Slash');
    return true;
  }
  function advance(seconds) {
    if (!current) return;
    const strike = strikes[name()];
    const contact = strike && current.time < strike.impact && current.time + seconds >= strike.impact;
    motion.onInterval?.(name(),current.time,current.time+seconds);
    mixer.update(seconds);
    if (!current.isRunning()) {
      if (queued && queued!==slot) equip(queued,true);
      else if (hold[slot]) play(hold[slot]);
      else reset();
    }
    if (contact) return strike;
  }
  const motion={
    play, reset, advance, equip, attack,
    get slot() { return slot; },
    get active() { return name(); },
    get reloading() { return reloading(); },
    get busy() { return busy(); },
    get kick() {
      if(name()==='AKFire') return 1.6*Math.max(0,1-Math.abs(current.time-.036)/.071);
      return name()==='Fire'?Math.max(0,1-Math.abs(current.time-.07)/.07):0;
    }
  };
  return motion;
}
