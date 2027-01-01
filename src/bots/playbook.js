import {guardPlant} from './bot-concealment.js';
import {shapeFight,sequence,noteEnemyAbility} from './teamplay.js';
import {stationDefense,deployDefense,observeCase} from './defense.js';
import {agents} from '../agents/agents.js';
import {distance} from '../maps/arena.js';
import {personality,adjustConfidence} from './bot-profile.js';
import {attackStyle,planRound} from './tactics.js';
import {coordinate,updateApproach,rethinkEntry,reviseCall} from './squad.js';
import {movementSpeed} from '../core/movement.js';
import {checkpoint,defuseTime,reach} from '../modes/pvp/objective.js';

const point=o=>({x:o.x,z:o.z});
const nearSite=(p,sites)=>sites.find(s=>distance(p,s)<14);
const role=p=>agents[p.hero].role;
const choose=(list,random)=>list[Math.floor(random()*list.length)];
const leaderScore=p=>p.mastery+(p.style==='tactical'?.3:p.style==='support'?.12:0);
export function createStaff(roster,random=Math.random) {
  for(const p of roster) if(p.brain) {
    p.style=personality(role(p),random);
    p.confidence=0;
    p.mastery??=.5;
  }
  // Index history by original squad and by the side it was playing. Never
  // retain actors, world objects or positions obtained after loss of sight.
  return [[],[]].map(()=>[[],[]]);
}

