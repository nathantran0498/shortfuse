import {smokeDuration} from '../effects/smoke.js';
import {sand} from '../effects/sand.js';
import {distance} from '../maps/arena.js';

// Commit a bounded window to each available role. No action is granted for
// free: the bot still has to face the lane, equip and release the real skill.
const steps=[
  ['recon',{Scout:'C',Coda:'C'}],
  ['screen',{Bastion:'E',Bruma:'E',Dune:'E'}],
  ['bind',{Warden:'C'}],
  ['clear',{Miro:'C',Dune:'C',Bruma:'C',Suture:'Q'}],
  ['entry',{Myth:'C',Speare:'Q',Vitra:'C'}]
];
export function sequence(c,order,site,carrier,now) {
  if(c.skill<.27 || !site) return;
  const participants=c.bots.filter(p=>p.hp && p!==carrier && !p.remote && !p.kit.suppressed &&
    !order.assignments.get(p).flank && distance(p,site)<23).sort((a,b)=>distance(a,site)-distance(b,site));
  const slots=[];
  let at=now;
  for(const [type,keys] of steps) {
    const p=participants.find(q=>q.kit[keys[q.hero]] && !slots.some(s=>s.actor===q));
    if(!p) continue;
    slots.push({type,actor:p,key:keys[p.hero],at,deadline:at+1.15});
    at+=type==='recon'?.85:type==='entry'?.95:.47;
    if(slots.length>=(c.skill<.53?2:c.skill<.72?3:4)) break;
  }
  if(slots.length>=2) c.combo={site,slots,go:at+.45,until:at+1.45,casts:0};
}
export function noteRelease(order,p,key,now) {
  const c=order?.calls?.[p.team],combo=c?.combo;
  if(!combo || combo.until<now) return;
  const slot=combo.slots.find(s=>s.actor===p && s.key===key && s.at<=now && !s.used);
  if(!slot) return;
  slot.used=true;
  if(++combo.casts===2) c.chains=(c.chains||0)+1;
  if(slot.type==='entry') combo.go=Math.min(combo.until,now+1.15);
}
export function noteEnemyAbility(c,slot,hero,key,now) {
  if(!hero || key!=='E' || !['Bruma','Dune','Bastion'].includes(hero)) return;
  // Infer a window only after witnessing both charges from the same agent.
  const times=(c.screens??=new Map()).get(slot)||[];
  times.push(now);
  if(times.length>2) times.shift();
  c.screens.set(slot,times);
  if(times.length===2 && now-times[0]<40) {
    const duration=hero==='Bruma'?13:hero==='Dune'?sand.cloudTime+sand.cloudDelay:smokeDuration;
    c.screenGap={from:now+duration,until:Math.min(now+duration+6,times[0]+45)};
  }
}

export function suggest(c,key,now) {
  if(!key || c.suggestion?.key===key && c.suggestion.until>now || now<c.quietUntil) return;
  c.suggestion={key,until:now+3.5};
  c.quietUntil=now+5;
}

// Both game and simulation use the same shared sightings. Do not inspect
// opponents' inventories, orders or positions outside those reports.
export function shapeFight(order,c,team,bots,allies,live,site,bomb,now,left) {
  const task=p=>order.assignments.get(p);
  const skill=c.skill,advantage=allies.length-c.enemyCount;
  const urgent=left<(bomb.site?12:18);
  const alone=allies.length===1;
  const protect=advantage>=2 || c.enemyCount===1 && advantage>0;
  const close=bots.filter(p=>distance(p,site)<16);
  const launch=c.combo && now<c.combo.go && c.combo.slots.some(s=>s.actor.hp);
  if(team && !bomb.site && c.execute && now-c.execute<4 && !urgent) {
    if(launch && !live.length) suggest(c,'holding',now);
    else if(!launch) suggest(c,'rushing',now);
  }
  if(!team && !bomb.site && c.focus && now-c.lastProof<1) suggest(c,'go-'+c.focus.name.toLowerCase(),now);
  if(advantage<0 && team && !bomb.site && now<6 && !urgent && bots.some(p=>task(p).flank)) suggest(c,'lurk',now);
  if(now>=c.screenGap?.from && now<c.screenGap.until && !urgent && live.length<2 && skill>.48 && close.length>=2) {
    c.pressUntil=now+1;
    suggest(c,'rushing',now);
  }
  if(skill>=.5 && !urgent && !alone && live.length===1 && now>=(c.pairAgain??0)) {
    const mark=live[0];
    const pair=bots.filter(p=>distance(p,mark)<13 && !p.remote && !p.motion.reloading &&
      p!==bomb.carrier && p!==bomb.worker && !task(p).saving && p.hp>25)
      .sort((p,q)=>distance(p,mark)-distance(q,mark));
    const first=pair[0],second=pair.find(p=>first && p!==first && distance(p,first)<9);
    if(second) {
      // One player shows a shoulder while the partner takes the wider line.
      const at=now+.5-.32*skill;
      for(const [i,p] of [first,second].entries()) {
        p.brain.pair={at,until:at+.68,watch:{x:mark.x,z:mark.z},side:i?-1:1};
      }
      c.pairs=(c.pairs||0)+1;c.pairAgain=now+3.2;
    }
  }
  for(const p of bots) {
    const t=task(p),b=p.brain;
    if(b.pair?.until<=now) b.pair=null;
    b.protect=protect && !urgent && p.mastery>.22;
    b.isolate=alone && c.enemyCount>=2 && p.mastery>.35 && !urgent;
    b.press=now<c.pressUntil || (advantage<=-2 && !alone && p.style==='aggressive' && !urgent);
    if(t.saving || urgent || p===bomb.worker) continue;
    if(b.protect && !team && !bomb.site) t.forward=null;
    if(launch && !live.length && !t.flank && !t.decoy && distance(p,site)<12 &&
       (team && !bomb.site || !team && bomb.site && left>16)) {
      t.waitFor={x:p.x,z:p.z};
      t.lead=null;
    }
    if(b.press && !launch && !bomb.site && team) t.waitFor=null;
    if(advantage===1 && c.enemyCount===1 && !alone && !bomb.site && team && !live.length &&
        p!==bomb.carrier && skill>.34) {
      const mate=bomb.carrier||bots[0];
      if(mate && mate!==p && distance(p,mate)>6) t.lead={x:mate.x,z:mate.z};
    }
    if(b.isolate && live.length>1) {
      // Slice the closest angle and break sight to the second.
      const sorted=live.slice().sort((a,b)=>distance(p,a)-distance(p,b));
      t.look=sorted[0];b.crossThreat={...sorted[1],time:now};
    }
    if(team && bomb.site && !t.deny && t.holdBomb && b.protect) t.trade=null;
  }
}
