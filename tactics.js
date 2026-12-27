import {throwHeight} from './throw-motion.js';
import {wardenSetup} from './warden-bot.js';
import {placeAtDoor} from './defense.js?v=team3';
import {gates} from './rounds.js?v=setup1';
import {distance} from './arena.js?v=temple1';
import {angleTo} from './bot-ai.js?v=team3';
import {inCastRange,metre,throwRanges} from './skills.js?v=rank1';

const at=(x,z)=>({x,z});
const sign=site=>Math.sign(site.x);
export const plans=['push','flank','default','slow'];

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
export function attackStyle(mastery,random=Math.random) {
  if(mastery===undefined) return plans[Math.floor(random()*plans.length)];
  // Early teams lean on a group rush. Higher tiers add split entries and lurks.
  if(random()<.72-.57*mastery) return 'push';
  const pool=mastery>.62?['slow','default','flank','pincer']:['slow','default','flank'];
  return pool[Math.floor(random()*pool.length)];
}
export function planRound(layout,roster,arena,style,siteIndex=Math.floor(Math.random()*2),random=Math.random) {
  const squads=[0,1].map(team=>{
    const bots=roster.filter(p=>p.team===team && p.mastery!=null);
    const mastery=bots.length?bots.reduce((sum,p)=>sum+p.mastery,0)/bots.length:undefined;
    return {review:0,commitUntil:0,mastery};
  });
  style??=attackStyle(squads[1].mastery,random);
  const temple=layout.name==='Temple',bank=layout.name==='Bank',quay=layout.name==='Quay';
  const main=layout.sites[siteIndex],other=layout.sites[1-siteIndex];
  const point=(x,z)=>openPoint(arena,x,z);
  const markers=list=>list.map(([x,z])=>point(x,z));
  const outer=(site,short)=>{
    if(layout.routes) return markers((short?layout.routes.short:layout.routes)[site.name]);
    const s=sign(site);
    if(quay) return (s>0?
      [[10,-30],[18,-28],[23,-23],[22,-12.5],[17.6,-12.5],[17.6,-4],[22.2,-4],[22,4],[23.8,5],[23.8,11.8]]:
      [[-14.8,-31],[-14.8,-25],[-14.8,-16],[-18,-12],[-22.25,-10],[-22.25,-3],[-20,4.9],[-17.6,5.6],[-17.6,11.6],[-20,14.5]]
    ).map(([x,z])=>point(x,z));
    if(temple) return (s>0?
      [[8,-33.5],[16.4,-30.6],[17,-26],[16.3,-21],[19,-17],[15.7,-14],[15.7,-9.6],
        [19,-6],[25.9,-3.1],[25.4,1.8],[21.5,3.8],[21.5,10.8],[21,14]]:
      [[-7.5,-30],[-14.1,-28.6],[-19.7,-25.9],[-23.5,-20.6],[-23.5,-15.1],[-19,-12],
        [-19,-6],[-16.3,-1.7],[-16.1,6.6],[-17.5,11.5],[-19.1,15.6]]
    ).map(([x,z])=>point(x,z));
    if(bank) return [point(s*22,-28),point(s*29,-19),point(s*21,-15),point(s*27,-6),point(s*25,8)];
    return [point(s*19,-27),point(s*(s>0?24:18),-18),point(s*21,2),point(s*21,9)];
  };
  const middle=side=>layout.routes?markers(layout.routes.mid):quay?[point(5,-31),point(5,-22),point(2.5,-14),point(-3,-13),point(-3,2)]:
    bank?[point(3,-25),point(-4,-14),point(6,-6),point(1,2),point(side*6,7)]:temple?(side>0?
      [[4.7,-22],[4.6,-10],[4.4,6.7]]:
      [[-6,-21],[-5.8,-15.5],[-3.1,-11.5],[-3,-7],[-5.7,-1.1],[-5.7,6.7]]
    ).map(([x,z])=>point(x,z)):
    [point(0,-22),point(-3,-11),point(4,-1),point(-4,6)];
  // Reuse map-specific entries on a radio pivot without rerolling either team.
  function approach(site,mid,short,flank=false) {
    const s=sign(site);
    const route=mid?middle(flank?-s:s):outer(site,short);
    if(layout.routes && mid) {
      const branch=flank?layout.routes.rear:layout.routes.links;
      route.push(...markers(branch[site.name]));
    }
    else if(quay && mid) {
      const branch=(flank?-s:s)>0?
        [[5,3],[15.5,3],[15.5,11.4],[16,16]]:
        [[-11,1.5],[-11,17.9],[-18,18]];
      for(const [x,z] of branch) route.push(point(x,z));
      if(flank) route.push(point(-s*14,26.5),point(0,27),point(s*12,27));
    }
    else if(temple && mid) {
      if(flank) route.push(point(-s*5.8,11.8),point(-s*6.4,17),point(0,25.7),
        point(-3,30.5),point(s*7,33),point(s*16,30));
      if(s>0 && !flank) route.push(point(8,9.9),point(11.5,10.2),point(11.5,19),point(16.3,19));
      if(s<0 && !flank) route.push(point(-7.8,8),point(-11.5,10.1),point(-11.6,19.7),point(-15,20.4));
    }
    else if(bank && flank) route.push(point(-s*6,24),point(0,36),point(s*7,30),point(s*20,29));
    else if(bank && mid) route.push(point(s*14,10),point(s*20,10),point(s*21,15));
    else if(flank) route.push(point(-s*4,12),point(0,25),point(s*9,32),point(site.x,29));
    else if(mid) route.push(point(s*14,9));
    return route;
  }
  // Keep the controller with the main group. A fast agent takes the long flank.
  const order=['Bastion','Dune','Bruma','Warden','Miro','Suture','Amore','Scout','Myth','Speare','Vitra','Coda'];
  // Reserve one of the two main slots for the human. The bots can then
  // execute a flank or cover all three lanes even if the human stays back.
  const priority=p=>p.brain?order.indexOf(p.hero)+(p.style==='lurker'?12:p.style==='unpredictable'?5:p.style==='support'?-2:0):-5;
  const attackers=roster.filter(p=>p.team).sort((a,b)=>priority(a)-priority(b));
  const assignments=new Map();
  // Vary the lurker without pulling the controller or the human out of the entry group.
  if(attackers.length===5 && attackers[4].style!=='lurker' && random()<.5) [attackers[3],attackers[4]]=[attackers[4],attackers[3]];
  const guard=style==='slow'||style==='default' && random()<.55;
  const splitMid=style==='slow' && random()<.7;
  // On Lab a pair can enter the same site through separate doors.
  const leadShort=layout.routes?.short && random()<.5;
  for(const [i,p] of attackers.entries()) {
    const flank=i===4 && (style==='flank' || (p.style==='lurker' && style==='default' && p.mastery>.4));
    const split=!flank && (style==='default' || style==='fake') && i>=3;
    const mid=flank || (style==='pincer' && i>=3) || (style==='default' && i===2) || (splitMid && i===3);
    const site=split?other:main;
    const short=!!layout.routes?.short && !mid && (i%2===0?leadShort:!leadShort);
    const route=approach(site,mid,short,flank);
    const hold=point(site.x+[-2,2,0,3,-3][i],site.z+[3,-2,4,1,-2][i]);
    assignments.set(p,{short,rear:guard && i===4,lane:mid?'mid':site.name,flank,site,route,hold,watch:point(site.x,23),index:0});
  }
  // The primary sentries watch opposite mains. The other three guard both
  // interior entrances and the route back to spawn.
  const defenders=roster.filter(p=>!p.team);
  const posts=['Miro','Scout','Myth','Suture','Bastion'];
  for(let i=posts.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [posts[i],posts[j]]=[posts[j],posts[i]];
  }
  const vacant=posts.map((_,i)=>i).filter(i=>!defenders.some(p=>p.hero===posts[i]));
  const relayPost=layout.routes?.innerPosts?2+Math.floor(random()*2):null;
  for(const p of defenders) {
    const post=posts.includes(p.hero)?posts.indexOf(p.hero):vacant.shift();
    const site=layout.sites[post%2],s=sign(site),inner=post>=2;
    if(quay || temple || layout.routes) {
      const station=post===relayPost?layout.routes.innerPosts[post-2]:layout.routes?.posts[post];
      const [x,z,u,v]=station??(temple?
        [[22.1,15.4,21.5,8],[-19.2,16.5,-17.7,9.6],[11.2,17,11.5,10.2],
          [-11.6,19.6,-11.6,10.5],[4.3,13,4.4,5]]:
        [[23.8,12,23,6],[-18.3,14,-17.7,7],[15.8,15.5,15.5,6],
        [-13,18,-11,13],[6.9,15.2,7,8]])[post];
      assignments.set(p,{post,site,hold:point(x,z),watch:point(u,v),lane:post===4?'mid':site.name,setup:0});
      continue;
    }
    if(bank) {
      const hold=post===4?point(6,14):point(s*(inner?23.5:25),inner?16:14);
      const watch=post===4?point(6,8):point(s*(inner?20:25),inner?14.8:6);
      assignments.set(p,{post,site,hold,watch,lane:post===4?'mid':site.name,setup:0});
      continue;
    }
    const hold=post===4?point(-3,12):inner?point(s*16,16):point(s*21,15.6);
    const watch=post===4?point(-4,5):point(inner?s*15:hold.x,7);
    assignments.set(p,{post,site,hold,watch,lane:post===4?'mid':site.name,setup:0});
  }
  for(const p of defenders) {
    const task=assignments.get(p),base=task.hold;
    // Stay on the same side of cover and behind the actual buy barrier.
    const angle=random()*2*Math.PI,r=.22+random()*1.15;
    const alt=at(base.x+Math.sin(angle)*r,base.z+Math.cos(angle)*r);
    if(alt.z>gates[0]+.4 && arena.clear(alt.x,alt.z) && arena.open(base,alt,.34) &&
       defenders.every(q=>p===q || distance(alt,assignments.get(q).hold)>.9)) task.hold=alt;
    task.offset=(random()-.5)*.52;
    task.pitch=.42+random()*.26;
  }
  return {style,main,assignments,squads,approach};
}

