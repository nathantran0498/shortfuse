import {recognition,composure} from './bot-profile.js';
import {handling} from '../weapons/recoil.js';
import {viewKit} from '../effects/remote-effects.js';
import {movementSpeed,moveAgent} from '../core/movement.js';
import {distance} from '../maps/arena.js';
import {store,offer,purchase} from '../weapons/loadout.js';
import {switchRound,winTarget} from '../modes/pvp/rounds.js';
import {audibility} from '../audio/acoustics.js';

const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const preferred=['ak','mp5','acr','m1a','ak'];

// Make the decision from the opening snapshot, before any bot has spent money.
export function buyForBot(p,team,match) {
  const half=match?.switchRound??switchRound;
  const pistolRound=match && (match.round===1 || match.round===half);
  const mustBuy=!match || match.round===half-1 || match.overtime || match.score.includes((match.winTarget??winTarget)-1);
  const affordableKit=store.m1a.price+store.light.price;
  const fullKit=store.ak.price+store.light.price;
  const funded=team.filter(q=>q.armed || q.startCash>=affordableKit).length;
  const nextLoss=match?.nextIncome?.(false)??(p.losses>=2?2900:p.losses?2500:1900);
  const save=!mustBuy && !pistolRound && nextLoss<fullKit && !p.guns[1] && p.cash<fullKit && funded<Math.max(2,Math.ceil(team.length/2));
  // On a save keep enough for a rifle and light armor even after a loss.
  const reserve=save?fullKit-nextLoss:0;
  function buy(id) {
    return p.cash>=offer(p,id).cost+reserve && purchase(p,id);
  }
  if(!p.guns[1] && !save && !pistolRound) {
    const choice=preferred[p.slot];
    const kit=[choice,'m1a','mp5','m700'];
    const armor=p.armor>=store.light.armor?0:store.light.price;
    const id=kit.find(id=>store[id].price+armor<=p.cash) || kit.find(id=>store[id].price<=p.cash);
    if(id) buy(id);
  }
  const basic=!p.guns[2] || p.guns[2].id==='usp';
  const pistolFirst=p.slot===2 || (pistolRound && p.slot===3);
  if(!p.guns[1] && basic && pistolFirst) buy(p.slot===3?'bm93r':'deagle') || buy('p228');
  if(!buy('heavy') && p.armor<store.light.armor) buy('light');
  if(!p.guns[1] && basic && !pistolFirst) buy('deagle') || buy('p228');
  return reserve;
}

export function createBrain() {
  return {tracks:new Map(),burst:0,noticedAt:0,quiet:false,patrol:0};
}

// Store observations, never a live position reference. Use separate tracks
// so alternating footsteps from two opponents cannot fabricate a velocity.
function observe(p,key,point,now,kind,quality) {
  const prev=p.brain.tracks.get(key);
  let vx=0,vz=0;
  if(prev) {
    const dt=now-prev.time;
    if(dt>0 && dt<1.15) {
      const dx=point.x-prev.x,dz=point.z-prev.z;
      const k=Math.min(1/dt,6.6/Math.max(.001,Math.hypot(dx,dz)));
      const blend=kind==='sight'?Math.min(1,dt*12):.62;
      vx=prev.vx+(dx*k-prev.vx)*blend;
      vz=prev.vz+(dz*k-prev.vz)*blend;
    }
  }
  const track={x:point.x,z:point.z,vx,vz,time:now,kind,quality};
  p.brain.tracks.set(key,track);
  return track;
}

const gunfire=kind=>kind==='shot' || kind==='suppressed';
const movement=kind=>kind==='step' || kind==='jump' || kind==='land';

