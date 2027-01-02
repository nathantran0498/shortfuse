// Distances in metres. The Scout's 1.82 scene units represent 1.70 m.
export const soundMeters={scan:23,suppressed:20,step:23,jump:23,land:23,shot:23,bomb:23,smoke:23};
export const soundRadius=kind=>soundMeters[kind]*1.82/1.70;
export const ultimateImpacts=new Set(['opticBurst','surgeBurst','echoBurst','cocoonBurst']);
export function noiseKind(name,id) {
  if(name==='revealed') return 'scan';
  if(name==='step'||name==='jump'||name==='land'||name==='suppressed') return name;
  if(name==='smokeDrop'||name==='smokeWarning'||name==='stormWarning') return 'smoke';
  if(ultimateImpacts.has(name)||['tap','confirm','deploy','defuseStart','defuseHalf','defused','beep','boom',
      'opticCharge','echoScan','echoBeat','cocoonFire','cocoonBreak'].includes(name)) return 'bomb';
  if(name==='firecrackerShot'||name==='blossomShot') return 'suppressed';
  if(name==='pistol'||name==='rifle') return id==='usp'||id==='acr'?'suppressed':'shot';
}

// One attenuation law for AI hearing and the listener's stereo mix. No
// output outside the envelope, even if the source is directly in front.
export function audibility(listener,source,kind,arena) {
  const range=Math.hypot(source.x-listener.x,source.z-listener.z);
  const radius=soundRadius(kind);
  if(range+1e-9>=radius) return 0;
  const blocked=arena && !arena.open(listener,source);
  return (blocked?.54:1)*(1-range/radius)/(1+.075*range);
}
