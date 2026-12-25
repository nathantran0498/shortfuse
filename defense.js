import {gates} from './rounds.js?v=rank1';
import {distance} from './arena.js';

// Public map geometry only. For each entrance: smoke center on the incoming
// side, threshold for devices, then two firing positions on the friendly side.
// The last lane is the Mid sentry. The others are Main A/B and link A/B.
const entrances={
  Quay:[
    [23.7,8,23.7,11.6,19.6,16,18,17.8],
    [-17.5,8.5,-18,11.6,-22.5,18,-19.2,19],
    [13.8,8,15.3,11.7,15.6,17.8,18,15],
    [-11.2,9,-11.4,12,-10.8,18.2,-11.2,17.4],
    [11.5,7,11.6,11.5,11.1,14,15.8,12]
  ],
  Bank:[
    [25,10.8,25,14.6,25.4,21,24,19.5],
    [-25,10.8,-25,14.6,-25.4,21,-24,19.5],
    [20.5,10.5,20.5,14.6,22,15.3,23,14.8],
    [-20.5,10.5,-20.5,14.6,-22,15.3,-23,14.8],
    [5.6,7,6,11.7,8,15,5.5,14]
  ],
  Temple:[
    [21.2,8.5,21,11.7,19,15.8,22,16.2],
    [-17,8.5,-18.4,11.7,-21,15,-18.2,17],
    [11.6,9,11.7,11.6,11,16,12,18.5],
    [-11,8.3,-11.6,11.6,-12.5,16.4,-11,18.5],
    [4.8,6,5,11.6,6.7,14,3.6,14]
  ],
  Lab:[
    [26.6,8.5,26.5,11.6,19.5,12.5,20.5,13],
    [-26.5,9,-26.5,13,-21.5,14,-20,17.5],
    [12,9,12,13.3,17,14.5,17.8,15.5],
    [-11,8.6,-11.5,11.6,-17,12.5,-17,13],
    [5.7,8,5.7,11.6,6.8,14,5,16]
  ]
};
export function doorways(layout) {
  return entrances[layout.name]?.map(([x,z,u,v,a,b,c,d],i)=>({
    site:i===4?null:layout.sites[i%2],inner:i>=2,smoke:{x,z},edge:{x:u,z:v},
    posts:[{x:a,z:b},{x:c,z:d}]
  }));
}

export function stationDefense(layout,order,arena,random) {
  const c=order.calls[0],doors=doorways(layout);
  if(!doors) return;
  c.doors=doors;
  c.floor=arena.knownMap?.([])||arena;
  const occupied=[];
  for(const p of c.bots) {
    const t=order.assignments.get(p);
    const door=doors[t.post];
    if(!door) continue;
    t.door=door;
    const [main,alt]=door.posts;
    const cautious=c.style==='retake' || (c.style==='ambush' && distance(c.history.runner,door.edge)<15);
    const vary=random()<.18+.36*p.mastery;
    const legal=q=>q.z>gates[0]+.4 && arena.clear(q.x,q.z) && arena.open(q,door.edge) &&
      occupied.every(o=>distance(o,q)>1.1);
    const options=vary?[alt,main]:[main,alt];
    // A deep crossfire leaves space for a second gun at the threshold.
    const depth=q=>distance(q,door.edge);
    if(cautious || c.style==='crossfire') options.sort((a,b)=>depth(b)-depth(a));
    const prefer=options.find(legal);
    if(prefer) t.hold=prefer;
    occupied.push(t.hold);
    t.watch=door.edge;
    t.setupPoint=door.edge;
  }
  // On a paired hold, the second gun covers the main exit from another
  // angle. Keep the connector assignment on sites without a second angle.
  for(const door of doors.slice(0,2)) {
    const pair=c.bots.map(p=>order.assignments.get(p)).filter(t=>t.door?.site===door.site);
    const first=pair.find(t=>t.door===door),second=pair.find(t=>t.door.inner);
    // Lab has two independent entry corridors into each site. Keep a
    // gun on each until a contact tells us which side to reinforce.
    if(!first || !second || c.style==='balanced' || layout.name==='Lab') continue;
    const other=door.posts.find(q=>distance(q,first.hold)>2 && arena.clear(q.x,q.z) && arena.open(q,door.edge));
    if(!other) continue;
    if(arena.open(second.hold,door.edge) && distance(second.hold,first.hold)>3) {
      second.watch=door.edge;
    } else {
      second.hold=other;second.watch=door.edge;second.setupPoint=door.edge;
    }
  }
  // Reinforce a frequently attacked site with Mid, never an enemy plan.
  if(c.style==='stack') {
    const mid=c.bots.find(p=>!order.assignments.get(p).door?.site);
    if(mid) for(const door of doors.filter(d=>d.site===c.history.favorite)) {
      // A crossfire may have consumed the spare Main post. Check current
      // assignments, then try the connector rather than stacking two bodies.
      const post=door.posts.find(q=>arena.clear(q.x,q.z) && arena.open(q,door.edge) &&
        c.bots.every(p=>p===mid || distance(order.assignments.get(p).hold,q)>1.1));
      if(!post) continue;
      Object.assign(order.assignments.get(mid),{
        door,hold:post,watch:door.edge,setupPoint:door.edge,lane:door.site.name,site:door.site});
      break;
    }
  }
}

