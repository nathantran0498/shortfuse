import {pushing} from './squad.js?v=plant1';
import {distance} from './arena.js';
import {doorways} from './defense.js?v=team3';
import {roundSeconds} from './rounds.js?v=setup1';

export const go=lane=>({A:'go-a',B:'go-b',mid:'go-mid'})[lane];
const lanes={'go-a':'A','go-b':'B','go-mid':'mid'};
const point=p=>({x:p.x,z:p.z});
const fit=p=>p.hp>35 && !p.motion?.reloading;
export const proficiency=bots=>bots.reduce((s,p)=>s+(p.mastery??.5),0)/Math.max(1,bots.length);

// Only the receiving squad's copied sightings. A single enemy seen by several
// teammates still counts once. Never consult the other squad's plan or carrier.
export function briefing(team,bots,order,bomb,now,marks) {
  const skill=proficiency(bots),pressure={A:0,B:0,mid:0};
  const sites=bomb?.layout?.sites;
  const reports=new Map();
  if(sites) {
    for(const [slot,m] of order.calls?.[team].reports??[])
      if(now-m.time<1+skill*3) reports.set(slot,m);
    for(const [slot,m] of marks??[]) if(m.lost<.7+skill) reports.set(slot,m);
    for(const m of reports.values()) {
      const lane=Math.abs(m.x)<8?'mid':sites.find(s=>s.x*m.x>0)?.name;
      if(lane && m.z>-14) pressure[lane]++;
    }
  }
  const hot=pressure.A>pressure.B?'A':'B';
  const cold=hot==='A'?'B':'A';
  const limit=skill<.4?3:2;
  const squad=order?.squads?.[1];
  const committed=team && squad && (pushing(squad,now) || squad.rotated || now<squad.commitUntil);
  const pivot=!committed && pressure[hot]-pressure[cold]>=limit?go(team?cold:hot):null;
  return {team,bots,order,bomb,now,sites,skill,pressure,pivot,left:roundSeconds-now};
}

// Return an alternative only when the requested plan is unsafe or impossible.
export function counterPlan({key,actor},ctx) {
  const {team,bots,bomb,sites,order,left,skill,pressure,pivot}=ctx;
  const lane=lanes[key];
  if(bomb?.site) {
    const target=go(bomb.site.name);
    if(key===target || key===(team?'holding':'rushing')) return null;
    return target;
  }
  if(!sites) return key==='rushing' && !bots.some(fit)?'holding':null;
  const site=sites.find(s=>s.name===lane);
  const caseHolder=team && (bomb.carrier||bomb.position);
  const home=team && order.main;
  const nearest=caseHolder && sites.reduce((a,b)=>distance(a,caseHolder)<distance(b,caseHolder)?a:b);
  if(team && order.squads[1].plantSite && site && site!==order.squads[1].plantSite) return go(order.squads[1].plantSite.name);
  if(team && (bomb.worker || distance(nearest,caseHolder)<5 || left<12)) {
    if(site===nearest || key==='rushing' || (key==='holding' && bomb.worker)) return null;
    return go(nearest.name);
  }
  if(key==='lurk' && ((team && actor===bomb.carrier) || bots.length<2 || left<20))
    return team?go(home.name):'holding';
  if(key==='holding' && team && left<20) return 'rushing';
  if(key==='rushing' && (!bots.some(fit) || (!team && !bots.some(p=>p.hp>65))))
    return 'holding';
  if(team && site && site!==nearest && left<7+distance(caseHolder,site)/4.5) return go(nearest.name);
  if(lane==='mid' && (pressure.mid>=2 || left<18)) return pivot||(team?go(home.name):'holding');
  if(pivot && pivot!==key && (site || key==='rushing' || (!team && lane))) return pivot;
  if(team && key==='rushing' && pressure[home.name]>=2 && skill>.55) return 'holding';
  return null;
}

function assign(p,signal) {
  p.brain.signal=signal;
  p.plan=0;p.waypoint=null;p.brain.routeGoal=null;
}