export function hear(p,source,kind,now,arena,random=Math.random,weapon) {
  if(!p.hp || !source.hp || p.team===source.team || source.team===undefined) return;
  const strength=audibility(p.remote||p,source,kind,arena);
  if(viewKit(p)?.deaf && strength<.8) return;
  if(!strength) return;
  if(kind==='bomb' && (weapon==='defuseStart' || weapon==='defuseHalf')) {
    const angle=random()*Math.PI*2;
    const error=(.16+.66*(1-strength))*(1-.6*(p.mastery??.5))*random();
    p.brain.bombCue={x:source.x+Math.cos(angle)*error,z:source.z+Math.sin(angle)*error,time:now,half:weapon==='defuseHalf'};
  }
  const last=p.brain.tracks.get(source.slot);
  if(kind==='shot' && weapon==='m700' && p.mastery>.42)
    p.brain.boltWindow={until:now+1.14,slot:source.slot};
  // Running and firing often land in the same tick. Coalesce the weaker
  // sound, regardless of callback order, and preserve direct sightings.
  if(last) {
    const age=now-last.time;
    if(last.kind==='sight' && age<.16) return;
    if(age<.07 && (!gunfire(kind) || gunfire(last.kind))) return;
    if(age<.22 && gunfire(last.kind) && movement(kind)) return;
  }
  const angle=random()*Math.PI*2;
  const error=(1.6-1.2*(p.mastery??.5))*(1-strength)**2*(kind==='step'?.72:1.15)*random();
  const guess={x:source.x+Math.cos(angle)*error,z:source.z+Math.sin(angle)*error};
  const point=arena.clear(guess.x,guess.z) && arena.open(source,guess)?guess:source;
  const heard=observe(p,source.slot,point,now,kind,strength);
  // Even human footsteps can be regular. Discount a perfectly straight
  // repeating pattern, never identify a decoy from its internal slot.
  if(kind==='step' && last?.kind==='step' && now-last.time<.48) {
    const interval=now-last.time;
    const straight=last.vx*heard.vx+last.vz*heard.vz>14;
    heard.beat=interval;
    heard.repeats=straight && Math.abs(interval-last.beat)<.065?(last.repeats||0)+1:0;
    if(heard.repeats>=2 && p.mastery>.5) heard.quality*=.34;
  }
}

export function predict(track,now,arena) {
  const lead=clamp(now-track.time+.14,0,.78);
  for(let t=lead;t>.015;t*=.5) {
    const x=track.x+t*track.vx,z=track.z+t*track.vz;
    if(arena.clear(x,z) && arena.open(track,{x,z},.33)) return {x,z};
  }
  return {x:track.x,z:track.z};
}

export function bestClue(p,now,arena) {
  let best,soundKey,top=-Infinity;
  for(const [key,track] of p.brain.tracks) {
    const age=now-track.time;
    if(age>2.4+3.6*(p.mastery??.5) || (track.kind==='sonar' && age>=1) || (track.kind==='illusion' && !p.kit?.paranoia)) {p.brain.tracks.delete(key);continue;}
    const shot=gunfire(track.kind);
    const fresh=shot?age<1.45:movement(track.kind) && age<1.05;
    // A new personal sound can displace an old sighting. Keep a small
    // bias toward the current source when several runners alternate.
    const priority=track.quality*1.5-age-distance(p,track)*.06+(shot?.4:0)+
      (fresh?1.4+(key===p.brain.listeningTo ? .32 : 0):0);
    if(priority>top) {best=track;top=priority;soundKey=fresh?key:undefined;}
  }
  p.brain.listeningTo=soundKey;
  if(!best) return;
  const clue=p.mastery<.3?{x:best.x,z:best.z}:predict(best,now,arena);
  // Navigate by the estimated path, but turn toward the actual sound
  // snapshot. Neither point follows a silent opponent.
  if(soundKey!==undefined) clue.sound=best;
  return clue;
}

export function angleTo(p,point) {
  return Math.atan2(p.x-point.x,p.z-point.z);
}
export function turnError(angle,yaw) {
  return Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
}

export function botSees(p,q,arena,range=distance(p,q)) {
  if(viewKit(p)?.flash || viewKit(p)?.stun) return false;
  if(p.sees) return p.sees(q);
  return range<35 && Math.abs(turnError(angleTo(p,q),p.group.rotation.y))<=1.22 && arena.open(p,q);
}

// The two teams reuse slot numbers. A hallucinated ally must not overwrite
// the real opponent's last sighting or steer the bot after recovery.
export const trackKey=(p,target)=>p.team===target.team?'illusion-'+target.slot:target.slot;

export function findTarget(p,roster,arena,now,maxRange=35,random=Math.random) {
  let target,best=maxRange;
  for(const q of roster) {
    if(q===p || (q.team===p.team && !p.kit?.paranoia) || !q.hp || q.shield || q.kit?.cocoon) continue;
    const d=distance(p,q);
    // Small lateral changes should not reset reaction time on every frame.
    const priority=trackKey(p,q)===p.target?d*.82:d;
    if(d>=maxRange || priority>=best) continue;
    if(!botSees(p,q,arena,d)) continue;
    target=q;
    best=priority;
  }
  if(!target) return;
  if(trackKey(p,target)!==p.target) {
    const prev=p.brain.tracks.get(trackKey(p,target));
    const held=p.brain.held;
    const prepared=held && now-held.last<.18 && now-held.since>.25 &&
      Math.abs(turnError(held.yaw,angleTo(p,target)))<.52;
    p.brain.prepared=!!prepared;
    p.brain.held=null;
    const alerted=prepared || (prev && now-prev.time<1.5 && distance(prev,target)<5) ||
      (p.brain.callout && now-p.brain.callout.time<1.2 && distance(p.brain.callout,target)<4);
    p.brain.noticedAt=now;
    p.brain.burst=0;
    const delay=recognition(p,alerted,random);
    p.brain.reaction=delay;
    p.brain.readyAt=now+delay;
  }
  observe(p,trackKey(p,target),target,now,target.team===p.team?'illusion':'sight',1);
  return target;
}