export function botMission(p,order,objective,player,roster,arena,elapsed,remaining) {
  const {site,carrier,position,layout}=objective;
  const nearest=team=>roster.filter(q=>q.team===team && q!==player && q.hp && !order.assignments.get(q)?.saving)
    .sort((a,b)=>distance(a,position)-distance(b,position))[0];
  const task=order.assignments.get(p);
  if(site) {
    if(!p.team && (objective.worker||nearest(0))===p) return position;
    const s=sign(site);
    const x=site.x+[3,-3,1,-2,4][p.slot]*s;
    const z=site.z+(p.team?[2,-2,4,2,-3]:[4,3,-2,-4,0])[p.slot];
    return openPoint(arena,x,z)||site;
  }
  if(!p.team) {
    if(task.supportUntil>elapsed) {
      const site=task.support;
      return openPoint(arena,site.x+Math.sign(site.x)*(p.slot%2?2:-2),site.z+2)||site;
    }
    return task.hold;
  }
  if(!carrier && (!player?.team || !player.hp || elapsed>3)) {
    const mainBots=roster.filter(q=>q.team && q!==player && q.hp && order.assignments.get(q).lane===order.main.name);
    const runner=mainBots.sort((a,b)=>distance(a,position)-distance(b,position))[0];
    if((elapsed<10 && runner || nearest(1))===p) return position;
  }
  if(task.rotate) {
    if(p===carrier) return order.main;
    return openPoint(arena,order.main.x+(p.slot-2)*1.25,order.main.z-2)||order.main;
  }
  // Hold the fast pair for a short trade window at the last approach.
  if(order.style==='pincer' && task.index>0 && task.index===task.route.length-1 && remaining>28 && carrier!==p) {
    const waiting=roster.some(q=>{
      if(!q.hp || !q.team || !q.brain) return false;
      const ally=order.assignments.get(q);
      return ally.lane!==task.lane && ally.index<ally.route.length-2;
    });
    if(waiting) {
      task.syncUntil??=elapsed+2.5;
      if(elapsed<task.syncUntil) return task.route[task.index-1];
    }
  }
  if(task.rear && task.index>0 && carrier!==p && task.index>=Math.floor(task.route.length*.55)) {
    task.guardUntil??=elapsed+5.5;
    if(elapsed<task.guardUntil && remaining>25) return task.route[task.index-1];
    task.rear=false;
  }
  const chosen=player && carrier===player && Math.abs(player.x)>12 && player.z>-20?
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
  const yaw=angleTo(p,task.watch)+(task.offset||0);
  const step=task.setup++,pitch=-(task.pitch??.55);
  task.wait=1.5-(p.mastery??.5);
  if(p.hero==='Warden') return wardenSetup(p,skills,task.setupPoint||task.watch,step?'E':'Q',true,task.door?.smoke);
  if(task.setupPoint && placeAtDoor(p,task,skills,step)) return;
  // A close buy barrier or console can invalidate the original floor mark.
  // Try a shorter reach or an adjacent angle before abandoning the setup.
  const floorKey=p.hero==='Miro' && !step?'Q':p.hero==='Amore' && step?'E':null;
  if(floorKey && p.kit[floorKey]) {
    const kind=floorKey==='Q'?'alarm':'perfume';
    for(const [turn,tilt] of [[0,pitch],[.55,pitch],[-.55,pitch],[0,-.99],[1.25,-1],[-1.25,-1],[0,-1.28]]) {
      if(skills.preview(p,kind,yaw+turn,tilt,true).valid && skills.cast(p,floorKey,yaw+turn,tilt,true)) break;
    }
  }
  if(p.hero==='Coda' && !step && p.kit.E) skills.cast(p,'E',yaw,-Math.atan2(1.63,Math.max(.4,Math.min(2,p.z-gates[0]-.3))),true);
  if(p.hero==='Scout' && !step && p.kit.E) skills.cast(p,'E',yaw,pitch,true);
  if((p.hero==='Amore' && !step && p.kit.C) || (p.hero==='Miro' && step && p.kit.E) || (p.hero==='Suture' && !step && p.kit.C)) {
    const camera=p.hero==='Miro';
    for(const delta of [.48,-.48,.86,-.86,1.25,-1.25,1.56,-1.56,2.1,-2.1]) {
      const angle=yaw+delta,pitch=camera?.11:0;
      const {valid,at}=skills.preview(p,camera?'camera':p.hero==='Amore'?'atomizer':'rift',angle,pitch,true);
      if(!valid || distance(p,at.seam||at)>8) continue;
      if(skills.cast(p,camera?'E':'C',angle,pitch,true)) break;
    }
  }
}

