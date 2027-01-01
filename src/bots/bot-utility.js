import {throwHeight} from '../agents/throw-motion.js';
import {launchDrone} from './bot-drone.js';
import {wardenDecision} from './warden-bot.js';
import {wardenSpec} from '../agents/warden/warden-devices.js';
import {agents,purchaseSkill} from '../agents/agents.js';
import {Vector3} from '../../vendor/three.module.min.js';
import {initBeam,hitsAgent,beams} from '../effects/beams.js';
import {inSurge} from '../agents/speare/speare.js';
import {aftershock} from '../agents/coda/coda-motion.js';
import {distance,feet} from '../maps/arena.js';
import {angleTo,buyForBot,turnError} from './bot-ai.js';
import {botCast} from '../agents/casting.js';
import {handsBusy} from '../agents/hand-actions.js';
import {kindOf,throwRanges,radii,metre,satchelReady} from '../agents/skills.js';
import {coverWithSmoke} from './tactics.js';

export function restockBot(p,team,match) {
  p.finalBuy=match && (match.overtime || match.round===match.switchRound-1 || match.score.includes(match.winTarget-1));
  const recon=p.hero==='Scout' && p.mastery>.35 && p.guns[1];
  const key=p.team?(recon?'C':null):({Warden:'Q',Miro:'Q',Suture:'C',Amore:'C'})[p.hero];
  if(key) purchaseSkill(p,key);
  const reserve=buyForBot(p,team,match)||0;
  const priority=p.mastery>.3?({Controller:['E','C','Q'],Initiator:['C','Q','E'],
    Defender:['Q','E','C'],Vanguard:['Q','C','E']})[agents[p.hero].role]:null;
  for(const id of priority||(p.slot===2?['C','Q','E']:['Q','C','E'])) {
    if(p.mastery==null || p.cash-agents[p.hero][id].price>=reserve) purchaseSkill(p,id);
  }
}

// A team reserves one short casting window per effect and area, including the
// hand wind-up. The original cast always decides validity and spends charges.
const categories={mistJet:'blind',warp:'suppress',interrupter:'disable',barrage:'damage',surge:'stun',aftershock:'stun',magnet:'slow',disarm:'disarm',flash:'blind',prism:'blind',satchel:'stun',shockorb:'stun',grenade:'damage',
  quicksand:'slow',pressure:'slow',smoke:'screen',coldSmoke:'screen',sandorb:'screen',drone:'recon'};