function redirect(ctx,site,viaMid,lurker) {
  const {order,bots,bomb,now,skill,left}=ctx;
  const squad=order.squads[1];
  squad.commitUntil=now+8+4*skill;
  squad.since=null;
  if(site!==order.main && bomb.carrier) squad.rotated=true;
  order.main=site;
  order.stagingChanged=true;
  // Leave the bomb and an escort together. Experienced squads can enter
  // through the connector as well as Main instead of queuing at one door.
  const split=!viaMid && !lurker && skill>=.55 && bots.length>=3 && left>32 && now<12;
  const link=split && bots.findLast(p=>p!==bomb.carrier && !order.assignments.get(p).entry);
  order.style=link?'pincer':'default';
  if(order.calls) {
    const c=order.calls[1];
    c.execute=null;c.switched=true;c.combo=null;c.suggestion=null;
  }
  for(const [i,p] of bots.entries()) {
    const t=order.assignments.get(p),flank=p===lurker;
    const mid=viaMid || flank || p===link;
    const route=order.approach(site,mid,!mid && t.short,flank);
    // Join a route in progress without walking back to spawn.
    let index=0;
    for(let j=1;j<route.length;j++) if(distance(p,route[j])<distance(p,route[index])) index=j;
    const hold={x:site.x+[-2,2,0,3,-3][i],z:site.z+[3,-2,4,1,-2][i]};
    Object.assign(t,{site,route,index,flank,lane:mid?'mid':site.name,
      hold:bomb.arena.clear(hold.x,hold.z)?hold:site,watch:{x:site.x,z:23},
      bypassUntil:0,rear:false,rotate:false,decoy:false,waitFor:null,lead:null,syncUntil:null,guardUntil:null});
    assign(p,{until:squad.commitUntil,mode:flank?'quiet':null});
  }
}

function reinforce(ctx,lane) {
  const {order,bots,bomb,now,skill,pressure}=ctx;
  const doors=doorways(bomb.layout)?.filter(d=>(d.site?.name??'mid')===lane);
  if(!doors?.length) return;
  const task=p=>order.assignments.get(p);
  const same=p=>task(p).lane===lane;
  const used=bots.filter(same).map(p=>task(p).hold);
  const helpers=bots.filter(p=>!same(p)).sort((a,b)=>
    Number(task(b).lane==='mid')-Number(task(a).lane==='mid') ||
    distance(a,doors[0].edge)-distance(b,doors[0].edge));
  let quota=pressure[lane]>=2 || !used.length?2:1;
  const anchors=new Set();
  const free=q=>bomb.arena.clear(q.x,q.z) && used.every(u=>distance(u,q)>1.1);
  for(const p of helpers) {
    if(!quota) break;
    const from=task(p).lane;
    // Keep an anchor on the far site. Only a late confirmed push pulls it.
    if(from!=='mid' && !anchors.has(from) && (ctx.left>18 || pressure[lane]<2) &&
        (used.length || helpers.some(q=>q!==p && task(q).lane===from))) {
      anchors.add(from);continue;
    }
    const door=doors.find(d=>d.posts.some(free));
    if(!door) continue;
    const goal=door.posts.find(free);
    used.push(goal);
    assign(p,{goal,watch:door.edge,lane,until:now+6+skill*4,mode:'rush'});
    quota--;
  }
}

export function commitPlan({actor,key},ctx) {
  const {team,bots,bomb,order,sites,now,skill}=ctx;
  if(bomb?.site || !bots.length) return;
  const lane=lanes[key];
  if(!sites) {
    // Port has lanes but no bomb sites. Stay on its public patrol markers.
    for(const [i,p] of bots.entries()) {
      const side=team?1:-1;
      const goal=lane==='mid'?{x:0,z:side*15}:lane?{x:lane==='A'?12:-12,z:0}:
        key==='holding'?point(p):key==='lurk'?{x:0,z:side*15}:{x:side*(i%2?19:0),z:side*(i%2?11:15)};
      assign(p,{goal,until:now+5,mode:key==='holding'?'quiet':'rush'});
    }
    return;
  }
  if(lane && team) {
    redirect(ctx,sites.find(s=>s.name===lane)||order.main,lane==='mid');
  } else if(lane) {
    for(const p of bots) assign(p,null);
    reinforce(ctx,lane);
  } else if(key==='lurk' && team) {
    // Lurk describes the speaker's move. The others apply pressure at Main.
    redirect(ctx,order.main,false,actor);
  } else {
    const hold=key==='holding' || key==='lurk',rush=key==='rushing';
    for(const p of bots) {
      const t=order.assignments.get(p);
      const goal=hold?(now===0?(team?null:t.hold):point(p)):
        !team && rush && fit(p)?t.watch:null;
      assign(p,{goal,hold,until:now+(hold?3+2*skill:5),mode:hold?'quiet':rush && fit(p)?'rush':'normal'});
    }
  }
}

// The case, a fresh combat retreat and the post-plant plan always take priority.
export function signalFor(p,objective,now) {
  const s=p.brain.signal;
  if(!s) return;
  if(now>=s.until || objective?.site || (p.team && objective && roundSeconds-now<12)) {
    p.brain.signal=null;p.plan=0;return;
  }
  return s;
}
