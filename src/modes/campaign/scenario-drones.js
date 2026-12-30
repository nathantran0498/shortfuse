import {distance} from '../../maps/arena.js';
import {concealed} from './scenario-hunters.js';
import {trait,hasTrait} from './scenario-kit.js';

export const droneRadius=3.5,medicDuration=5,medicPeriod=medicDuration+45;
export const dronesLive=s=>s.phase==='wave'&&!s.intermission&&!s.collapse&&!s.station?.boarding;

// Only the phase of the medical cycle persists between waves. Rendering, targets
// and shot timers are local to the current wave.
export function armDrones(p){
  if(hasTrait(p,trait.medic))p.medicCycle??=0;
  if(hasTrait(p,trait.gunner))p.perk.gunner={delay:0,shot:null};
}
function pulse(s,p){
  for(const q of s.party)if(q.hp&&q.hp<q.maxHP&&distance(p,q)<=droneRadius){
    const healed=Math.min(q.maxHP-q.hp,2);
    q.hp+=healed;
    q.perk.mending={at:s.time,amount:(q.perk.mending?.at===s.time?q.perk.mending.amount:0)+healed};
  }
}
function assist(s,p,dt){
  let t=p.medicCycle+dt;
  // Count crossed half-second boundaries, including the last tick at 5.0.
  for(let i=Math.floor((p.medicCycle+1e-8)*2)+1;i<=10&&i<=2*t+1e-8;i++)pulse(s,p);
  while(t>=medicPeriod-1e-8){
    t=Math.max(0,t-medicPeriod);
    for(let i=1;i<=10&&i<=2*t+1e-8;i++)pulse(s,p);
  }
  p.medicCycle=Math.abs(t-medicDuration)<1e-8?medicDuration:t;
}
function nearest(s,p){
  let target=null,best=droneRadius;
  for(const z of s.mobs){
    if(!z.hp||concealed(z))continue;
    const d=distance(p,z);
    if(d>best||!s.arena.open(p,z)||s.skills.separated(p,z))continue;
    best=d;target=z;
  }
  return target;
}
export function advanceDrones(s,p,dt,hit){
  if(!dronesLive(s))return;
  if(p.medicCycle!=null)assist(s,p,dt);
  const gun=p.perk.gunner;
  if(!gun)return;
  gun.delay-=dt;
  while(gun.delay<=1e-8&&!s.collapse){
    const z=nearest(s,p);
    if(!z){gun.delay=0;break;}
    gun.shot={side:-(gun.shot?.side||1),x:z.x,y:s.arena.ground(z.x,z.z)+(z.height||0)+1.19,z:z.z,at:s.time};
    hit(z,p,2,'body','drone');
    gun.delay+=.33;
  }
}