function readHistory(log,sites) {
  const holds=[],runners=new Map(),habits=new Map();
  let rotates=0;
  for(const round of log) {
    if(round.rotated) rotates++;
    for(const [slot,where] of round.trails??[]) {
      const h=habits.get(slot)||{A:0,B:0,mid:0,late:0};
      h[where.lane]++;
      if(where.late) h.late++;
      habits.set(slot,h);
    }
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
  const lurker=[...habits.values()].find(h=>h.late>=2);
  const flank= lurker && ['A','B','mid'].sort((a,b)=>lurker[b]-lurker[a])[0];
  return {favorite,flank,habits,runner:best([...runners.values()]),angle:best(holds),rotates,
    last:log.at(-1),spent:log.at(-1)?.spent??[]};
}
function command(team,roster,staff,sites) {
  const bots=roster.filter(p=>p.brain && p.team===team).sort((a,b)=>leaderScore(b)-leaderScore(a));
  const leader=bots[0],log=staff[leader.startTeam][team];
  const history=readHistory(log,sites);
  const armed=bots.filter(p=>p.guns[1]).length;
  return {leader,bots,log,history,skill:leader.mastery,eco:armed<bots.length/2,
    trails:new Map(),reports:new Map(),spent:new Set(),pushes:new Map(),holds:[],firstContact:Infinity};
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
  // A single long entry exposes the column at Temple. Use a connector
  // rather than repeating a failed push through the same doorway.
  if(layout.name==='Temple' && style==='push' && atk.skill>.32 && intel.last && !intel.last.won) style='pincer';
  // Lab has a long travel time between sites and two approaches per site.
  // Scout both wings before committing, unless the previous fast hit worked
  // or the opponents have shown a tendency to abandon a site early.
  if(layout.name==='Lab' && (style==='push' || style==='contact')) {
    const repeat=intel.last?.won && intel.last.style===style;
    const stalled=intel.last?.style==='default' && !intel.last.won;
    if(!repeat && !stalled && !intel.rotates) style='default';
  }
  const order=planRound(layout,roster,arena,style,index,random);
  order.calls=[def,atk];
  order.sites=sites;
  order.map=layout.name;
  for(const c of order.calls) c.enemyCount=roster.filter(p=>p.team!==c.leader.team).length;
  const {assignments}=order;
  const runner=def.history.runner;
  const counter=runner?.count>=2 && random()<def.skill;
  def.style=counter?'ambush':def.history.favorite && random()<def.skill?'stack':
    choose(def.eco?['crossfire','balanced']:['balanced','crossfire','retake'],random);
  // On Quay a split can isolate shallow holds. With rifles, keep a deeper
  // pair ready to retake until the team has a successful hold to repeat.
  if(layout.name==='Quay' && def.style==='balanced' && !def.eco &&
      (!def.history.last?.won || def.history.rotates)) def.style='retake';
  stationDefense(layout,order,arena,random);
  for(const p of def.bots) {
    const t=assignments.get(p);
    t.watchFlank=def.skill>.52 && def.history.flank===t.lane;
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
export function reportCast(order,team,slot,key,hero,now) {
  const c=order?.calls?.[team];
  if(!c) return;
  c.spent.add(slot+':'+key);
  noteEnemyAbility(c,slot,hero,key,now);
}
export function finishCalls(order,winner,site) {
  if(!order?.calls) return;
  for(const [team,c] of order.calls.entries()) {
    for(const p of c.bots) adjustConfidence(p,(winner===team?.17:-.12)+(p.hp?.06:-.04));
    c.log.push({trails:[...c.trails],won:winner===team,style:team?order.style:c.style,main:team?order.main.name:null,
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
    const lane=Math.abs(mark.x)<8?'mid':sites.find(s=>s.x*mark.x>0)?.name;
    if(lane && !c.trails.has(slot)) {
      const isolated=now>c.firstContact+5 && [...c.reports.values()].some(m=>now-m.time<4 && distance(mark,m)>20);
      c.trails.set(slot,{lane,late:isolated});
    }
    if(site && prev?.site && prev.site!==site && now-prev.time<20) c.rotated=true;
    const report={...point(mark),time:now,site:site??prev?.site};
    if(mark.cocoonFrom) report.cocoonFrom=mark.cocoonFrom;
    c.reports.set(slot,report);
    if(now<10 && (team?mark.z<0:mark.z>2) && !c.pushes.has(slot)) c.pushes.set(slot,point(mark));
    if(site && now<30 && !c.holds.some(h=>distance(mark,h)<3)) c.holds.push(point(mark));
  }
}

// Under fire: share only the ally's location, even for a blind hit through smoke.
export function reportAttack(order,p,now) {
  const c=order?.calls?.[0];
  if(!c?.doors || p.team) return;
  c.hitPosts??=new Map();
  const previous=c.hitPosts.get(p.slot);
  if(!previous || now-previous.time>1) c.next=now;
  c.hitPosts.set(p.slot,{...point(p),time:now});
}

export function directTeam(order,team,allies,marks,objective,now,left,seesCase) {
  const c=order.calls[team],sites=order.sites;
  if(!team && c.doors && seesCase) observeCase(c,objective,allies,now,seesCase);
  if(!c.leader?.hp) c.leader=c.bots.find(p=>p.hp);
  if(!c.leader || now<(c.next??0)) return;
  c.skill=c.leader.mastery;
  c.next=now+.48-.32*c.skill;
  sightings(c,team,marks,sites,now);
  const bots=c.bots.filter(p=>p.hp);
  const carrier=team?objective.carrier:null;
  const task=p=>order.assignments.get(p);
  if(team) {
    updateApproach(order,allies,marks,objective,now);
    const key=rethinkEntry(order,bots,marks,objective,now,left);
    if(key) reviseCall(c,key,now);
  }
  if(!objective.site) {
    if(team && order.style==='fake' && !c.switched && (now>14 || now>c.firstContact+2)) {
      c.switched=true;
      for(const p of bots) if(task(p).decoy) {
        Object.assign(task(p),{rotate:true,decoy:false,site:order.main});p.plan=0;
      }
    }
    if(!team && c.doors) deployDefense(order,bots,allies,now,left);
    else if(!team || order.style!=='fake' || c.switched)
      coordinate(order,team,allies,marks.values(),sites,now,left,carrier);
  }
  const site=objective.site||(team?order.main:c.focus||sites[0]);
  // A confirmed captive is lane information, not an active crossfire or
  // a reason to send two teammates to peek the same corner.
  const live=[...c.reports.values()].filter(m=>!m.cocoonFrom && now-m.time<1.5);
  const sorted=bots.slice().sort((p,q)=>distance(p,site)-distance(q,site));
  const front=sorted.find(p=>p!==carrier && !task(p).flank && !task(p).decoy && task(p).entry)||
    sorted.find(p=>p!==carrier && !task(p).flank && !task(p).decoy);
  if(team && !objective.site && !c.execute && front && distance(front,site)<16 &&
      (order.style!=='late' || left<32 || live.length) && (order.style!=='fake'||c.switched)) {
    c.execute=now;
    if(left>19) sequence(c,order,site,carrier,now);
  }
  if(objective.site && !team && !c.planted) {
    // Keep one teammate covering the defuser instead of everyone chasing a noise.
    for(const p of bots) {
      const t=task(p);
      t.watch=objective.position;
      t.guardDrop=t.reinforce=t.helping=t.sentAt=null;
      p.plan=0;
    }
  }
  if(objective.site && !c.planted) {
    c.planted=now;
    c.combo=null;c.suggestion=null;
    c.regroup=now+Math.min(3,Math.max(0,(distance(sorted[1]||sorted[0],site)-7)/6));
  }
  if(!team && objective.site && !c.retake && left>16 && distance(sorted[0],site)<15) {
    c.retake=now;
    sequence(c,order,site,null,now);
  }
  const need=objective.half?checkpoint:defuseTime;
  if(team && objective.site) guardPlant(c,bots,objective.position,objective.arena,now);
  const enemyCount=objective.site?c.enemyCount:undefined;
  for(const p of bots) {
    const t=task(p),b=p.brain;
    b.alone=allies.length===1;
    const mark=live.reduce((best,x)=>!best||distance(p,x)<distance(p,best)?x:best,null);
    if(mark) b.callout=mark;
    const d=distance(p,site);
    t.waitFor=null;
    t.lead=null;
    if(team || objective.site) t.look=null;
    if(objective.site) b.holding=false;
    t.saving=false;
    t.anchor=!team && !objective.site;
    t.holdBomb=team && objective.site && p.mastery>.3;
    t.trade=null;
    if(b.loss && now-b.loss.time<1.8 && p.mastery>.24 && distance(p,b.loss)<10 &&
        p!==carrier && !t.flank && left>12) t.trade=b.loss;
    if(objective.site) {
      if(!team) {
        const impossible=left<need+Math.max(0,distance(p,objective.position)-reach)/Math.max(.1,movementSpeed(p));
        const outnumbered=b.alone && enemyCount>=3 && left<need+5;
        t.saving=p.mastery>.35 && !p.finalBuy && p.guns[1] && (impossible || outnumbered);
        if(!t.saving && allies.length>1 && p.mastery>.42 && left>need+7 && d<12 && d>5 &&
            now<c.regroup && !live.length) t.waitFor=point(p);
      } else {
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
        t.deny=!!c.tap && !p.castSkills?.separated(p,c.tap);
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
    if(!team && !objective.site && t.reinforce) {
      if(distance(p,t.reinforce)<6) t.look=t.cover;
      if(t.guardDrop) t.trade=null;
    }
    if(t.trade && !t.saving) t.look=mark||t.trade;
    if(b.alone && live.length>1) t.look=mark;
  }
  shapeFight(order,c,team,bots,allies,live,site,objective,now,left);
}

export function tacticalGoal(p,order,objective,normal,now,arena) {
  const t=order.assignments.get(p),b=p.brain;
  if(t.saving) return arena.spawn(0,p.slot);
  if(!objective.site && !objective.carrier && normal===objective.position) return normal;
  if(!p.team && objective.site && normal===objective.position && !t.waitFor) return normal;
  if(now<b.disengageUntil && b.exit) return b.exit;
  if(t.waitFor) return t.waitFor;
  if(t.trade && !objective.site && distance(p,t.trade)>1.5) return t.trade;
  if(!p.team && !objective.site) return t.forward||t.reinforce||normal;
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
  if(p.mastery==null) return true;
  if(p.team) {
    const b=p.brain;
    if(left<=8 || objective.carrier!==p) return true;
    if(b.plantPause>now) return false;
    if(objective.worker===p && !b.plantBait && objective.progress>=.35 && objective.progress<1.3 &&
        threat && p.mastery>.54 && !b.protect) {
      b.plantBait=true;b.plantPause=now+.92;
      objective.interrupt(p);
      if(p.motion?.slot===4) p.motion.equip(p.guns[1]?1:2,true);
      return false;
    }
    return true;
  }
  if(!objective.site) return true;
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
