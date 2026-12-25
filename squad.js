import {distance} from './arena.js';

// The squad receives only its own roster and copied map reports. A casualty
// marks where the ally fell, never where a hidden killer fired from.
export function reportLoss(allies,fallen,now) {
  for(const p of allies) if(p.hp && p.team===fallen.team && p.brain) {
    p.brain.loss={x:fallen.x,z:fallen.z,time:now};
    p.brain.checkUntil=now+1.4+Math.random()*.8;
  }
}

export function coordinate(order,team,allies,contacts,sites,now,remaining,carrier) {
  const squad=order.squads[team];
  if(now<squad.review) return;
  const skill=squad.mastery??.5;
  squad.review=now+.9-.7*skill;
  const living=allies.filter(p=>p.hp && p.team===team);
  const bots=living.filter(p=>p.brain);
  if(!bots.length) return;
  const evidence=[];
  for(const mark of contacts) if(mark.lost<.8+1.2*skill) evidence.push({x:mark.x,z:mark.z,weight:1});
  // Collapse duplicate sound reports from several ears. Keep the best estimate.
  const cues=new Map();
  for(const p of bots) {
    for(const [id,r] of p.brain.tracks) {
      if(now-r.time>(r.kind==='sonar'?1:2.2) || r.kind==='illusion'||r.kind==='sight') continue;
      if(!cues.has(id)||cues.get(id).quality<r.quality) cues.set(id,r);
    }
  }
  for(const r of cues.values()) if(!evidence.some(m=>distance(m,r)<2))
    evidence.push({x:r.x,z:r.z,weight:r.kind==='alarm'||r.kind==='sonar'?1:.6});
  const loss=bots[0].brain.loss;
  if(loss && now-loss.time<5) evidence.push({...loss,weight:1.25});
  for(const p of bots) {
    const avoided=p.brain.detour;
    if(avoided?.retreat && avoided.until>now) evidence.push({...avoided.origin,weight:1});
  }
  const pressure=site=>evidence.reduce((n,e)=>n+(distance(e,site)<21?e.weight:0),0);
  const [a,b]=sites;
  if(team===0) {
    // Rotate a helper from mid or the weak side, leaving a sentry behind.
    const hot=pressure(a)>pressure(b)?a:b;
    if(pressure(hot)<(skill<.25?1.6:1) || pressure(hot)<=pressure(hot===a?b:a)) return;
    const anchor=living.find(p=>order.assignments.get(p).lane===hot.name);
    const help=bots.filter(p=>p!==anchor && order.assignments.get(p).lane!==hot.name);
    help.sort((p,q)=>distance(p,hot)-distance(q,hot));
    // Experienced teams keep a weak-side anchor until a full commitment.
    if(skill>.65 && pressure(hot)<3) {
      const sentry=help.findLast(p=>order.assignments.get(p).lane===(hot===a?b:a).name);
      if(sentry) help.splice(help.indexOf(sentry),1);
    }
    const count=pressure(hot)>=2?2:1;
    for(const p of help.slice(0,Math.min(count,Math.max(0,living.length-1)))) {
      const task=order.assignments.get(p);
      task.support=hot;task.supportUntil=now+5;
    }
    return;
  }
  if(!carrier || remaining<26 || now<6 || now<squad.commitUntil) return;
  const other=order.main===a?b:a;
  // A human carrying the case leads. Otherwise call one coordinated pivot
  // after sustained resistance, rather than reacting to each individual ping.
  const led=!carrier.brain && carrier.z>-18 && Math.abs(carrier.x)>12;
  const pivot=led?Math.sign(carrier.x)===Math.sign(other.x):
    carrier.brain && distance(carrier,order.main)>7 && pressure(order.main)>=2.2-1.2*skill+pressure(other);
  if(!pivot) {squad.since=null;return;}
  squad.since??=now;
  if(now-squad.since<(led?.5:1.55)*(1.6-1.2*skill)) return;
  squad.since=null;squad.commitUntil=now+14;
  order.main=other;
  for(const p of bots) {
    const task=order.assignments.get(p);
    // Keep a deep lurker behind the rotation while the main group crosses.
    if(skill>.72 && task.flank && p!==carrier && task.index>task.route.length/2 &&
        remaining>36 && living.length>=4) continue;
    task.site=other;task.index=task.route.length;task.flank=false;
    task.rotate=true;task.rear=false;p.plan=0;
  }
}
