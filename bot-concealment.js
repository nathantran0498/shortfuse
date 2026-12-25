import {pace} from './agents.js?v=options1';
import {runSpeed} from './movement.js?v=sonic2';
import {distance,feet} from './arena.js';
import {checkpoint,defuseTime,reach} from './objective.js?v=rank1';
import {angleTo,turnError,turnToward,moveBot} from './bot-ai.js?v=mist5';
import {composure} from './bot-profile.js?v=mist5';
import {currentGun} from './loadout.js?v=armory1';
import {handsBusy} from './hand-actions.js?v=optics1';

const eye=p=>feet(p)+1.63-.44*p.duck;
const facing=(p,q)=>Math.abs(turnError(angleTo(p,q),p.group.rotation.y))<.87;
const ready=p=>!p.kit.pulling && !p.kit.dash && !p.remote && !p.action && !p.kit.flash && !p.kit.stun && !p.brain.escape;
const atHeight=(map,q,h)=>({x:q.x,z:q.z,y:map.ground(q.x,q.z)+h});
const clear=(p,q,map)=>map.open(p,q,0,eye(p),q.y);

function canSpray(p,point) {
  const gun=p.guns[1]?.ammo?p.guns[1]:p.guns[2];
  return gun?.ammo && gun.id!=='m700' && !p.motion.reloading && distance(p,point)<=22;
}

// A player cut off from the call can still remember a tap heard before
// the storm closed, but cannot learn of a fresh one on the far side.
export function knownTap(p,call) {
  const tap=call?.tap;
  if(!tap || !p.castSkills?.separated(p,tap)) return tap;
  if(p.brain.bombCue?.time===tap.time) return p.brain.bombCue;
}

// Only sound snapshots and the known plant position enter the plan. A fake
// tap buys exactly the same reaction as a real one until the team checks.
export function guardPlant(call,bots,bomb,map,now) {
  for(const p of bots) {
    const cue=p.brain.bombCue;
    if(cue && now-cue.time<=1 && (!call.tap || cue.time>call.tap.time) && distance(cue,bomb)<reach+1)
      call.tap=cue;
  }
  if(call.tap && now-call.tap.time>=(call.tap.half?checkpoint:defuseTime)) call.tap=null;

  // One close player checks visible concealment even if a cyclone cuts
  // the sound. Keep that player inside instead of feeding the whole team.
  const point=atHeight(map,bomb,.9);
  const near=bots.filter(p=>ready(p) && p.castSkills?.screened).sort((p,q)=>distance(p,bomb)-distance(q,bomb));
  const watching=near.find(p=>distance(p,bomb)<reach && clear(p,point,map));
  const probe=near.find(p=>distance(p,bomb)<17 && clear(p,point,map) &&
    (knownTap(p,call) || facing(p,bomb)) && (p.castSkills.separated(p,point) || p.castSkills.screened(p,point)));
  if(probe) call.inspectUntil=now+1.2;
  const check=probe ? watching||probe : now<call.inspectUntil && near.find(p=>p.slot===call.checkSlot);
  call.checkSlot=check?.slot;
  const support=check && near.find(p=>p!==check && canSpray(p,point) &&
    clear(p,point,map) && !p.castSkills.separated(p,point));
  call.coverSlot=support?.slot;
}

function recentContact(p,now) {
  // A stream of automatic fire must neither reset reaction time each
  // frame nor keep an entire magazine aimed at an invisible opponent.
  const last=p.brain.volley;
  if(last && now-last.time<1.25) return now-last.time<.72 && facing(p,last)?last:null;
  let mark=p.brain.lastSeen;
  for(const track of p.brain.tracks.values()) {
    if(track.kind==='shot' && track.quality>.15 && (!mark || track.time>mark.time)) mark=track;
  }
  if(mark && now-mark.time<.72 && facing(p,mark)) return mark;
}

// No target actor here. The normal gun, recoil, cover and hit tests decide
// where each bullet lands, even if the source has long since moved.
export function smokeResponse(p,call,bomb,map,now) {
  const skills=p.castSkills;
  if(!skills?.screened || !ready(p) || handsBusy(p)) return;
  const guard=p.team && bomb?.site ? call : null;
  const tap=knownTap(p,guard);
  const check=guard && guard.checkSlot===p.slot;
  const push=guard && {push:bomb.position};
  if(check && (!tap || call.coverSlot!=null)) return push;
  const mark=tap || recentContact(p,now);
  if(!mark) return;
  const age=now-mark.time,skill=composure(p);
  const aim=atHeight(map,mark,tap ? .91 : 1.21);
  if(skills.separated(p,aim)) return check?push:undefined;
  // Leave extra teammates free to use denial utility or watch the flank.
  if(tap && call.coverSlot!=null && call.coverSlot!==p.slot) return;
  if(!clear(p,aim,map)) return tap?push:undefined;
  if(!skills.screened(p,aim)) return check || (tap && !facing(p,aim))?push:undefined;
  if(!canSpray(p,aim) || distance(p,aim)<.8) return tap?push:undefined;
  // A solo guard shoots once before pushing. Covering teammates get a
  // second short burst, leaving time to move even on a checkpoint cue.
  const delay=mark===p.brain.lastSeen?0:.36-.24*skill;
  const elapsed=age-delay;
  if(tap && check) {
    // Budget the run through slow fields using the speed the bot actually has.
    const travel=Math.max(0,distance(p,bomb.position)-reach)/Math.max(.1,runSpeed(p)*pace(p));
    const remaining=(tap.half?checkpoint:defuseTime)-age;
    if(elapsed>(tap.half ? .53 : .78) || remaining<travel+.45) return push;
  }
  if(tap && elapsed>1.35) return call.checkSlot==null?push:undefined;
  if(!tap) {
    if(elapsed>.38 || (p.guns[1]?.ammo || p.guns[2]?.ammo)<4) return;
    p.brain.volley=mark;
  }
  const firing=elapsed>=0 && (elapsed<.43 || (!!tap && elapsed>.84 && elapsed<1.29));
  return {spray:{aim,firing,sweep:Math.sin(elapsed*10+p.slot*2.4)*(tap ? .32 : .2)}};
}

export function suppress(p,spray,dt,arena) {
  const {aim,firing,sweep}=spray,range=distance(p,aim),skill=composure(p);
  const speed=moveBot(p,arena,0,0,dt);
  const yaw=angleTo(p,aim)-p.recoil.yaw*skill;
  const pitch=Math.atan2(aim.y-eye(p),range)-p.recoil.pitch*skill;
  turnToward(p,yaw,dt,true);
  p.pitch+=(pitch-p.pitch)*(1-Math.exp(-15*dt));
  const gun=currentGun(p);
  if(!gun || !firing || speed>2 || Math.abs(turnError(yaw,p.group.rotation.y))>.075 ||
      Math.abs(p.pitch-pitch)>.065 || p.cooldown>1e-8 || p.motion.busy) return;
  const scatter=()=>(Math.random()-.5)*(.78-.42*skill+.018*range);
  return {gun,range,speed,error:{lateral:sweep+scatter(),vertical:.7*scatter()}};
}
