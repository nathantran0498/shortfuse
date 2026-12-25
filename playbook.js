import {agents} from './agents.js?v=options1';
import {distance} from './arena.js';
import {personality} from './bot-profile.js';
import {attackStyle,planRound} from './tactics.js?v=igl1';
import {coordinate} from './squad.js?v=igl1';
import {checkpoint,defuseTime} from './objective.js?v=rank1';

const point=o=>({x:o.x,z:o.z});
const nearSite=(p,sites)=>sites.find(s=>distance(p,s)<14);
const role=p=>agents[p.hero].role;
const choose=(list,random)=>list[Math.floor(random()*list.length)];
const leaderScore=p=>p.mastery+(p.style==='tactical'?.3:p.style==='support'?.12:0);
export function createStaff(roster,random=Math.random) {
  for(const p of roster) if(p.brain) p.style=personality(role(p),random);
  // Index history by original squad and by the side it was playing. Never
  // retain actors, world objects or positions obtained after loss of sight.
  return [[],[]].map(()=>[[],[]]);
}

function readHistory(log,sites) {
  const holds=[],runners=new Map();
  let rotates=0;
  for(const round of log) {
    if(round.rotated) rotates++;
    for(const mark of round.holds) {
      const prior=holds.find(h=>distance(h,mark)<3);
      if(prior) prior.count++;
      else holds.push({...point(mark),count:1});
    }
    for(const [slot,mark] of round.pushes) {
      const prior=runners.get(slot);
      runners.set(slot,{...point(mark),slot,count:1+(prior?.count||0)});
    }
  }
  const best=list=>list.sort((a,b)=>b.count-a.count)[0];
  const favorite=sites.find(s=>log.filter(r=>r.plant===s.name).length>=2 &&
    log.filter(r=>r.plant===s.name).length>log.length/2);
  return {favorite,runner:best([...runners.values()]),angle:best(holds),rotates,
    last:log.at(-1),spent:log.at(-1)?.spent??[]};
}
function command(team,roster,staff,sites) {
  const bots=roster.filter(p=>p.brain && p.team===team).sort((a,b)=>leaderScore(b)-leaderScore(a));
  const leader=bots[0],log=staff[leader.startTeam][team];
  const history=readHistory(log,sites);
  const armed=bots.filter(p=>p.guns[1]).length;
  return {leader,bots,log,history,skill:leader.mastery,eco:armed<bots.length/2,
    reports:new Map(),spent:new Set(),pushes:new Map(),holds:[],firstContact:Infinity};
}
export function callRound(layout,roster,arena,staff,random=Math.random) {
  const sites=layout.sites;
  const [def,atk]=[0,1].map(team=>command(team,roster,staff,sites));
  const intel=atk.history;
  let index=Math.floor(random()*sites.length);
  if(intel.last && !intel.last.won && random()<atk.skill*.86)
    index=sites.findIndex(s=>s.name!==intel.last.main);
  let style=attackStyle(atk.skill,random);
  const hasEntry=atk.bots.some(p=>role(p)==='Vanguard');
  const hasRecon=atk.bots.some(p=>role(p)==='Initiator');
  if(random()<atk.skill) {
    if(intel.rotates>=2 && random()<.68) style='fake';
    else if(atk.eco) style=choose(['push','contact'],random);
    else if(intel.spent.length>=3 && random()<.55) style='late';
    else style=choose(['contact','late','fake','default','flank','pincer',
      hasEntry?'push':'slow',hasRecon?'pincer':'contact'],random);
    if(style===intel.last?.style && !intel.last.won) style=style==='default'?'contact':'default';
  }
  const order=planRound(layout,roster,arena,style,index,random);
  order.calls=[def,atk];
  order.sites=sites;
  for(const c of order.calls) c.enemyCount=roster.filter(p=>p.team!==c.leader.team).length;
  const {assignments}=order;
  const runner=def.history.runner;
  const counter=runner?.count>=2 && random()<def.skill;
  def.style=counter?'ambush':def.history.favorite && random()<def.skill?'stack':
    choose(def.eco?['push','crossfire']:['balanced','crossfire','push','retake'],random);
  const focus=counter?runner:def.style==='stack'?def.history.favorite:choose(sites,random);
  const near=def.bots.slice().sort((a,b)=>distance(assignments.get(a).hold,focus)-distance(assignments.get(b).hold,focus));
  // In a crossfire, use two distinct posts that actually see the same
  // doorway. Fall back to authored lanes if cover would block either line.
  const mid=def.bots.find(p=>assignments.get(p).lane==='mid')??near.at(-1);
  function offset(mark,x,z) {
    const q={x:mark.x+x,z:mark.z+z};
    return arena.clear(q.x,q.z)?q:mark;
  }
  if(def.style==='stack') {
    Object.assign(assignments.get(mid),{hold:offset(focus,0,4),watch:focus,lane:focus.name});
  } else if(counter) {
    for(const [i,p] of near.slice(0,2).entries()) {
      Object.assign(assignments.get(p),{forward:offset(focus,i?3:-3,4),watch:point(focus),until:14});
    }
  } else if(def.style==='push') {
    const task=assignments.get(near[0]);
    task.forward=offset(task.watch,0,-3);task.until=7;
  } else if(def.style==='crossfire') {
    const anchor=near.find(p=>assignments.get(p).lane===focus.name);
    if(anchor) {
      const {hold,watch}=assignments.get(anchor);
      const partner=near.find(p=>p!==anchor && assignments.get(p).lane===focus.name)??mid;
      const side=hold.x<watch.x?1:-1;
      for(const [x,z] of [[4,6],[3,8],[2,5],[5,9]]) {
        const next={x:watch.x+side*x,z:watch.z+z};
        if(!arena.clear(next.x,next.z)||next.z<11.3||!arena.open(watch,next)) continue;
        if(arena.open(watch,hold)) Object.assign(assignments.get(partner),{hold:next,watch,lane:focus.name});
        break;
      }
    }
  } else if(def.style==='retake') {
    const task=assignments.get(near[0]);
    task.hold=offset(focus,0,6);task.watch=focus;task.retake=true;
  }
  for(const p of def.bots) {
    const task=assignments.get(p);
    // An off-angle must be legal during the buy phase.
    if(p.mastery>.45 && random()<p.mastery) {
      const alt=offset(task.hold,random()<.5?-1.3:1.3,.3);
      if(arena.open(alt,task.hold,.33) && arena.open(alt,task.watch)) task.hold=alt;
    }
  }
  for(const p of atk.bots) {
    const task=assignments.get(p);
    task.entry=role(p)==='Vanguard' || p.style==='aggressive';
    if(intel.angle?.count>=2 && atk.skill>.4) task.check=point(intel.angle);
    task.decoy=style==='fake' && task.site!==order.main;
  }
  return order;
}

