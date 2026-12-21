import {distance} from './arena.js?v=temple1';
import {angleTo} from './bot-ai.js?v=temple1';
import {inCastRange} from './skills.js?v=dune1';

const at=(x,z)=>({x,z});
const sign=site=>Math.sign(site.x);
export const plans=['push','flank','default'];

// Only use reachable floor, including when a wall has been built on a marker.
function openPoint(arena,x,z) {
  if(arena.clear(x,z)) return at(x,z);
  for(let r=.5;r<=8;r+=.5) for(let i=0;i<12;i++) {
    const a=Math.PI*i/6,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
    if(arena.clear(u,v)) return at(u,v);
  }
}

// Each pair is a separate lane. The decision to rotate is made once per
// round, not rerolled whenever an individual bot reaches a corner.
export function planRound(layout,roster,arena,style=plans[Math.floor(Math.random()*3)],siteIndex=Math.floor(Math.random()*2)) {
  const temple=layout.name==='Temple',bank=layout.name==='Bank';
  const main=layout.sites[siteIndex],other=layout.sites[1-siteIndex];
  const point=(x,z)=>openPoint(arena,x,z);
  const outer=site=>{
    const s=sign(site);
    if(bank) return [point(s*22,-28),point(s*29,-19),point(s*21,-15),point(s*27,-6),point(s*25,8)];
    return temple?[point(s*22,-26),point(s*16,-13),point(s*28,-3),point(s*24,8)]:
      [point(s*19,-27),point(s*(s>0?24:18),-18),point(s*21,2),point(s*21,9)];
  };
  const middle=side=>bank?[point(3,-25),point(-4,-14),point(6,-6),point(1,2),point(side*6,7)]:temple?[point(4.6*side,-21),point(4.6*side,-7),point(4.6*side,6.6)]:
    [point(0,-22),point(-3,-11),point(4,-1),point(-4,6)];
  // Keep the controller with the main group. A fast agent takes the long flank.
  const order=['Bastion','Dune','Miro','Suture','Scout','Myth'];
  // Reserve one of the two main slots for the human. The bots can then
  // execute a flank or cover all three lanes even if the human stays back.
  const priority=p=>p.brain?order.indexOf(p.hero):-1;
  const attackers=roster.filter(p=>p.team).sort((a,b)=>priority(a)-priority(b));
  const assignments=new Map();
  for(const [i,p] of attackers.entries()) {
    const flank=style==='flank' && i===4;
    const split=style==='default' && i>=3;
    const mid=flank || (style==='default' && i===2);
    const site=split?other:main,s=sign(site);
    const route=mid?middle(flank?-s:s):outer(site);
    if(bank && flank) route.push(point(-s*6,24),point(0,36),point(s*7,30),point(s*20,29));
    else if(bank && mid) route.push(point(s*14,10),point(s*20,10),point(s*21,15));
    else if(flank) route.push(point(-s*4,12),point(0,25),point(s*9,32),point(site.x,29));
    else if(mid) route.push(point(s*14,9));
    const hold=point(site.x+[-2,2,0,3,-3][i],site.z+[3,-2,4,1,-2][i]);
    assignments.set(p,{lane:mid?'mid':site.name,flank,site,route,hold,watch:point(site.x,23),index:0});
  }
  // The primary sentries watch opposite mains. The other three guard both
  // interior entrances and the route back to spawn.
  const defenders=roster.filter(p=>!p.team);
  const posts=['Miro','Scout','Myth','Suture','Bastion'];
  const vacant=posts.findIndex(hero=>!defenders.some(p=>p.hero===hero));
  for(const p of defenders) {
    const post=p.hero==='Dune'?vacant:posts.indexOf(p.hero);
    const site=layout.sites[post%2],s=sign(site),inner=post>=2;
    if(bank) {
      const hold=post===4?point(6,14):point(s*(inner?23.5:25),inner?16:14);
      const watch=post===4?point(6,8):point(s*(inner?20:25),inner?14.8:6);
      assignments.set(p,{site,hold,watch,lane:post===4?'mid':site.name,setup:0});
      continue;
    }
    const hold=post===4?point(temple?3:-3,12):inner?point(s*(temple?11:16),16):point(s*(temple?23:21),15.6);
    const watch=post===4?point(temple?4:-4,5):point(inner?s*15:hold.x,7);
    assignments.set(p,{site,hold,watch,lane:post===4?'mid':site.name,setup:0});
  }
  return {style,main,assignments};
}

