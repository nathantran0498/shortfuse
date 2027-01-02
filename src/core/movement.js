import {pace} from '../agents/agents.js';
import {metre,sand} from '../effects/sand.js';
export const walkSpeed=2.5,crouchSpeed=1.95;
const running={usp:6.45,p228:6.45,bm93r:6.45,deagle:6.45,mp5:6.45,m700:6.45,ak:6.35,m1a:6.35,acr:6.4};
export function runSpeed(p) {
  // The campaign simulation also runs without an animated weapon rig.
  return running[p.guns?.[p.motion?.slot??p.botSlot]?.id]??6.6;
}

export function movementSpeed(p,quiet=false,low=p.duck>=1) {
  if(p.remote || p.kit?.cocoon || p.kit?.dash || p.kit?.pulling) return 0;
  return (low?crouchSpeed:quiet?walkSpeed:runSpeed(p))*pace(p);
}

// Input and steering share the same instantaneous start, stop and reversal.
// Clamp the whole vector, including diagonal motion, to one frame of travel.
export function moveAgent(p,arena,dx,dz,speed,dt,stopAt=Infinity) {
  const length=Math.hypot(dx,dz);
  if(!length || !speed) return;
  const scale=Math.min(speed*dt,stopAt)/length;
  arena.move(p,dx*scale,dz*scale);
}

export function posture(p,low,dt) {
  // Keep a linear transition clock so that reversing crouch never pops.
  const t=p.duckTime=Math.max(0,Math.min(1,(p.duckTime??p.duck)+(low?dt:-dt)/.2));
  p.duck=t*t*(3-2*t);
}

export function gait(p,keys,dt,forced=false) {
  const low=forced || keys.has('ControlLeft') || keys.has('ControlRight');
  const slow=keys.has('ShiftLeft') || keys.has('ShiftRight');
  posture(p,low,dt);
  return movementSpeed(p,slow,low);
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

const gravity=19, jumpHeight=1.4*metre;
// Vertical motion never bypasses the arena's horizontal collision checks.
export function jump(p,audio) {
  if(p.kit?.cocoon || p.kit?.channel || p.height>0 || p.rise>0) return;
  p.rise=Math.sqrt(2*gravity*jumpHeight*(p.kit?.quicksand?sand.slowFactor:1));
  audio?.play('jump',0);
}
export function advanceJump(p,dt,audio,source=null) {
  if(p.hp && (p.hero==='Scout'||p.hero==='Speare'||p.hero==='Coda') && p.kit?.channel) return;
  if(!p.height && !p.rise) return;
  p.height+=dt*(p.rise-.5*gravity*dt);
  p.rise-=gravity*dt;
  if(p.height>p.headroom) {p.height=p.headroom;p.rise=Math.min(p.rise,0);}
  if(p.height<=0) {
    p.height=p.rise=p.stride=0;
    audio?.play('land',0,source);
  }
}
