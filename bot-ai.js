import {distance} from './arena.js?v=rounds1';
import {store,offer,purchase} from './loadout.js?v=shop2';
import {switchRound,winTarget} from './rounds.js?v=awards1';
import {audibility} from './acoustics.js?v=ai1';

const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const preferred=['ak','mp5','acr'];

// Make the decision from the opening snapshot, before any bot has spent money.
export function buyForBot(p,team,match) {
  const pistolRound=match && (match.round===1 || match.round===switchRound);
  const mustBuy=!match || match.round===switchRound-1 || match.score.includes(winTarget-1);
  const affordableKit=store.m1a.price+store.light.price;
  const fullKit=store.ak.price+store.light.price;
  const funded=team.filter(q=>q.armed || q.startCash>=affordableKit).length;
  const nextLoss=p.losses>=2?2900:p.losses?2500:1900;
  const save=!mustBuy && !pistolRound && !p.guns[1] && p.cash<fullKit && funded<2;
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
  if(!p.guns[1] && basic && p.slot===2) buy('deagle') || buy('p228');
  if(!buy('heavy') && p.armor<store.light.armor) buy('light');
  if(!p.guns[1] && basic && p.slot!==2) buy('deagle') || buy('p228');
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

export function hear(p,source,kind,now,arena,random=Math.random) {
  if(!p.hp || !source.hp || p.team===source.team || source.team===undefined) return;
  const strength=audibility(p,source,kind,arena);
  if(!strength) return;
  const last=p.brain.tracks.get(source.slot);
  if(last && (now-last.time<.07 || (last.kind==='sight' && now-last.time<.16))) return;
  const angle=random()*Math.PI*2;
  const error=(1-strength)**2*(kind==='step'?.72:1.15)*random();
  const guess={x:source.x+Math.cos(angle)*error,z:source.z+Math.sin(angle)*error};
  const point=arena.clear(guess.x,guess.z) && arena.open(source,guess)?guess:source;
  observe(p,source.slot,point,now,kind,strength);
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
  let best,top=-Infinity;
  for(const [key,track] of p.brain.tracks) {
    const age=now-track.time;
    if(age>4.2) {p.brain.tracks.delete(key);continue;}
    const priority=track.quality*1.5-age-distance(p,track)*.06+(track.kind==='shot'?.4:0);
    if(priority>top) {best=track;top=priority;}
  }
  return best && predict(best,now,arena);
}

export function angleTo(p,point) {
  return Math.atan2(p.x-point.x,p.z-point.z);
}
export function turnError(angle,yaw) {
  return Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
}

export function botSees(p,q,arena,range=distance(p,q)) {
  return range<35 && Math.abs(turnError(angleTo(p,q),p.group.rotation.y))<=1.22 && arena.open(p,q);
}

export function findTarget(p,roster,arena,now,maxRange=35,random=Math.random) {
  let target,closest=maxRange;
  for(const q of roster) {
    if(q.team===p.team || !q.hp || q.shield) continue;
    const d=distance(p,q);
    if(d>=closest) continue;
    // The close-range reflex can turn a bot around, but cannot spot behind it.
    if(d<=1.5 ? !arena.open(p,q) : !botSees(p,q,arena,d)) continue;
    target=q;
    closest=d;
  }
  if(!target) return;
  if(target!==p.target) {
    const prev=p.brain.tracks.get(target.slot);
    const alerted=prev && now-prev.time<1.5;
    p.brain.noticedAt=now;
    p.brain.burst=0;
    p.cooldown=Math.max(p.cooldown,(alerted?.14:.26)+random()*.15);
  }
  observe(p,target.slot,target,now,'sight',1);
  return target;
}

export function navigationPace(p,clue,goal,urgent,defuse) {
  if(urgent) return 5.6;
  if(clue && distance(p,clue)<14) return 2.25;
  if(defuse && goal && distance(p,goal)<8) return 2.35;
  return 4.65;
}

// Aim is subject to reaction time, facing, movement and shot grouping.
// The offset is measured across the target's plane, in scene units.
export function botShot(p,target,gun,now,speed,random=Math.random) {
  const range=distance(p,target);
  const track=p.brain.tracks.get(target.slot);
  const movement=Math.min(1,Math.hypot(track.vx,track.vz)/6.6);
  const settled=clamp((now-p.brain.noticedAt)/.82,0,1);
  const accuracy=({mp5:1.17,m1a:.83,m700:.71,acr:.94,usp:1.08})[gun.id]||1;
  const spread=(.177+range*.012)*accuracy*(1+.31*movement+.09*speed+.11*p.brain.burst+.23*(1-settled));
  const jitter=()=>random()+random()+random()-1.5;
  const missAngle=turnError(angleTo(p,target),p.group.rotation.y);
  const lateral=Math.sin(missAngle)*range+jitter()*spread*2;
  const y=1.23-.40*target.duck+.72*target.height+jitter()*(.42+range*.011);
  const height=y-target.height;
  const head=1.53-.44*target.duck,waist=.82-.23*target.duck;
  let zone;
  if(height>=head && height<=head+.33 && Math.abs(lateral)<=.18) zone='head';
  else if(height>=waist && height<head && Math.abs(lateral)<=.29) zone='body';
  else if(height>=.03 && height<waist && Math.abs(lateral)<=.24) zone='legs';
  if(gun.mode==='auto') {
    const count=range>16?2:range>8?3:4;
    if(++p.brain.burst>=count) {
      p.cooldown=Math.max(p.cooldown,.29+range*.008+random()*.1);
      p.brain.burst=0;
    }
  } else {
    p.cooldown=Math.max(p.cooldown,(gun.id==='deagle'?.47:.28)+random()*.12);
  }
  return {zone,lateral,y};
}