const splash=new Set(['grenade','shockorb','pressure','satchel','quicksand','barrage','aftershock']);
export function safeCast(kind,p,goal,allies,arena,delay=0) {
  if(!goal) return true;
  const blind=kind==='flash'||kind==='prism';
  if(!blind && !splash.has(kind)) return true;
  const radius=kind==='aftershock'?aftershock.radius:radii[kind]*metre;
  return !allies.some(q=>{
    if(q===p || !q.hp || q.team!==p.team) return false;
    const d=distance(q,goal);
    if(blind) {
      const yaw=q.lookYaw??q.group?.rotation.y;
      const y=goal.y??(arena.ground?.(goal.x,goal.z)??0)+.5;
      return (d<5 || Math.abs(turnError(angleTo(q,goal),yaw))<1) &&
        arena.open(q,goal,0,feet(q)+1.63-.44*(q.duck||0),y);
    }
    const lead=Math.min(delay,.65)*(p.mastery??.5);
    const dx=(q.brain?.vx||0)*lead,dz=(q.brain?.vz||0)*lead;
    const t=Math.max(0,Math.min(1,((goal.x-q.x)*dx+(goal.z-q.z)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(q.x+dx*t-goal.x,q.z+dz*t-goal.z)<radius+.2;
  });
}

function clearLine(p,kind,yaw,pitch,roster) {
  if(!beams[kind] && kind!=='surge') return true;
  const dir=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  const wave={kind,yaw,x:p.x,z:p.z,dir};
  if(kind!=='surge') {
    dir.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
    initBeam(wave,new Vector3(p.x,feet(p)+1.63-.44*p.duck,p.z),dir);
  }
  return !roster.some(q=>q!==p && q.hp && q.team===p.team &&
    (kind==='surge'?inSurge(q,wave):hitsAgent(wave,q)));
}

// Score the point of effect after bounces, rather than only the first
// floor contact. Avoid wasting the wind-up on a near wall or the pilot.
function aimThrow(p,kind,goal,yaw,pitch,skills,map,roster) {
  const level=p.mastery??.5,d=distance(p,goal);
  const bounce=kind==='shockorb'||kind==='flash'||kind==='scrambler'||kind==='interrupter';
  const offsets=level<.24?[0]:level<.62?[0,.11]:[0,.08,-.05,.22];
  const ground=map.ground(goal.x,goal.z);
  const drop=ground-feet(p)-throwHeight+.44*(p.duck||0);
  const floor=Math.atan2(drop,Math.max(1,d-(bounce?3.9:0)));
  let best;
  for(const delta of offsets) {
    const angle=(bounce?floor:pitch)+delta;
    const at=skills.predictThrow(p,kind,yaw,angle);
    if(!at) continue;
    const miss=Math.hypot(distance(at,goal),Math.max(0,Math.abs(at.y-ground)-1.7));
    if(miss>Math.max(2.7,(radii[kind]??3)*metre*.86) || (best && miss>=best.miss)) continue;
    if(splash.has(kind) && distance(p,at)<radii[kind]*metre+.25) continue;
    if(!safeCast(kind,p,at,roster,map,.45+at.time)) continue;
    best={pitch:angle,at,miss};
    if(miss<.8) break;
  }
  return best;
}

// Only gate the start of an equip. Already committed gestures keep playing,
// and a remote activation of an existing device can still go through.
const guardedKits=new WeakMap();
export function keepWeapon(skills) {
  if(guardedKits.has(skills)) return guardedKits.get(skills);
  const guarded={...skills,keepGun:true,cast(p,key,...args) {
    const kind=kindOf(p,key);
    const recast=(kind==='anchor'||kind==='perfume'||kind==='interceptor') && skills.owned(p,kind);
    // Suture evaluates the wind-up against the current duel in castCocoon.
    if(!recast && kind!=='cocoon') return false;
    return skills.cast(p,key,...args);
  }};
  guardedKits.set(skills,guarded);
  return guarded;
}

// Deathmatch and bomb rounds share the same physical and friendly-fire
// checks. Only the bomb squad has a schedule for chaining skills.
export function checkedCasts(skills,map,roster,now,intent,call,saveGrenade=false) {
  return {...skills,cast(actor,key,yaw,pitch,buying,goal) {
    const kind=kindOf(actor,key),type=categories[kind];
    if(skills.keepGun && !['anchor','perfume','interceptor','cocoon'].includes(kind)) return false;
    let aim=goal||intent;
    if(aim && skills.separated?.(actor,aim) && (throwRanges[kind] || ['warp','mistJet','footdisc','sensor','interrupter'].includes(kind))) return false;
    const entry=call?.reserved?.entry;
    if(type && aim && entry?.until>now && distance(entry,aim)<6 && type!=='screen') return false;
    if(!clearLine(actor,kind,yaw,pitch,roster)) return false;
    if(call && type && aim && (actor.mastery??.5)>.2) {
      const last=call.reserved?.[type];
      if(last && last.until>now && distance(last,aim)<6) return false;
      if(saveGrenade && kind==='grenade') return false;
    }
    if(aim && !buying && skills.predictThrow && (throwRanges[kind] || kind==='interrupter') &&
        !['trap','magnet','disarm'].includes(kind)) {
      if(actor.brain.testedAt===now || now<actor.brain.retryThrow) return false;
      actor.brain.testedAt=now;
      const plan=aimThrow(actor,kind,aim,yaw,pitch,skills,map,roster);
      if(!plan) {actor.brain.retryThrow=now+.32-.21*(actor.mastery??.5);return false;}
      pitch=plan.pitch;aim=plan.at;
    } else if(!safeCast(kind,actor,aim,roster,map)) return false;
    const used=skills.cast(actor,key,yaw,pitch,buying,goal);
    if(used && call && type && aim) {
      call.reserved??={};
      call.reserved[type]={x:aim.x,z:aim.z,until:now+(type==='screen'?6:2.4)};
    }
    return used;
  }};
}

export function teamCast(p,order,objective,skills,map,target,clue,now,dt,roster,indirect=null) {
  const task=order.assignments.get(p),call=order.calls[p.team];
  if(p.remote) return botCast(p,skills,target,clue,dt,true,{map,objective,call,now});
  if(p.action||p.kit.stun||handsBusy(p)||p.kit.channel||p.kit.pulling||p.kit.suppressed||p.kit.flash||task.saving) return;
  const attack=!!p.team,plant=objective.site;
  const combo=call.combo;
  const slot=combo?.until>now && combo.slots.find(s=>s.actor===p && !s.used && s.deadline>now);
  const since=now-(plant?call.planted:call.execute);
  const site=plant?objective.position:!attack||task.decoy?task.site:order.main;
  const close=distance(p,site);
  const deny=plant && attack && task.deny;
  const prep=!!call.execute && attack && !plant && !task.flank && !task.decoy && since>=0 && since<3.5;
  const retake=plant && !attack && since>=0 && close<16;
  // A friendly field is a shared cue, including one thrown by the player.
  // Do not look up the identities or count of hidden enemies caught inside.
  let bind;
  if((p.mastery??.5)>.34) for(const o of skills.objects||[]) {
    if(o.owner?.team!==p.team || o.flying || o.disabled) continue;
    if(o.kind==='magnet' && o.age<wardenSpec.C.duration-.65 && distance(p,o)<19 && p.hero==='Miro') bind=o;
    if(o.kind==='disarm' && p.mastery>.54 && o.age>wardenSpec.X.fuse-.32*p.mastery &&
        distance(p,o)<18 && distance(site,o)<wardenSpec.X.radius*metre)
      call.pressUntil=Math.max(call.pressUntil||0,now+1+2*p.mastery);
  }
  // Detonate a placed charge without re-equipping it or spending another Q.
  const satchel=p.hero==='Scout' && skills.owned?.(p,'satchel');
  const mark=deny?site:target||clue;
  if(satchel && mark && satchelReady(satchel) && distance(p,satchel)>satchel.radius && distance(satchel,mark)<satchel.radius &&
      !skills.separated?.(satchel,mark) && safeCast('satchel',p,satchel,roster,map)) {
    skills.burst(satchel);return;
  }
  const recon=p.hero==='Scout' && !target && p.kit.C && !deny &&
    (slot?.type==='recon' || prep || retake || (attack && !plant && !task.flank && close<15 && now>3) ||
      (!attack && !plant && (clue || task.screen)));
  const intent=deny?site:slot && !target?combo.site:target||clue||(!attack && !plant && task.screen)||((prep||retake||task.decoy)&&close<19?site:null);
  if(!target && !intent && !recon && p.hero!=='Warden' && !p.kit.tether && p.hero!=='Miro' && !(p.hero==='Coda' && task.decoy)) return;
  const saveGrenade=!deny && attack && !plant && !bind && p.mastery>.5 && !target && slot?.key!=='C';
  const casts=checkedCasts(skills,map,roster,now,intent,call,saveGrenade);
  if(recon && !skills.keepGun && !p.kit.wait && (!slot || slot.at<=now) && now>=(p.brain.droneRetry??0)) {
    p.brain.droneRetry=now+.48;
    if(launchDrone(p,casts,map,intent||site,objective,roster)) {p.kit.wait=1.25;return;}
  }
  if(p.hero==='Warden') return wardenDecision(p,casts,{target,clue:clue||indirect,task,
    site:slot?combo.site:site,slot,objective,prep,retake,deny,now,dt,roster});
  if(bind && !target && !deny && !p.kit.wait && p.kit.C && !slot && map.open(p,bind)) {
    const yaw=angleTo(p,bind),pitch=Math.atan2(-throwHeight,distance(p,bind));
    const impact=skills.predictThrow?.(p,'grenade',yaw,pitch);
    if(impact && distance(impact,bind)<3.5 && safeCast('grenade',p,impact,roster,map) &&
       casts.cast(p,'C',yaw,pitch,false,bind)) {p.kit.wait=1.25;return;}
  }
  if(slot && !target && !deny && !p.kit.wait) {
    if(now<slot.at) return;
    if(slot.type==='screen') {
      if(coverWithSmoke(p,order,objective,casts,map,clue,now)) return;
    } else {
      const kind=kindOf(p,slot.key),range=distance(p,intent);
      if(kind!=='drone' && range>4 && range<(throwRanges[kind]??16)*metre && map.open(p,intent)) {
        const pitch=kind==='warp'?0:Math.atan2(map.ground(intent.x,intent.z)-p.ground-throwHeight,range);
        if(casts.cast(p,slot.key,angleTo(p,intent),pitch,false,intent)) {p.kit.wait=1.25;return;}
      }
    }
    return;
  }
  // Prepare before exposing a gun angle. Respect reserved entry windows,
  // and avoid a stationary channel or a long detour while carrying the bomb.
  if(!target && !skills.keepGun && !p.kit.wait && intent && !deny && !slot && objective.carrier!==p) {
    const d=distance(p,intent),level=p.mastery??.5,k=p.kit;
    const angle=angleTo(p,intent),height=map.ground(intent.x,intent.z)-feet(p);
    const push=prep || retake || task.screen || clue;
    const personal=({Myth:'haste',Vitra:'reflect',Bastion:'armor',Amore:'calm'})[p.hero];
    if(personal && k.Q && !k[personal] && d>4 && d<9+6*level && push &&
        !(p.hero==='Amore' && skills.owned?.(p,'perfume')) && casts.cast(p,'Q',angle,0)) {
      k.wait=.85-.4*level;return;
    }
    if(push && !prep && level>.28 && d>5 && d<16 && !task.decoy) {
      const key=({Scout:'Q',Myth:'C',Speare:'Q',Miro:'C',Bruma:'Q',Suture:'Q',Coda:'C'})[p.hero];
      if(key && k[key] && !satchel) {
        const kind=kindOf(p,key),beam=beams[kind];
        const reachable=(kind==='warp'||map.open(p,intent)) && (!beam || d<=beam.range*metre);
        if(reachable && casts.cast(p,key,angle,Math.atan2(height-(beam?0:throwHeight),d),false,intent)) {
          k.wait=1.6-.65*level;return;
        }
      }
    }
  }
  if(!target && !p.kit.wait && intent && (prep||retake||deny||task.decoy)) {
    const key=deny?({Miro:'C',Bruma:'C',Dune:'C',Speare:'Q',Scout:'Q'})[p.hero]:
      ({Coda:'C',Speare:'Q',Myth:'C',Vitra:'C',Bruma:'Q'})[p.hero];
    if(key && p.kit[key]) {
      const kind=kindOf(p,key),d=distance(p,intent),type=categories[kind];
      const when=type==='blind'?1.1:.7;
      if((deny||task.decoy||since>=when) && d>4 && d<=(throwRanges[kind]??12)*metre && map.open(p,intent)) {
        const pitch=kind==='mistJet'?0:Math.atan2(map.ground(intent.x,intent.z)-p.ground-throwHeight,d);
        if(casts.cast(p,key,angleTo(p,intent),pitch,false,intent)) {p.kit.wait=1.25;return;}
      }
    }
  }
  if(attack && !plant && !target && !clue && !prep && !task.decoy) return;
  if(!attack && !plant && !target && !clue && !task.screen && p.hero!=='Miro') return;
  if(!deny && (attack || plant || (!target && task.screen)) && (!attack || !plant || p.kit.E>1) &&
      coverWithSmoke(p,order,objective,casts,map,target||clue,now)) return;
  if(!target && prep && since<1.4) return;
  botCast(p,casts,target||indirect,clue,dt,true,p.hero==='Suture'?{map,objective,now}:undefined);
}
