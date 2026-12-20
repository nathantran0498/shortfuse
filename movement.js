export function gait(p,keys,dt,forced=false) {
  const low=forced || keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC');
  const slow=keys.has('ShiftLeft') || keys.has('ShiftRight');
  p.duck=Math.max(0,Math.min(1,p.duck+(low?dt:-dt)/.2));
  return low?1.95:slow?2.5:6.6;
}

// Use actual distance, so pushing into a wall cannot make footsteps.
export function footsteps(p,travel,running,audio,source=null) {
  if(!running || travel<1e-6) {p.stride=0;return;}
  p.stride=(p.stride||0)+travel;
  if(p.stride>=1.66) {
    p.stride%=1.66;
    audio.play('step',0,source);
  }
}

// Vertical motion never bypasses the arena's horizontal collision checks.
export function jump(p) {
  if(p.height>0 || p.rise>0) return;
  p.rise=5.2;
}
export function advanceJump(p,dt) {
  if(!p.height && !p.rise) return;
  const gravity=19;
  p.height+=dt*(p.rise-.5*gravity*dt);
  p.rise-=gravity*dt;
  if(p.height<=0) p.height=p.rise=0;
}