// Collapse reports of the same player. Audio can warn about a lane, but
// repeated footsteps (including a decoy) cannot become five attackers.
export function readPressure(c,bots,now) {
  const sources=new Map(),events=[];
  for(const [slot,m] of c.reports) {
    const age=now-m.time;
    if(age<2+2*c.skill) sources.set(slot,{...m,seen:true,weight:1.5*(1-age/(2+2*c.skill))});
  }
  for(const p of bots) for(const [slot,m] of p.brain.tracks) {
    const age=now-m.time;
    if(age>2.4 || m.kind==='illusion'||m.kind==='sight') continue;
    const device=m.kind==='alarm'||m.kind==='sonar';
    const gun=m.kind==='shot' || m.kind==='suppressed';
    const strength=device?1.25:gun?.94:.55;
    const weight=strength*(1-age/2.4)*(.68+.32*m.quality);
    if(device) {
      if(!events.some(e=>distance(e,m)<3)) events.push({...m,weight});
    } else if(!sources.has(slot) || sources.get(slot).weight<weight) sources.set(slot,{...m,weight});
  }
  const loss=bots[0]?.brain.loss;
  if(loss && now-loss.time<4) events.push({...loss,weight:1.1*(1-(now-loss.time)/4)});
  const entries=c.doors.map(door=>({door,score:0,seen:0,contacts:0,close:false}));
  for(const m of [...sources.values(),...events]) {
    if(m.weight<.1) continue;
    let best,range=18;
    for(const e of entries) {
      const d=Math.min(distance(m,e.door.edge),distance(m,e.door.smoke));
      if(d<range) {range=d;best=e;}
    }
    // A sound in central Mid may still lead to either site. Do not
    // count it as a site commitment until it reaches the connecting lane.
    if(!best || (Math.abs(m.x)<8 && best.door.site)) continue;
    best.score+=m.weight*(range<6?1.3:range<12?1:.6);
    if(m.seen) best.seen++;
    if(m.seen || m.weight>.16) best.contacts++;
    if(range<6) best.close=true;
    if(!best.mark || best.mark.weight<m.weight) best.mark=m;
  }
  return entries;
}

