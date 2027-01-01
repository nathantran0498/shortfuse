import {gates} from '../modes/pvp/rounds.js';
import {distance} from '../maps/arena.js';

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
    [25,10.8,25,14.6,31,15.1,20,14.1],
    [-25,10.8,-25,14.6,-31,15.1,-20,14.1],
    [20.5,10.5,20.5,14.6,26.5,14.6,29.5,15.1],
    [-20.5,10.5,-20.5,14.6,-26.5,14.6,-29.5,15.1],
    [5.6,7,6,11.7,8,15,5.5,14]
  ],
  Temple:[
    [21.2,8.5,21,11.7,24.5,19,19,15.8],
    [-17,8.5,-18.4,11.7,-17,19.5,-23,16],
    [11.6,9,11.7,11.6,10.5,19.5,11.5,22.5],
    [-11,8.3,-11.6,11.6,-14.5,19,-11,19.5],
    [4.8,6,5,11.6,6.7,14,3.6,14]
  ],
  Lab:[
    [26.6,8.5,26.5,11.6,22.5,11.55,28,19.5],
    [-26.5,9,-26.5,13,-22.5,14.05,-20.5,18],
    [12,9,12,13.3,16,14.05,19,17.5],
    [-11,8.6,-11.5,11.6,-15.5,11.55,-18.5,15.5],
    [5.7,8,5.7,11.6,6.8,14,5,16]
  ]
};
export function doorways(layout) {
  return (layout.doors??entrances[layout.name])?.map(([x,z,u,v,a,b,c,d],i)=>({
    site:i===4?null:layout.sites[i%2],inner:i>=2,smoke:{x,z},edge:{x:u,z:v},
    posts:[{x:a,z:b},{x:c,z:d}],support:layout.supportPosts?.[i]
  }));
}