export function navigationPace(p,clue,goal,urgent,defuse) {
  const quiet=!urgent && ((clue && distance(p,clue)<14) || (defuse && goal && distance(p,goal)<8));
  return movementSpeed(p,quiet);
}

// Aim is subject to reaction time, facing, movement and shot grouping.
// The offset is measured across the target's plane, in scene units.
export function botShot(p,target,gun,now,speed,random=Math.random) {
  const range=distance(p,target);
  const track=p.brain.tracks.get(trackKey(p,target));
  const movement=Math.min(1,Math.hypot(track.vx,track.vz)/6.6);
  const prepared=p.brain.prepared && speed<.5 && now-p.brain.noticedAt<.8;
  const settled=prepared?1:clamp((now-p.brain.noticedAt)/.82,0,1);
  const accuracy=({mp5:1.17,bm93r:1.17,m1a:.83,m700:.71,acr:.94,usp:1.08})[gun.id]||1;
  const skill=composure(p);
  // Pre-aim reduces the bot's correction error for a short opening burst.
  // Movement or leaving the prepared angle restores ordinary tracking.
  const correction=prepared?.58:1;
  const deviation=correction*(1.28-.51*skill)*(p.style==='mechanical'?.93:1);
  const spread=deviation*(.177+range*.012)*accuracy*(1+.31*movement+.09*speed+.11*p.brain.burst+.23*(1-settled));
  const jitter=()=>random()+random()+random()-1.5;
  const lateral=jitter()*spread*2;
  const vertical=deviation*jitter()*(.42+range*.011);
  if(gun.mode==='auto') {
    const count=p.mastery==null?(range>16?2:range>8?3:4):
      range<6?7:range>18?2+Math.round((1-skill)*3):3+Math.round((1-skill)*2);
    if(++p.brain.burst>=count) {
      const pause=p.mastery==null?.29+range*.008:handling[gun.id].settle*(.48+.42*skill)+.002*range;
      p.brain.resumeAt=now+pause+random()*.1;
      p.brain.burst=0;
    }
  }
  return {lateral,vertical};
}

// Follow the shortest arc with a turn-rate and acceleration limit. Separate the
// view from travel so that a player can backpedal while watching an entrance.
export function turnToward(p,angle,dt,combat=false) {
  const b=p.brain,yaw=p.group.rotation.y;
  const response=.72+.56*(p.mastery??.5);
  const error=turnError(angle,yaw),limit=(combat?6.4:4.3)*response;
  const target=clamp(error*(combat?12:7),-limit,limit);
  const change=(combat?42:23)*dt*response;
  b.turn=(b.turn||0)+clamp(target-(b.turn||0),-change,change);
  let delta=b.turn*dt;
  if(delta*error>=0 && Math.abs(delta)>Math.abs(error)) {delta=error;b.turn=0;}
  p.group.rotation.y+=delta;
}

// Steering can yield to a teammate or stop at a waypoint. Record actual
// velocity for aim and spacing, without adding a bot-only acceleration lag.
export function moveBot(p,arena,vx,vz,dt,stopAt=Infinity) {
  const b=p.brain,oldX=p.x,oldZ=p.z;
  moveAgent(p,arena,vx,vz,Math.min(Math.hypot(vx,vz),movementSpeed(p)),dt,stopAt);
  b.vx=dt?(p.x-oldX)/dt:0;
  b.vz=dt?(p.z-oldZ)/dt:0;
  return Math.hypot(b.vx,b.vz);
}

// Only accumulate recognition time while a visible device is in the actual lens.
// A sprint through a trap's detection radius may end before recognition.
export function noticeDevice(brain,device,dt,pace,random=Math.random) {
  if(!device) {brain.scan=null;return false;}
  if(brain.scan?.device!==device) {
    const reaction=pace==='rush'?.54:pace==='quiet'?.09:.25;
    brain.scan={device,time:0,delay:reaction*(1+random()*.65),choice:random()};
  }
  const scan=brain.scan;
  scan.time+=dt;
  return scan.time>=scan.delay;
}

