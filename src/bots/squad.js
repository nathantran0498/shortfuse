import {distance} from '../maps/arena.js';

// The squad receives only its own roster and copied map reports. A casualty
// marks where the ally fell, never where a hidden killer fired from.
export function reportLoss(allies,fallen,now) {
  for(const p of allies) if(p.hp && p.team===fallen.team && p.brain) {
    p.brain.loss={x:fallen.x,z:fallen.z,time:now};
    p.brain.checkUntil=now+1.4+Math.random()*.8;
  }
}

// Commit to the breach while a teammate controls the site or the carrier
// has a clear final approach. Never infer control from hidden opponents.
export function updateApproach(order,allies,marks,bomb,now) {
  const squad=order.squads[1],carrier=bomb.carrier;
  squad.plantSite=null;
  if(!carrier?.brain || bomb.site) {squad.run=null;return;}
  const site=bomb.siteAt(carrier)||order.main;
  const d=distance(carrier,site);
  const run=squad.run;
  if(!run || run.carrier!==carrier || run.site!==site || d<run.best-1) {
    squad.run={carrier,site,best:d,advanced:now};
    squad.since=null;
  }
  const occupied=allies.some(q=>q.hp && bomb.siteAt(q)===site);
  const close=d<=12 && bomb.arena.open(carrier,site,.33);
  const contested=[...marks.values()].some(m=>!m.cocoonFrom && m.lost<.8 && distance(m,site)<8);
  if(bomb.siteAt(carrier) || (!contested && (occupied || close))) {
    squad.plantSite=site;
    squad.since=null;
  }
}
export function pushing(squad,now) {
  return squad.plantSite || now-squad.run?.advanced<1.6;
}

// Re-evaluate the entry, even during a radio commitment. Score the lanes
// with the same walkable corners the bots use, and only shared information.
function entryCost(arena,p,route,site,reports) {
  let length=0,exposure=0;
  const seen=new Set();
  for(const end of [...route,site]) {
    for(let hops=0;distance(p,end)>.85;hops++) {
      if(hops>16) return Infinity;
      const next=arena.next(p,end);
      if(!next || distance(p,next)<.01) return Infinity;
      const dx=next.x-p.x,dz=next.z-p.z;
      length+=distance(p,next);
      for(const m of reports) {
        if(seen.has(m)) continue;
        const t=Math.max(0,Math.min(1,((m.x-p.x)*dx+(m.z-p.z)*dz)/(dx*dx+dz*dz)));
        const near={x:p.x+t*dx,z:p.z+t*dz};
        if(distance(near,m)<6 && arena.open(near,m)) {seen.add(m);exposure+=16;}
      }
      p=next;
    }
  }
  return length+exposure;
}

export function rethinkEntry(order,bots,marks,bomb,now,left) {
  const squad=order.squads[1],p=bomb.carrier,site=order.main;
  if(!p?.brain || !squad.run || pushing(squad,now) || left<22 ||
      now<5 || now<squad.retryAt || !order.approach) return;
  const task=order.assignments.get(p),arena=bomb.arena;
  const reports=[...marks.values()].filter(m=>!m.cocoonFrom && m.lost<1.4);
  const blocked=p.brain.detour;
  if(blocked?.retreat && blocked.until>now) reports.push(blocked.origin);
  const stalled=now-squad.run.advanced;
  if(!reports.length && stalled<3.5) return;
  squad.retryAt=now+1;
  const path=task.rotate?[]:task.route.slice(task.index);
  const cost=entryCost(arena,p,path,site,reports);
  if(!reports.length && Number.isFinite(cost)) return;
  let best;
  for(const [mid,short] of [[false,false],[false,true],[true,false]]) {
    const route=order.approach(site,mid,short);
    if(!route.length) continue;
    let index=0;
    for(let i=1;i<route.length;i++) if(distance(p,route[i])<distance(p,route[index])) index=i;
    const via=route.slice(index);
    const score=entryCost(arena,p,via,site,reports);
    if(score+4<cost && score<(left-6)*4 && (!best || score<best.score))
      best={mid,short,score,route,index};
  }
  if(!best) {
    // The old call no longer protects a stalled push from a necessary pivot.
    if(stalled>3 && reports.length) squad.commitUntil=Math.min(now,squad.commitUntil);
    return;
  }
  squad.retryAt=now+6;squad.since=null;squad.run.advanced=now;
  squad.commitUntil=now+5;
  for(const q of bots) {
    const t=order.assignments.get(q);
    if(q!==p && (t.flank || distance(q,p)>10 || distance(q,site)<8)) continue;
    Object.assign(t,{site,lane:best.mid?'mid':site.name,short:best.short,route:best.route,
      index:best.index,rotate:false,flank:false,waitFor:null,decoy:false,rear:false,bypassUntil:now+8});
    q.brain.signal=null;q.brain.routeGoal=null;q.plan=0;q.waypoint=null;
  }
  return best.mid?'go-mid':'go-'+site.name.toLowerCase();
}

// A revised route is already in effect. Let radio announce it once without
// reassigning the whole squad when somebody acknowledges the update.
export function reviseCall(c,key,now) {
  c.execute=null;c.combo=null;c.switched=true;
  c.suggestion={key,until:now+4,revised:true};
  c.quietUntil=now+5;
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
  if(loss && now-loss.time<5) evidence.push({...loss,weight:1.25,indirect:true});
  for(const p of bots) {
    const avoided=p.brain.detour;
    if(avoided?.retreat && avoided.until>now) evidence.push({...avoided.origin,weight:1,indirect:true});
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
  if(!led && (squad.rotated || pushing(squad,now) || !evidence.some(e=>!e.indirect && distance(e,order.main)<18))) {
    squad.since=null;
    return;
  }
  const pivot=led?Math.sign(carrier.x)===Math.sign(other.x):
    carrier.brain && distance(carrier,order.main)>7 && pressure(order.main)>=2.2-1.2*skill+pressure(other);
  if(!pivot) {squad.since=null;return;}
  squad.since??=now;
  if(now-squad.since<(led?.5:1.55)*(1.6-1.2*skill)) return;
  squad.since=null;squad.commitUntil=now+14;
  if(!led) squad.rotated=true;
  order.main=other;
  const calls=order.calls?.[team];
  if(calls) reviseCall(calls,'go-'+other.name.toLowerCase(),now);
  for(const p of bots) {
    const task=order.assignments.get(p);
    // Keep a deep lurker behind the rotation while the main group crosses.
    if(skill>.72 && task.flank && p!==carrier && task.index>task.route.length/2 &&
        remaining>36 && living.length>=4) continue;
    task.site=other;task.index=task.route.length;task.flank=false;
    task.rotate=true;task.rear=false;task.bypassUntil=0;
    p.brain.signal=null;p.brain.routeGoal=null;p.waypoint=null;p.plan=0;
  }
}
