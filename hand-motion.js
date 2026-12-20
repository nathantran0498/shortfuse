import { AnimationMixer, LoopOnce } from 'three';

// The game and the model viewer play the same two clips embedded in Hands.glb.
export function createHandMotion({scene, animations}) {
  const mixer = new AnimationMixer(scene);
  const actions = new Map(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  let current;

  function reset() {
    mixer.stopAllAction();
    current = undefined;
  }

  function play(name) {
    reset();
    current = actions.get(name);
    current.setLoop(LoopOnce, 1);
    current.play();
  }

  function advance(seconds) {
    if (!current) return;
    mixer.update(seconds);
    if (!current.isRunning()) reset();
  }

  return {
    play, reset, advance,
    get active() { return current?.getClip().name; },
    get time() { return current?.time ?? 0; }
  };
}