// Probe a pair of real, walkable side paths around a known trap. If the
// corridor is too narrow, fall back a few steps and reconsider the route.
export function bypass(p,hazard,arena,clearance) {
  const d=distance(p,hazard);
  if(d<.1) return;
  const dx=(hazard.x-p.x)/d,dz=(hazard.z-p.z)/d;
  for(const side of [1,-1]) {
    const offset=(clearance+.8)*side;
    const path=[-d,0,clearance+1].map(t=>({
      x:hazard.x+dx*t-dz*offset,z:hazard.z+dz*t+dx*offset
    }));
    if(path.every((q,i)=>arena.clear(q.x,q.z)&&arena.open(path[i-1]||p,q,.34))) return path;
  }
  const retreat={x:p.x-2*dx,z:p.z-2*dz};
  if(arena.clear(retreat.x,retreat.z)&&arena.open(p,retreat,.34)) return [retreat];
}

// Reserve a small passing space for a teammate, or back out until the
// corridor widens. A short reservation prevents alternating left and right.
function giveWay(q,p,map,roster,now) {
  if(q.brain.passing?.until>now) return;
  const d=distance(p,q);
  if(d<.01) return;
  const x=(q.x-p.x)/d,z=(q.z-p.z)/d;
  for(const side of [1,-1,0]) {
    const step=side?.12:.92;
    const goal={x:q.x+x*step-z*side*.9,z:q.z+z*step+x*side*.9};
    if(!map.clear(goal.x,goal.z) || !map.open(q,goal,.34) ||
        roster.some(r=>r!==q && r.hp && r.team===q.team && distance(r,goal)<.7)) continue;
    q.brain.passing={goal,until:now+(side?.58:.34)};
    return;
  }
}
export function laneVelocity(p,allies,map,waypoint,speed,objective,now) {
  const d=distance(p,waypoint)||1,dx=(waypoint.x-p.x)/d,dz=(waypoint.z-p.z)/d;
  const priority=q=>!q.brain || q===objective?.worker?100:q===objective?.carrier?50:10-q.slot;
  let side=0,forward=1;
  for(const q of allies) {
    if(q===p || !q.hp || q.team!==p.team || Math.abs((p.ground||0)-(q.ground||0))>1.25) continue;
    const x=q.x-p.x,z=q.z-p.z,along=dx*x+dz*z,gap=dx*z-dz*x;
    if(along<-.25 || along>1.65 || Math.abs(gap)>1.1 || !map.open(p,q)) continue;
    if(now!=null && along>.05 && along<1.4 && Math.abs(gap)<.61) {
      const heading=q.waypoint && distance(q,q.waypoint)>.1?
        (dx*(q.waypoint.x-q.x)+dz*(q.waypoint.z-q.z))/distance(q,q.waypoint):0;
      if(heading>.35 && Math.hypot(q.brain?.vx||0,q.brain?.vz||0)>.25) {
        forward=Math.min(forward,Math.max(0,(along-.69)/.61));
        continue;
      }
      if(priority(q)>priority(p) && heading<-.2) giveWay(p,q,map,allies,now);
      else if(q.brain && q!==objective?.worker && (priority(p)>priority(q) ||
          heading===0 && q!==objective?.carrier)) giveWay(q,p,map,allies,now);
    }
    const crowd=(1-Math.abs(gap)/1.1)*(1-Math.abs(along)/1.65);
    side+=(Math.abs(gap)<.05?Math.sign(p.slot-q.slot):-Math.sign(gap))*crowd;
    if(along>.05) forward=Math.min(forward,1-.45*crowd);
  }
  const pass=p.brain.passing;
  if(pass?.until>now && p!==objective?.worker && p!==objective?.carrier && map.open(p,pass.goal,.33)) {
    const k=Math.min(speed/Math.max(.01,distance(p,pass.goal)),10);
    return {vx:(pass.goal.x-p.x)*k,vz:(pass.goal.z-p.z)*k,yielding:true};
  }
  side=clamp(side,-.62,.62);
  if(side && !map.open(p,{x:p.x+dx*.7-dz*side,z:p.z+dz*.7+dx*side},.34)) side=0;
  const k=speed/Math.max(1,Math.hypot(forward,side));
  return {vx:k*(dx*forward-dz*side),vz:k*(dz*forward+dx*side)};
}