export function deployDefense(order,bots,allies,now,left) {
  const c=order.calls[0];
  const entries=readPressure(c,bots,now);
  const task=p=>order.assignments.get(p);
  const sites=order.sites.map(site=>{
    const lanes=entries.filter(e=>e.door.site===site).sort((a,b)=>b.score-a.score);
    return {site,lane:lanes[0],score:lanes.reduce((n,e)=>n+e.score,0)};
  }).sort((a,b)=>b.score-a.score);
  const [hot,other]=sites;
  // A lone audio contact is enough to face a door, never to abandon a site.
  const likely=hot.score>=1.36-.54*c.skill && hot.score-other.score>.36;
  const committed=hot.score>2.8-.65*c.skill && hot.score>other.score*1.6;
  if(likely) {
    if(c.focus!==hot.site) {
      c.focus=hot.site;c.since=now;
    }
    c.lastProof=now;
  } else if(now-c.lastProof>1.5) c.focus=null;
  const respond=likely && (now-c.since>=.85-.75*c.skill || committed);
  const lane=hot.lane;
  const candidates=[];
  for(const p of bots) {
    const t=task(p),home=entries.find(e=>e.door===t.door);
    if(!home) continue;
    const backup=allies.some(q=>q!==p && distance(q,p)<8 &&
      (p.mastery<.5 || c.floor.open(q,t.door.edge)));
    t.anchor=true;
    p.brain.holding=distance(p,t.reinforce||t.hold)<1.6;
    t.screen=null;
    t.forward=null;
    t.look=null;
    if(now>=t.reinforceUntil || (respond && t.helping!==hot.site) || home.score>1) {
      t.reinforce=null;t.helping=null;
    }
    if(home.mark && distance(home.mark,t.hold)<9 && home.mark.z>home.door.edge.z) t.look=home.mark;
    if(!t.look && hot.lane.mark && hot.lane.close && t.door.site===hot.site &&
        home.score<.2 && distance(t.hold,hot.lane.door.edge)<12)
      t.look=hot.lane.door.edge;
    // A probe must have a teammate covering the retreat. Cancel immediately
    // on multiple contacts, time pressure, loss of backup or a man advantage.
    if(home.seen===1 && home.contacts===1 && !committed && backup && left>28 &&
        allies.length<=c.enemyCount && p.hp>65 && !p.motion.reloading &&
        (p.style==='aggressive'||c.eco) && distance(p,home.door.edge)<6 &&
        home.mark.z<home.door.edge.z && !t.reinforce) {
      if(!t.probed) {t.probed=true;t.probeUntil=now+1.6;}
      if(now<t.probeUntil) {
        t.forward=home.door.edge;
        t.look=home.mark;
      }
    }
    if(!t.forward && t.probed) t.probeUntil=0;
    if(respond && !t.forward && home.score<.4 && t.door!==lane.door && !t.reinforce)
      candidates.push(p);
    const threat=home.score>.55?home:respond?lane:null;
    if(threat && threat.score>1.14-.68*p.mastery && (threat.seen || threat.contacts>=2 || threat.score>1.25) &&
        !allies.some(q=>distance(q,threat.door.smoke)<3)) t.screen=threat.door.smoke;
  }
  if(!respond) return;
  // Move Mid and the second site player first. Strong evidence can pull a
  // third defender, but hold a weak-side anchor until a late commitment.
  const goal=lane.door.edge;
  const assigned=bots.filter(p=>task(p).helping===hot.site && task(p).lane!==hot.site.name);
  let quota=(committed?2:1)+(committed && left<20?1:0)-assigned.length;
  let weak=allies.filter(p=>task(p)?.lane===other.site.name && !task(p).reinforce).length;
  candidates.sort((a,b)=>distance(a,goal)-distance(b,goal));
  for(const p of candidates) {
    if(quota<=0) break;
    const t=task(p),away=t.lane===other.site.name;
    if(away && (weak<=1 && left>20 || !committed && (p.mastery>.4 || other.score>.2))) continue;
    const post=lane.door.posts.find(q=>!allies.some(a=>a!==p && distance(task(a)?.reinforce||task(a)?.hold||a,q)<1.35));
    // A local support player already covering the entry can turn in
    // place. Running across the opening exposes both players together.
    const local=t.door.site===hot.site && distance(t.hold,goal)<11 && c.floor.open(t.hold,goal);
    t.reinforce=local?t.hold:post||hot.site;t.helping=hot.site;t.reinforceUntil=now+3+2*p.mastery;
    t.cover=goal;p.plan=0;
    if(away) weak--;
    if(t.lane!==hot.site.name) quota--;
  }
}

// Compare legal previews, including the real trap trajectory and the plane
// hit by a wall-mounted device. A stronger bot checks a wider set of angles.
export function placeAtDoor(p,t,skills,step) {
  const spec=step?{Miro:['E','camera'],Amore:['E','perfume']}:
    {Scout:['E','trap'],Coda:['E','sensor'],Miro:['Q','alarm'],Amore:['C','atomizer'],Suture:['C','rift']};
  const item=spec[p.hero];
  if(!item) return;
  const [key,kind]=item;
  if(!p.kit[key]) return;
  const edge=t.setupPoint,range=Math.max(.55,distance(p,edge));
  const yaw=Math.atan2(p.x-edge.x,p.z-edge.z);
  const wall=kind==='camera'||kind==='atomizer'||kind==='rift';
  const tries=wall?[.28,-.28,.64,-.64,1,-1,1.48,-1.48,1.9,-1.9,2.35,-2.35,0]:
    [0,.1,-.1,.32,-.32,.6,-.6];
  let best;
  const aimError=(t.offset||0)*(1-p.mastery);
  const limit=Math.min(tries.length,Math.ceil(3+tries.length*p.mastery));
  for(let i=0;i<limit;i++) {
    const angle=yaw+tries[i]+aimError;
    const length=range*(i>4?.5:i>2?.78:1);
    const pitch=wall?(kind==='camera'?.14:0):-Math.atan2(kind==='trap'?1.45:1.63,length);
    const {valid,at}=skills.preview(p,kind,angle,pitch,true);
    if(!valid || at.z<=gates[0] || distance(at,p)>10) continue;
    // Reward a trip line that actually spans the entry and a camera or
    // atomizer facing across it, instead of the first usable wall.
    let cost=distance(at,edge);
    if(kind==='rift') {
      const dx=at.x-at.seam.x,dz=at.z-at.seam.z;
      const f=Math.max(-1,Math.min(1,((edge.x-at.x)*dx+(edge.z-at.z)*dz)/(dx*dx+dz*dz)));
      cost=Math.hypot(at.x+f*dx-edge.x,at.z+f*dz)+2*Math.abs(dz)/at.d;
    } else if(wall) {
      const facing=Math.atan2(at.x-edge.x,at.z-edge.z);
      cost+=3*(1-Math.cos(facing-at.yaw));
    }
    if(!best || best.cost>cost) best={cost,angle,pitch};
    if(cost<.12) break;
  }
  if(best) return skills.cast(p,key,best.angle,best.pitch,true);
}
