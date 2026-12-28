// Optical position must agree with the actual feed, including its facing.
export const lensY=o=>o.y+(o.kind==='camera'?.15:.36);

// The pilot still feels effects on their body. Overlay the device's own
// timers for the feed only, so switching views never copies a debuff.
const shared=['flash','stun','deaf','nearsight','mistSight','cyclone','wildSight','jammed',
  'paranoia','suppressed','slow','chill','pressure','quicksand'];
export function viewKit(p) {
  const remote=p.remote?.kit;
  if(!remote) return p.kit;
  const k={...p.kit};
  for(const key of shared) if(remote[key]>(k[key]||0)) {
    k[key]=remote[key];
    k[key+'Duration']=remote[key+'Duration'];
    if(key==='flash') k.flashSource=remote.flashSource;
  }
  return k;
}

export function limitedSight(p) {
  const k=p.kit,r=p.remote?.kit;
  return !!(k?.nearsight || k?.cyclone || k?.wildSight || r?.nearsight || r?.cyclone || r?.wildSight);
}