export function stationDefense(layout,order,arena,random) {
  const c=order.calls[0],doors=doorways(layout);
  if(!doors) return;
  // Bank's entrances converge. The short angle is exposed from the link.
  // Take it for a close eco crossfire or an ambush on a repeated approach.
  const tight=c.style==='ambush' || c.style==='crossfire' && c.eco;
  if(layout.name==='Bank' && !tight) {
    for(const door of doors.slice(0,2)) door.posts[1]={x:Math.sign(door.edge.x)*30,z:18.1};
  }
  c.doors=doors;
  c.map=layout.name;
  c.floor=arena.knownMap?.([])||arena;
  const occupied=[];
  for(const p of c.bots) {
    const t=order.assignments.get(p);
    const door=doors[t.post];
    if(!door) continue;
    t.door=door;
    const [main,alt]=door.posts;
    const cautious=c.style==='retake' || (c.style==='ambush' && distance(c.history.runner,door.edge)<15);
    const vary=random()<.18+.36*p.mastery+(p.style==='unpredictable'?.2:0);
    const legal=q=>q.z>gates[0]+.4 && arena.clear(q.x,q.z) && arena.open(q,door.edge) &&
      occupied.every(o=>distance(o,q)>1.1);
    const options=vary?[alt,main]:[main,alt];
    // A deep crossfire leaves space for a second gun at the threshold.
    const depth=q=>distance(q,door.edge);
    const coverSplit=layout.name==='Lab' && door.site && c.style!=='ambush';
    if(cautious || c.style==='crossfire' || coverSplit) options.sort((a,b)=>depth(b)-depth(a));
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
    // Separate Main and Short entrances need independent coverage. Keep a
    // gun on each until a contact tells us which side to reinforce.
    if(!first || !second || c.style==='balanced' || layout.name==='Temple' || layout.name==='Lab' || layout.doors) continue;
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

// Remember only a witnessed drop. A hidden pickup cannot update our knowledge
// until someone checks the old location or the information goes stale.
export function observeCase(c,bomb,allies,now,sees) {
  const known=c.caseMark;
  if(bomb.site) {c.caseMark=null;return;}
  if(!known && !bomb.dropped) return;
  const visible=q=>allies.some(p=>p.hp && sees(p,q));
  if(bomb.dropped) {
    const {x,z}=bomb.position;
    const point={x,z,y:bomb.arena.ground(x,z)+.19};
    if(visible(point)) {
      if(!known || distance(known,point)>.4) {
        c.caseMark=point;c.next=now;
      }
      c.caseMark.time=now;
      return;
    }
  }
  if(known && (now-known.time>12 || visible(known))) {
    c.caseMark=null;c.next=now;
  }
}

function releasePost(p,t) {
  t.reinforce=t.helping=t.guardDrop=t.sentAt=t.cover=t.flankWatch=null;
  t.reinforceUntil=0;p.plan=0;
}

// One posted guard at a time checks an open flank. Probe the map only
// when the watch changes and leave the pickup as the default assignment.
function checkFlank(c,guards,task,now) {
  if(now<c.nextFlankCheck) return;
  const posted=guards.filter(p=>distance(p,task(p).reinforce)<1.25);
  if(!posted.length) return;
  const p=posted[(posted.indexOf(c.lastGuard)+1)%posted.length],t=task(p);
  c.lastGuard=p;
  c.nextFlankCheck=now+(posted.length>1?2.6:4);
  t.checkSide=-(t.checkSide || 1);
  const yaw=Math.atan2(t.guardDrop.x-p.x,t.guardDrop.z-p.z);
  for(const range of [6,3]) for(const offset of [2.5,-2.5,Math.PI,Math.PI/2,-Math.PI/2]) {
    const a=yaw+t.checkSide*offset;
    const q={x:p.x+range*Math.sin(a),z:p.z+range*Math.cos(a)};
    if(!c.floor.clear(q.x,q.z) || !c.floor.open(p,q)) continue;
    t.flankWatch={...q,until:now+1.45};
    return;
  }
}

// Cover the pickup from different angles, without crowding the case itself.
function guardCase(order,bots,now) {
  const c=order.calls[0],mark=c.caseMark,field=c.floor;
  const task=p=>order.assignments.get(p);
  const guards=bots.filter(p=>task(p).guardDrop===mark);
  const site=order.sites.find(s=>distance(s,mark)<14);
  const fixed=guards.map(p=>task(p).reinforce);
  const nearest=bots.filter(p=>!task(p).guardDrop).sort((a,b)=>distance(a,mark)-distance(b,mark));
  for(const p of nearest) {
    if(fixed.length>=3) break;
    const t=task(p);
    let post,score=Infinity;
    for(const r of [4,7,2]) for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      const q={x:mark.x+r*Math.sin(a),z:mark.z+r*Math.cos(a)};
      if(!field.clear(q.x,q.z) || fixed.some(v=>distance(v,q)<3) ||
         !field.open(q,mark,0,field.ground(q.x,q.z)+1.45,mark.y)) continue;
      const cost=distance(p,q)+Math.abs(r-4);
      if(cost<score) {score=cost;post=q;}
    }
    if(!post) continue;
    fixed.push(post);
    Object.assign(t,{guardDrop:mark,flankWatch:null,reinforce:post,helping:site,cover:mark,forward:null,
      anchor:true,look:mark,sentAt:null,screen:null});
    p.brain.signal=null;p.plan=0;
    guards.push(p);
  }
  for(const p of guards) {
    const t=task(p);
    t.reinforceUntil=mark.time+12;
    t.look=t.cover=mark;
    p.brain.holding=distance(p,t.reinforce)<1.6;
  }
  checkFlank(c,guards,task,now);
  c.focus=site;c.lastProof=mark.time;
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
    const weight=strength*(1-age/2.4)*(.68+.32*m.quality)*(m.repeats>=2 && c.skill>.5?.32:1);
    if(device) {
      if(!events.some(e=>distance(e,m)<3)) events.push({...m,weight});
    } else if(!sources.has(slot) || sources.get(slot).weight<weight) sources.set(slot,{...m,weight});
  }
  const loss=bots[0]?.brain.loss;
  for(const hit of c.hitPosts?.values()||[]) {
    const age=now-hit.time;
    if(age<3 && (!loss || distance(hit,loss)>1 || Math.abs(loss.time-hit.time)>.3))
      events.push({...hit,weight:1.8*(1-age/3),distress:true});
  }
  if(loss && now-loss.time<4) events.push({...loss,weight:1.8*(1-(now-loss.time)/4),distress:true});
  const entries=c.doors.map(door=>({door,score:0,seen:0,contacts:0,close:false}));
  for(const m of [...sources.values(),...events]) {
    if(m.weight<.1) continue;
    let best,range=18;
    for(const e of entries) {
      const door=Math.min(distance(m,e.door.edge),distance(m,e.door.smoke));
      // A breach or a teammate under fire deep on site can be closer to
      // Mid than to either threshold. Prefer the actual site in that case.
      const inside=e.door.site && distance(m,e.door.site)<8;
      const d=inside?Math.min(door,distance(m,e.door.site)+door*.05):door;
      if(d<range) {range=d;best=e;}
    }
    // A sound in central Mid may still lead to either site. Do not
    // count it as a site commitment until it reaches the connecting lane.
    if(!best || (Math.abs(m.x)<8 && best.door.site)) continue;
    best.score+=m.weight*(range<6?1.3:range<12?1:.6);
    if(m.seen) best.seen++;
    if(m.distress || (m.seen && best.door.site && distance(m,best.door.site)<7))
      best.distress=true;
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
  for(const p of bots) {
    const t=task(p);
    if(t.guardDrop && t.guardDrop!==c.caseMark) releasePost(p,t);
  }
  if(c.caseMark) guardCase(order,bots,now);
  const sites=order.sites.map(site=>{
    const lanes=entries.filter(e=>e.door.site===site).sort((a,b)=>b.score-a.score);
    return {site,lane:lanes[0],distress:lanes.some(e=>e.distress),seen:lanes.reduce((n,e)=>n+e.seen,0),score:lanes.reduce((n,e)=>n+e.score,0)};
  }).sort((a,b)=>b.score-a.score);
  const [hot,other]=sites;
  // A lone audio contact is enough to face a door, never to abandon a site.
  const likely=hot.score>=1.36-.54*c.skill && hot.score-other.score>.36;
  // A train of footsteps with only one visual contact can be a fake.
  const unconfirmed=c.skill>.52 && hot.seen<2 && !hot.distress && left>22;
  const committed=likely && (hot.distress || !unconfirmed && hot.score>2.8-.65*c.skill && hot.score>other.score*1.6);
  if(likely) {
    if(c.focus!==hot.site) {
      c.focus=hot.site;c.since=now;
    }
    c.lastProof=now;
  } else if(now-c.lastProof>1.5) c.focus=null;
  // Lab's two separate doors conceal a split until late. Let Mid shade
  // towards a lane on multiple independent contacts, keeping both anchors.
  const split=c.map==='Lab' && hot.score>1 && hot.score-other.score>.4 &&
    entries.filter(e=>e.door.site===hot.site && e.contacts).length===2;
  const respond=split || likely && (now-c.since>=.85-.75*c.skill || committed);
  const lane=hot.lane;
  const candidates=[];
  for(const p of bots) {
    const t=task(p),home=entries.find(e=>e.door===t.door);
    if(!home || t.guardDrop) continue;
    if(t.helping && t.sentAt!=null && distance(p,t.reinforce)<2) {
      c.turns=(c.turns||0)+1;c.turnTime=(c.turnTime||0)+(now-t.sentAt);t.sentAt=null;
    }
    const backup=allies.some(q=>q!==p && distance(q,p)<8 &&
      (p.mastery<.5 || c.floor.open(q,t.door.edge)));
    t.anchor=true;
    p.brain.holding=distance(p,t.reinforce||t.hold)<1.6;
    t.screen=null;
    t.forward=null;
    t.look=null;
    if(t.reinforce) {
      if((respond && t.helping!==hot.site) || (home.score>1 && t.door.site!==t.helping && !committed)) {
        releasePost(p,t);
      } else {
        // Renew on fresh evidence or real progress through a long connector.
        // A stalled runner with only a stale report still returns to duty.
        const remaining=distance(p,t.reinforce);
        if(likely && t.helping===hot.site)
          t.reinforceUntil=Math.max(t.reinforceUntil,now+3+2*p.mastery);
        if(remaining<t.closest-1) {
          t.closest=remaining;
          t.reinforceUntil=Math.max(t.reinforceUntil,now+4.5);
        }
        if(now>=t.reinforceUntil) releasePost(p,t);
      }
    }
    if(home.mark && distance(home.mark,t.hold)<9 && home.mark.z>home.door.edge.z) t.look=home.mark;
    if(!t.look && hot.lane.mark && hot.lane.close && t.door.site===hot.site &&
        home.score<.2 && distance(t.hold,hot.lane.door.edge)<12)
      t.look=hot.lane.door.edge;
    // A probe must have a teammate covering the retreat. Cancel immediately
    // on multiple contacts, time pressure, loss of backup or a man advantage.
    if(!p.brain.protect && p.style!=='anchor' && home.seen===1 && home.contacts===1 && !committed && backup && left>28 &&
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
    if(respond && !committed && (t.watchFlank || p.style==='anchor') && t.door.site!==hot.site && t.door.site) continue;
    if(respond && !t.forward && home.score<.4 && t.door!==lane.door && !t.reinforce)
      candidates.push(p);
    // Fall back behind a second angle on an unsupported, confirmed flood.
    if(committed && !backup && home.seen>=2 && p.mastery>.4 && p.hp<65 && left>15 && !t.fellBack) {
      const dest=home.door.posts.find(q=>distance(q,p)>2 && distance(q,home.door.edge)>distance(p,home.door.edge));
      if(dest) {
        t.fellBack=true;t.hold=dest;p.plan=0;
        p.brain.exit=dest;p.brain.disengageUntil=now+1.25;
      }
    }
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
    if(away && weak<=1 && left>20 && !(committed && quota>=2)) continue;
    if(away && !committed && (p.mastery>.4 || other.score>.2)) continue;
    // A player may already be fighting on the plant spot, far from the
    // starting assignment. Reserve both live positions and incoming helpers.
    const available=q=>!allies.some(a=>a!==p && (distance(a,q)<1.35 ||
      a.brain && distance(task(a)?.reinforce||task(a)?.hold||a,q)<1.35));
    const posts=c.doors.filter(d=>d.site===hot.site && d!==lane.door).flatMap(d=>d.support??d.posts);
    const post=[...(lane.door.support??lane.door.posts),hot.site,...posts].find(available);
    // A local support player already covering the entry can turn in
    // place. Running across the opening exposes both players together.
    const local=t.door.site===hot.site && distance(t.hold,goal)<11 && c.floor.open(t.hold,goal);
    t.reinforce=local?t.hold:post||hot.site;t.helping=hot.site;
    t.closest=distance(p,t.reinforce);
    t.reinforceUntil=now+Math.max(3+2*p.mastery,Math.min(9,t.closest/4.5+2));
    p.brain.signal=null;
    t.cover=goal;t.sentAt=t.lane!==hot.site.name && distance(p,t.reinforce)>3?now:null;p.plan=0;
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
