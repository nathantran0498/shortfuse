import {wardenDecision} from './warden-bot.js';
import {wardenSpec} from './warden-devices.js';
import {agents,purchaseSkill} from './agents.js?v=options1';
import {distance} from './arena.js';
import {angleTo,buyForBot,turnError} from './bot-ai.js?v=team3';
import {botCast} from './casting.js?v=balance7';
import {handsBusy} from './hand-actions.js?v=optics1';
import {kindOf,throwRanges,metre} from './skills.js?v=balance7';
import {coverWithSmoke} from './tactics.js?v=team3';

export function restockBot(p,team,match) {
  p.finalBuy=match && (match.overtime || match.round===match.switchRound-1 || match.score.includes(match.winTarget-1));
  const key=!p.team && ({Warden:'Q',Miro:'Q',Suture:'C',Amore:'C'})[p.hero];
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
const categories={magnet:'slow',disarm:'disarm',flash:'blind',prism:'blind',satchel:'stun',shockorb:'stun',grenade:'damage',
  quicksand:'slow',pressure:'slow',smoke:'screen',coldSmoke:'screen',sandorb:'screen',drone:'recon'};
export function safeCast(kind,p,goal,allies,arena) {
  if(!goal) return true;
  const blind=categories[kind]==='blind';
  if(!blind && !['grenade','shockorb','pressure','satchel','quicksand'].includes(kind)) return true;
  return !allies.some(q=>{
    if(q===p || !q.hp || q.team!==p.team) return false;
    const d=distance(q,goal);
    if(!blind) return d<4.6;
    const yaw=q.lookYaw??q.group?.rotation.y;
    return arena.open(q,goal) && (d<5 || Math.abs(turnError(angleTo(q,goal),yaw))<1);
  });
}
// Only gate the start of an equip. Already committed gestures keep playing,
// and a remote activation of an existing device can still go through.
const guardedKits=new WeakMap();
export function keepWeapon(skills) {
  if(guardedKits.has(skills)) return guardedKits.get(skills);
  const guarded={...skills,cast(p,key,...args) {
    const kind=kindOf(p,key);
    const recast=(kind==='anchor'||kind==='perfume'||kind==='interceptor') && skills.owned(p,kind);
    if(!recast) return false;
    return skills.cast(p,key,...args);
  }};
  guardedKits.set(skills,guarded);
  return guarded;
}

export function teamCast(p,order,objective,skills,map,target,clue,now,dt,roster,indirect=null) {
  const task=order.assignments.get(p),call=order.calls[p.team];
  if(p.remote) return botCast(p,skills,target,clue,dt,true);
  if(handsBusy(p)||p.kit.channel||p.kit.pulling||p.kit.suppressed||p.kit.flash||task.saving) return;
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
  const intent=deny?site:slot && !target?combo.site:target||clue||(!attack && !plant && task.screen)||((prep||retake||task.decoy)&&close<19?site:null);
  if(!target && !intent && p.hero!=='Warden' && !p.kit.tether && p.hero!=='Miro' && !(p.hero==='Coda' && task.decoy)) return;
  const casts={...skills,cast(actor,key,yaw,pitch,buying,goal) {
    const kind=kindOf(actor,key),type=categories[kind];
    const aim=goal||(kind==='sandorb' && !attack && task.screen)||intent;
    if(aim && skills.separated?.(actor,aim) && (throwRanges[kind] || ['warp','mistJet','footdisc','sensor','interrupter'].includes(kind))) return false;
    const entry=call.reserved?.entry;
    if(type && aim && entry?.until>now && distance(entry,aim)<6 && type!=='screen') return false;
    if(type && aim && p.mastery>.2) {
      const last=call.reserved?.[type];
      if(last && last.until>now && distance(last,aim)<6) return false;
      if(!safeCast(kind,p,aim,roster,map)) return false;
      if(!deny && attack && !plant && kind==='grenade' && !bind && p.mastery>.5 && !target && slot?.key!==key) return false;
    }
    const used=skills.cast(actor,key,yaw,pitch,buying,goal);
    if(used && type && aim) {
      call.reserved??={};
      call.reserved[type]={x:aim.x,z:aim.z,until:now+(type==='screen'?6:2.4)};
    }
    return used;
  }};
  if(p.hero==='Warden') return wardenDecision(p,casts,{target,clue:clue||indirect,task,
    site:slot?combo.site:site,slot,objective,prep,retake,deny,now,dt,roster});
  if(bind && !target && !deny && !p.kit.wait && p.kit.C && !slot && map.open(p,bind)) {
    const yaw=angleTo(p,bind),pitch=Math.atan2(-1.45,distance(p,bind));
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
      if(range>4 && range<(throwRanges[kind]??16)*metre && map.open(p,intent)) {
        const pitch=['drone','warp'].includes(kind)?0:Math.atan2(map.ground(intent.x,intent.z)-p.ground-1.45,range);
        if(casts.cast(p,slot.key,angleTo(p,intent),pitch,false,intent)) {p.kit.wait=1.25;return;}
      }
    }
    return;
  }
  if(!target && !p.kit.wait && intent && (prep||retake||deny||task.decoy)) {
    const key=deny?({Miro:'C',Bruma:'C',Dune:'C',Speare:'Q',Scout:'Q'})[p.hero]:
      ({Scout:'C',Coda:'C',Speare:'Q',Myth:'C',Vitra:'C',Bruma:'Q'})[p.hero];
    if(key && p.kit[key]) {
      const kind=kindOf(p,key),d=distance(p,intent),type=categories[kind];
      const when=type==='recon'?0:type==='blind'?1.1:.7;
      if((deny||task.decoy||since>=when) && d>4 && d<=(throwRanges[kind]??12)*metre && map.open(p,intent)) {
        const pitch=kind==='mistJet'?0:Math.atan2(map.ground(intent.x,intent.z)-p.ground-1.45,d);
        if(casts.cast(p,key,angleTo(p,intent),pitch,false,intent)) {p.kit.wait=1.25;return;}
      }
    }
  }
  if(attack && !plant && !target && !clue && !prep && !task.decoy) return;
  if(!attack && !plant && !target && !clue && !task.screen && p.hero!=='Miro') return;
  if(!deny && (attack || plant || (!target && task.screen)) && (!attack || !plant || p.kit.E>1) &&
      coverWithSmoke(p,order,objective,casts,map,target||clue,now)) return;
  if(!target && prep && since<1.4) return;
  botCast(p,casts,target||indirect,clue,dt,true);
}