// Called only for a cast actually seen by a member of this team.
export function reportCast(order,team,slot,key) {
  order?.calls?.[team].spent.add(slot+':'+key);
}
export function finishCalls(order,winner,site) {
  if(!order?.calls) return;
  for(const [team,c] of order.calls.entries()) {
    c.log.push({won:winner===team,style:team?order.style:c.style,main:team?order.main.name:null,
      plant:site?.name,rotated:c.rotated,pushes:[...c.pushes],holds:c.holds,spent:[...c.spent]});
    if(c.log.length>6) c.log.shift();
  }
}

function sightings(c,team,marks,sites,now) {
  for(const [slot,mark] of marks) {
    if(mark.lost>0) continue;
    c.firstContact=Math.min(c.firstContact,now);
    const site=nearSite(mark,sites)?.name;
    const prev=c.reports.get(slot);
    if(site && prev?.site && prev.site!==site && now-prev.time<20) c.rotated=true;
    c.reports.set(slot,{...point(mark),time:now,site:site??prev?.site});
    if(now<10 && (team?mark.z<0:mark.z>2) && !c.pushes.has(slot)) c.pushes.set(slot,point(mark));
    if(site && now<30 && !c.holds.some(h=>distance(mark,h)<3)) c.holds.push(point(mark));
  }
}

