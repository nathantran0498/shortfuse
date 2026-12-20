import { AnimationMixer, LoopOnce, LoopRepeat } from 'three';

// First-person and full-body clips use the same timing, in seconds.
export const strikes = {
  Slash: { impact: .14, damage: 35, range: 1.78, arc: .72 },
  Stab:  { impact: .30, damage: 80, range: 2.03, arc: .92 },
};

export function createHandMotion({scene, animations}, companion) {
  const mixer = new AnimationMixer(scene);
  const actions = new Map(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  let current, slot = 2, queued;

  function reset() {
    mixer.stopAllAction();
    companion?.reset();
    current = queued = undefined;
    slot = 2;
  }

  function play(name) {
    mixer.stopAllAction();
    companion?.play(name);
    current = actions.get(name);
    current.setLoop(name === 'KnifeHold' ? LoopRepeat : LoopOnce, name === 'KnifeHold' ? Infinity : 1);
    current.play();
    mixer.update(0);
  }

  function equip(number) {
    if (strikes[current?.getClip().name]) {
      queued = number;
      return;
    }
    if (slot === number) return;
    slot = number;
    play(slot === 3 ? 'KnifeDraw' : 'Draw');
  }

  function attack(heavy) {
    if (slot !== 3 || current?.getClip().name !== 'KnifeHold') return false;
    play(heavy ? 'Stab' : 'Slash');
    return true;
  }

  // Report contact once, including when a slow frame crosses the impact time.
  function advance(seconds) {
    if (!current) return;
    const strike = strikes[current.getClip().name];
    const contact = strike && current.time < strike.impact && current.time + seconds >= strike.impact;
    mixer.update(seconds);
    if (!current.isRunning()) {
      if (slot === 3 && queued === 2) {
        queued = undefined;
        slot = 2;
        play('Draw');
      } else if (slot === 3) play('KnifeHold');
      else reset();
    }
    if (contact) return strike;
  }

  return {
    play, reset, advance, equip, attack,
    get slot() { return slot; },
    get active() { return current?.getClip().name; },
    get time() { return current?.time ?? 0; }
  };
}