export function botMission(p,order,objective,player,roster,arena,elapsed,remaining) {
  const {site,carrier,position,layout}=objective;
  const nearest=team=>roster.filter(q=>q.team===team && q!==player && q.hp)
    .sort((a,b)=>distance(a,position)-distance(b,position))[0];
  const task=order.assignments.get(p);
  if(site) {
    if(!p.team && (objective.worker||nearest(0))===p) return position;
    const s=sign(site);
    const x=site.x+[3,-3,1,-2,4][p.slot]*s;
    const z=site.z+(p.team?[2,-2,4,2,-3]:[4,3,-2,-4,0])[p.slot];
    return openPoint(arena,x,z)||site;
  }
  if(!p.team) return task.hold;
  if(!carrier && (!player.team || !player.hp || elapsed>3)) {
    const mainBots=roster.filter(q=>q.team && q!==player && q.hp && order.assignments.get(q).lane===order.main.name);
    const runner=mainBots.sort((a,b)=>distance(a,position)-distance(b,position))[0];
    if((elapsed<10 && runner || nearest(1))===p) return position;
  }
  const chosen=carrier===player && Math.abs(player.x)>12 && player.z>-20?
    layout.sites.find(s=>sign(s)===Math.sign(player.x)):order.main;
  if(carrier===p && (remaining<22 || p.z>9 || task.site!==chosen || task.flank)) return chosen;
  const rotate=remaining<25 || (elapsed>16 && carrier && carrier.z>4 && !task.flank);
  if(!rotate) {
    while(task.index<task.route.length) {
      const next=task.route[task.index];
      if(distance(p,next)>.85 && arena.clear(next.x,next.z)) return next;
      task.index++;
    }
  }
  if(p===carrier) return chosen;
  if(rotate && task.site!==chosen) return openPoint(arena,chosen.x+sign(chosen)*2,chosen.z-2);
  return task.hold;
}

// Spend actual charges at the choke, through the same placement and line of
// sight checks as a player. Invalid walls are skipped until a valid face is found.
export function prepareDefense(p,task,skills,dt) {
  if(p.team || distance(p,task.hold)>.6 || task.setup>=2) return;
  task.wait=(task.wait||0)-dt;
  if(task.wait>0) return;
  const yaw=angleTo(p,task.watch);
  const step=task.setup++;
  task.wait=1;
  if(p.hero==='Miro' && !step && p.kit.Q) skills.cast(p,'Q',yaw,-.42,true);
  if(p.hero==='Scout' && !step && p.kit.E) skills.cast(p,'E',yaw,-.61,true);
  if((p.hero==='Miro' && step && p.kit.E) || (p.hero==='Suture' && !step && p.kit.C)) {
    const camera=p.hero==='Miro';
    for(const delta of [.48,-.48,.86,-.86,1.25,-1.25,1.56,-1.56,2.1,-2.1]) {
      const angle=yaw+delta,pitch=camera?.11:0;
      const {valid,at}=skills.preview(p,camera?'camera':'rift',angle,pitch,true);
      if(!valid || distance(p,at.seam||at)>8) continue;
      if(skills.cast(p,camera?'E':'C',angle,pitch,true)) break;
    }
  }
}

export function coverWithSmoke(p,order,objective,skills,arena,clue,elapsed) {
  if(!['Bastion','Dune'].includes(p.hero)||!p.kit.E||p.kit.suppressed||p.kit.stun||p.remote) return false;
  const task=order.assignments.get(p);
  if(elapsed<(task.nextSmoke||0)) return false;
  const threat=clue && objective.layout.sites.find(t=>Math.sign(clue.x)===sign(t));
  const site=objective.site || (p.team?order.main:threat||task.site);
  const s=sign(site),attacking=!!p.team;
  let target;
  if(objective.site && !attacking) target=objective.position;
  else if(attacking && !objective.site) {
    // Screen the rotation from spawn, keeping the main approach and plant clear.
    if(p.z<5 || Math.abs(p.x-site.x)>12) return false;
    target=openPoint(arena,site.x-s*5,site.z+5);
  } else {
    if(!clue || distance(clue,site)>19) return false;
    target=openPoint(arena,Math.abs(clue.x)<14?s*14:site.x+s*2,site.z-7);
  }
  if(!target || !inCastRange(p,target) || !arena.clear(target.x,target.z) ||
      [...skills.objects].some(o=>o.kind==='smoke' && distance(o,target)<o.radius)) return false;
  if(p.hero==='Dune') {
    const d=distance(p,target);
    if(d<5 || d>14 || !arena.open(p,target,.15)) return false;
    const drop=(arena.ground?.(target.x,target.z)||0)-(p.ground||0)-1.47;
    // Solve for the low arc of the thrown orb, including its initial lift.
    let pitch=0;
    for(let i=0;i<5;i++) {
      const t=d/(13*Math.cos(pitch));
      pitch=Math.atan2(drop+8.5*t*t-1.3*t,d);
    }
    if(!skills.cast(p,'E',angleTo(p,target),pitch)) return false;
  } else if(!skills.cast(p,'E',0,0,false,target)) return false;
  task.nextSmoke=elapsed+10;
  return true;
}