export function directTeam(order,team,allies,marks,objective,now,left) {
  const c=order.calls[team],sites=order.sites;
  if(!c.leader?.hp) c.leader=c.bots.find(p=>p.hp);
  if(!c.leader || now<(c.next??0)) return;
  c.skill=c.leader.mastery;
  c.next=now+.48-.32*c.skill;
  sightings(c,team,marks,sites,now);
  const bots=c.bots.filter(p=>p.hp);
  const carrier=team?objective.carrier:null;
  const task=p=>order.assignments.get(p);
  if(!objective.site) {
    if(team && order.style==='fake' && !c.switched && (now>14 || now>c.firstContact+2)) {
      c.switched=true;
      for(const p of bots) if(task(p).decoy) {
        Object.assign(task(p),{rotate:true,decoy:false,site:order.main});p.plan=0;
      }
    }
    if(!team || order.style!=='fake' || c.switched)
      coordinate(order,team,allies,marks.values(),sites,now,left,carrier);
  }
  const site=objective.site||order.main;
  const live=[...c.reports.values()].filter(m=>now-m.time<1.5);
  const sorted=bots.slice().sort((p,q)=>distance(p,site)-distance(q,site));
  const front=sorted.find(p=>p!==carrier && !task(p).flank && !task(p).decoy && task(p).entry)||
    sorted.find(p=>p!==carrier && !task(p).flank && !task(p).decoy);
  if(team && !objective.site && !c.execute && front && distance(front,site)<16 &&
      (order.style!=='late' || left<32 || live.length) && (order.style!=='fake'||c.switched)) {
    c.execute=now;
  }
  if(objective.site && !team && !c.planted) {
    // Keep one teammate covering the defuser instead of everyone chasing a noise.
    for(const p of bots) task(p).watch=objective.position;
  }
  if(objective.site && !c.planted) {
    c.planted=now;
    c.regroup=now+Math.min(3,Math.max(0,(distance(sorted[1]||sorted[0],site)-7)/6));
  }
  const need=objective.half?checkpoint:defuseTime;
  const enemyCount=objective.site?c.enemyCount:undefined;
  for(const p of bots) {
    const t=task(p),b=p.brain;
    b.alone=allies.length===1;
    const mark=live.reduce((best,x)=>!best||distance(p,x)<distance(p,best)?x:best,null);
    if(mark) b.callout=mark;
    const d=distance(p,site);
    t.waitFor=null;
    t.lead=null;
    t.look=null;
    t.saving=false;
    t.anchor=!team && !objective.site && t.lane!=='mid' && !t.forward && !(t.supportUntil>now);
    t.holdBomb=team && objective.site && p.mastery>.3;
    t.trade=null;
    if(b.loss && now-b.loss.time<1.8 && p.mastery>.24 && distance(p,b.loss)<10 &&
        p!==carrier && !t.flank && left>12) t.trade=b.loss;
    if(objective.site) {
      if(!team) {
        const impossible=left<need+Math.max(0,distance(p,objective.position)-1.7)/6.6;
        const outnumbered=b.alone && enemyCount>=3 && left<need+5;
        t.saving=p.mastery>.35 && !p.finalBuy && p.guns[1] && (impossible || outnumbered);
        if(!t.saving && allies.length>1 && p.mastery>.42 && left>need+7 && d<12 && d>5 &&
            now<c.regroup && !live.length) t.waitFor=point(p);
      } else {
        const heard=b.bombCue && now-b.bombCue.time<2 && distance(b.bombCue,objective.position)<2;
        if(heard) c.tap=now;
        if(!t.post && t.holdBomb) {
          const base=objective.position;
          // Hold a long angle from cover. Re-peek the spike on a tap.
          for(const offset of [0,1,-1,2,-2,3]) {
            const angle=p.slot*1.257+offset*.53;
            const post={x:base.x+Math.cos(angle)*7,z:base.z+Math.sin(angle)*7};
            if(!objective.arena.clear(post.x,post.z) || !objective.arena.open(base,post) ||
               bots.some(q=>task(q).post && distance(task(q).post,post)<1.8)) continue;
            t.post=post;break;
          }
        }
        t.watch=objective.position;
        t.deny=!!(c.tap && now-c.tap<2.4);
        if(t.deny && d>6 && p.mastery>.3) t.trade=objective.position;
      }
    } else if(team && !t.rotate && !t.decoy && !t.flank && !t.rear) {
      const delay=order.style==='late' && left>32 && !live.length || order.style==='fake' && !c.switched;
      if(!live.length && ((delay && d<16) || (c.execute && d<12 && now<c.execute+(p===carrier?2.8:t.entry?1.5:2))))
        t.waitFor=point(p);
      if(front && front!==p && p.mastery>.32 && t.lane===task(front).lane &&
         (p.style==='support'||p===carrier) && distance(p,front)>5 && d>10 && left>24)
        t.lead=point(front);
      if(t.check && distance(p,t.check)<14) t.look=t.check;
    }
    if(!team && !objective.site && t.retake && live.length>1) t.supportUntil=0;
    if(t.trade && !t.saving) t.look=mark||t.trade;
    if(b.alone && live.length>1) t.look=mark;
  }
}

export function tacticalGoal(p,order,objective,normal,now,arena) {
  const t=order.assignments.get(p),b=p.brain;
  if(t.saving) return arena.spawn(0,p.slot);
  if(!objective.site && !objective.carrier && normal===objective.position) return normal;
  if(!p.team && objective.site && normal===objective.position && !t.waitFor) return normal;
  if(now<b.disengageUntil && b.exit) return b.exit;
  if(t.waitFor) return t.waitFor;
  if(t.trade && !objective.site && distance(p,t.trade)>1.5) return t.trade;
  if(!p.team && !objective.site && t.until>now && !(t.supportUntil>now)) return t.forward;
  if(t.lead && objective.carrier && objective.carrier!==p) return t.lead;
  if(objective.site && p.team) {
    if(t.deny && distance(p,objective.position)>5 && !arena.open(p,objective.position)) return objective.position;
    if(t.post) return t.post;
  }
  return normal;
}

// Stop a defuse only with enough time to finish the remaining segment.
// The first tap baits a peek. The checkpoint is permanent for this bomb.
export function workDecision(p,objective,left,now,threat,random=Math.random) {
  if(p.team || !objective.site || p.mastery==null) return true;
  const b=p.brain,remaining=objective.half?checkpoint:defuseTime;
  if(left<=remaining+2.2) return true;
  if(b.baitUntil>now) return false;
  if(objective.worker!==p) {
    if(threat && left>remaining+4) return false;
    if(!b.tapped) b.fake=left>12 && random()<p.mastery*(b.alone?.62:.22);
    return true;
  }
  if(!b.tapped && ((b.fake && objective.progress>=.3) || (threat && objective.half))) {
    b.tapped=true;b.baitUntil=now+(objective.half?1.2:.85);
    objective.interrupt(p);
    return false;
  }
  return true;
}
