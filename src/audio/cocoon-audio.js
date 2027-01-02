export const cocoonClips=['cocoonEquip','cocoonFire','cocoonSeal','cocoonContain','cocoonBreak'];

// Decode only for a Suture roster or rehearsal. A missing clip leaves the
// synthesized cues available, even when a browser starts audio late.
export function prepareCocoon(context,buffers,signal) {
  if(!context?.decodeAudioData) return;
  return Promise.all(cocoonClips.map(async name=>{
    try {
      const response=await fetch('./assets/sounds/'+name+'.mp3',{signal});
      const buffer=await context.decodeAudioData(await response.arrayBuffer());
      if(!signal.aborted) buffers.set(name,buffer);
    } catch {}
  }));
}