export function coverWithSmoke(p,order,objective,skills,arena,clue,elapsed) {
  if(!['Bastion','Dune','Bruma'].includes(p.hero)||!p.kit.E||p.kit.suppressed||p.kit.stun||p.remote) return false;
  const task=order.assignments.get(p);
  if(elapsed<(task.nextSmoke||0)) return false;
  const threat=clue && objective.layout.sites.find(t=>Math.sign(clue.x)===sign(t));
  const site=objective.site || (p.team?order.main:threat||task.site);
  const s=sign(site),attacking=!!p.team;
  let target;
  if(objective.site && !attacking) target=objective.position;
  else if(attacking && !objective.site) {
    // Screen the rotation from spawn, keeping the main approach and plant clear.
    if(p.z<9-8*(p.mastery??.5) || Math.abs(p.x-site.x)>12) return false;
    target=openPoint(arena,site.x-s*5,site.z+5);
  } else if(!attacking && task.screen) {
    target=task.screen;
  } else {
    if(!clue || distance(clue,site)>19) return false;
    target=openPoint(arena,Math.abs(clue.x)<14?s*14:site.x+s*2,site.z-7);
  }
  if(!target || (p.hero!=='Dune' && !inCastRange(p,target)) || !arena.clear(target.x,target.z) ||
      [...skills.objects].some(o=>o.kind==='smoke' && o.owner?.team===p.team && distance(o,target)<o.radius)) return false;
  if(p.hero==='Dune') {
    const d=distance(p,target);
    const drop=(arena.ground?.(target.x,target.z)||0)-(p.ground||0)-(p.height||0)-throwHeight+.44*(p.duck||0);
    if(d<5 || d>throwRanges.sandorb*metre || !arena.open(p,target,.15)) return false;
    const pitch=Math.atan2(drop,d);
    if(!skills.cast(p,'E',angleTo(p,target),pitch,false,target)) return false;
  } else if(!skills.cast(p,'E',0,0,false,target)) return false;
  task.nextSmoke=elapsed+10;
  return true;
}
