import {noteRelease} from '../../src/bots/teamplay.js';
import {clearMatchAI,adjustConfidence} from '../../src/bots/bot-profile.js';
// CPU-only 5v5 harness. Run one match at a time per worker, restoring RNG
// afterwards. Share the floor plan and visibility graph, never player state.
import {prepareBuy,caseRunner,stageAttacker,releaseBuy} from '../../src/modes/pvp/buy-phase.js';
import {readFileSync} from 'node:fs';
import {Ray,Box3,Vector3,Quaternion,Euler,PerspectiveCamera} from '../../vendor/three.module.min.js';
import {quartersLayout} from '../../src/maps/quarters-layout.js';
import {labLayout} from '../../src/maps/lab-layout.js';
import {bankLayout} from '../../src/maps/bank-layout.js';
import {templeLayout} from '../../src/maps/temple-layout.js';
import {createArena,feet} from '../../src/maps/arena.js';
import {DefuseMatch,roundSeconds,buySeconds,gates} from '../../src/modes/pvp/rounds.js';
import {Objective} from '../../src/modes/pvp/objective.js';
import {createSkills,kindOf} from '../../src/agents/skills.js';
import {prepareDefense} from '../../src/bots/tactics.js';
import {createStaff,callRound,directTeam,finishCalls,reportCast,reportAttack} from '../../src/bots/playbook.js';
import {restockBot} from '../../src/bots/bot-utility.js';
import {suppress} from '../../src/bots/bot-concealment.js';
import {missionFor,chooseAction,shouldWork} from '../../src/bots/bot-turn.js';
import {avoidDanger} from '../../src/bots/bot-danger.js';
import {engage,retreat,navigate,disengage} from '../../src/bots/bot-movement.js';
import {angleTo,turnError,trackKey,createBrain,botShot,hear,turnToward} from '../../src/bots/bot-ai.js';
import {reportLoss} from '../../src/bots/squad.js';
import {remoteView} from '../../src/agents/casting.js';
import {createSpotting,cameraSees} from '../../src/bots/spotting.js';
import {castMotion,usesDevice} from '../../src/agents/cast-motion.js';
import {beginRound} from '../../src/ui/scoreboard.js';
import {advanceJump,footsteps,posture} from '../../src/core/movement.js';
import {heroes,agents,pointFor,rate} from '../../src/agents/agents.js';
import {applyDamage,clearArmor,rewardKill,newAccount,damageAt,currentGun} from '../../src/weapons/loadout.js';
import {actionRate,chamberTime,weaponClip} from '../../src/agents/hand-motion.js';
import {advanceWeapon,fireGun,refillInventory} from '../../src/weapons/inventory.js';
import {Recoil} from '../../src/weapons/recoil.js';
import {noiseKind} from '../../src/audio/acoustics.js';
import {lensY,viewKit} from '../../src/effects/remote-effects.js';

function quayLayout() {
  const file=readFileSync(new URL('../../assets/models/Quay.glb',import.meta.url));
  const json=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  return json.nodes.find(n=>n.name==='Quay').extras;
}
export const builders={quay:quayLayout,temple:templeLayout,bank:bankLayout,lab:labLayout,quarters:quartersLayout};
export const maps=Object.keys(builders);
const worlds=new Map();
function world(map) {
  if(!worlds.has(map)) {
    const layout=builders[map](),roster=[],arena=createArena(layout,roster);
    const walls=arena.boxes.map(b=>new Box3(new Vector3(b.left,b.base,b.near),new Vector3(b.right,b.height,b.far)));
    worlds.set(map,{layout,roster,arena,walls});
  }
  return worlds.get(map);
}
const draw=list=>list[Math.floor(Math.random()*list.length)];
function lineup() {
  const picks=['Vanguard','Controller','Defender','Initiator'].map(role=>draw(heroes.filter(h=>agents[h].role===role)));
  return [...picks,draw(heroes.filter(h=>!picks.includes(h)))];
}
function motion(p) {
  return {slot:1,time:0,
    reset(){this.time=0;this.active="";},
    get busy(){return this.time>0;},
    get reloading(){return this.busy && this.active.endsWith('Reload');},
    advance(dt){this.time=Math.max(0,this.time-dt);if(!this.busy) this.active='';},
    equip(slot){if(slot===1 && p.kit?.disarmed) return;this.slot=slot;this.play(slot===1?'AKDraw':'Draw');},
    play(name) {
      const id=currentGun(p)?.id;
      this.active=name;
      this.time=(chamberTime[weaponClip(name,id)]||0)/actionRate(name,id);
    },
    attack(){}};
}
const yaw=p=>p.group.rotation.y;
const status=['stun','nearsight','mistSight','flash','deaf','paranoia','slow','suppressed','reveal','quicksand','pressure','chill','disarmed','magnet','gateSlow'];
const metrics=()=>({kills:0,deaths:0,trades:0,evades:0,shots:0,hits:0,headHits:0,heads:0,casts:0,utilityDamage:0,affected:0,
  combos:0,pairCalls:0,clutches:0,clutchWins:0,retakes:0,retakeWins:0,rotationTime:0,rotations:0,
  reactions:0,reactionMs:0,firstShots:0,firstShotMs:0,plants:0,defuses:0,rounds:0,wins:0,attacks:0,attackWins:0});
const noop=()=>{};
export function simulate({map='quay',seed=1,ratings=[1350,1350],dt=.1,trace=false}={}) {
  const original=Math.random;
  if(!maps.includes(map) || !Number.isFinite(dt) || dt<.02 || dt>.1 ||
     !Number.isSafeInteger(seed) || ratings.length!==2 || !ratings.every(r=>Number.isSafeInteger(r) && r>=0 && r<=3000))
    throw new RangeError('Invalid simulation parameters');
  const {roster,arena,layout,walls}=world(map);
  const base=walls.length;
  let state=seed>>>0;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  let order,match;
  try {
    return play();
  } finally {
    Math.random=original;
    clearMatchAI(roster,match,order);
    roster.length=0;walls.length=base;arena.setGates(null);arena.setWalls([]);
  }

  function play() {
    match=new DefuseMatch(true);
    const objective=new Objective(layout,arena),spotting=createSpotting();
    const stats=[metrics(),metrics()],rounds=[];
    let now;
    const left=()=>objective.site?objective.fuse:roundSeconds-now;
    const alive=team=>roster.filter(p=>p.hp && p.team===team);
    const noise=(kind,source,weapon)=>{
      if(!kind || source?.team==null || !source.hp) return;
      skills.listen(kind,source);
      for(const p of roster) if(p.hp && p.team!==source.team && !skills.separated(p.remote||p,source))
        hear(p,source,kind,now,arena,Math.random,weapon);
    };
    const audio={play:(name,_,p)=>noise(noiseKind(name),p)};
    const skills=createSkills({roster,layout,arena,walls,objective,damage:(q,p,v)=>damage(q,p,v),
      fx:noop,sound:(name,o,id)=>noise(noiseKind(name,id),o),
      onCast(p,key) {
        p.stats.casts++;
        if(!match.buying) noteRelease(order,p,key,now);
        if(!match.buying && alive(1-p.team).some(q=>q.sees(p))) reportCast(order,1-p.team,p.slot,key,p.hero,now);
      },
      alert:(team,_,o)=>signal(team,o,'alarm'),onPing:o=>signal(o.team,o,'sonar')});
    function signal(team,o,kind) {
      for(const p of alive(team)) p.brain.tracks.set(kind,{x:o.x,z:o.z,time:now,kind,vx:0,vz:0,quality:1});
    }
    // Use real charge, wind-up and recovery clocks without loading hand meshes.
    const casts={...skills,cast(p,key,angle,pitch,buying=false,goal) {
      const kind=kindOf(p,key);
      if(buying || !usesDevice(kind) || (kind==='perfume'||kind==='anchor'||kind==='interceptor') && skills.owned(p,kind))
        return skills.cast(p,key,angle,pitch,buying,goal);
      if(p.action || !p.kit[key]) return false;
      const gesture=castMotion(kind);
      gesture.commit();
      const target=goal && goal!==p?{x:goal.x,z:goal.z}:goal;
      p.action={gesture,angle,pitch,release:()=>skills.cast(p,key,angle,pitch,false,target)};
      return true;
    }};
    function visible(p,q,point=false) {
      const eye=p.remote||p,k=viewKit(p);
      if(k.flash||k.stun||p.remote && k.suppressed) return false;
      if(p.remote && !point) {
        remoteView(eye,p.eyes);
        return cameraSees(p.eyes,false,walls,q,(a,b)=>skills.blocked(a,b,p));
      }
      if(Math.abs(turnError(angleTo(eye,q),p.remote?.yaw??yaw(p)))>(p.scoped?.29:.87)) return false;
      return arena.open(eye,q,0,p.remote?lensY(p.remote):feet(p)+1.63,point?q.y:feet(q)+1.35) && !skills.blocked(eye,q,p);
    }
    const seesCase=(p,point)=>visible(p,point,true);
    const picks=lineup();
    for(let slot=0;slot<5;slot++) for(const team of [0,1]) {
      const rating=ratings[team];
      const p={...newAccount(),startTeam:team,team,slot,rating,mastery:Math.min(1,rating/2700),hero:picks[slot],
        group:{rotation:{y:0}},brain:createBrain(),eyes:new PerspectiveCamera(68,16/9,.025,125),
        castSkills:casts,recoil:new Recoil(),sees:q=>visible(p,q)};
      roster.push(p);
    }
    match.staff=createStaff(roster);
    function damage(q,p,value,zone) {
      if(!q.hp || q.shield || match.buying) return;
      const before=q.hp+q.armor;
      applyDamage(q,value*(q.kit.armor?.5:1));
      if(!q.team && p.team && before>q.hp+q.armor) reportAttack(order,q,now);
      q.kit.regen=2;
      if(p.team!==q.team) {
        if(zone) {p.stats.hits++;if(zone==='head') p.stats.headHits++;}
        else p.stats.utilityDamage+=before-q.hp-q.armor;
      }
      if(q.hp) return;
      q.stats.deaths++;adjustConfidence(q,-.28);
      if(p.team!==q.team) {
        p.stats.kills++;adjustConfidence(p,.32);
        if(zone==='head') p.stats.heads++;
        if(now-q.lastKill<=3) p.stats.trades++;
        p.lastKill=now;rewardKill(p);pointFor(p,'kill');
        const seen=p.brain.tracks.get(trackKey(p,q));
        if(zone && seen?.kind==='sight' && now-seen.time<.3) disengage(p,seen,now,arena,roster);
      }
      const opposition=order.calls[1-q.team];
      opposition.enemyCount--;
      opposition.reports.delete(q.slot);
      if(opposition.enemyCount===1 && order.calls[q.team].enemyCount>=2) order.calls[q.team].clutch=true;
      pointFor(q,'death');skills.onDeath(q);objective.drop(q);spotting.forget(q);
      reportLoss(alive(q.team),q,now);
      for(const bot of roster) bot.brain.tracks.delete(trackKey(bot,q));
      clearArmor(q);q.guns={};q.action=null;q.remote=null;
    }
    const shotRay=new Ray(),impact=new Vector3();
    const direction=new Vector3(),rotation=new Quaternion(),angles=new Euler();
    function shoot(p,q,shot) {
      const {gun,speed,range}=shot;
      if(p.kit.channel || !fireGun(p,gun.mode==='auto')) return;
      const b=p.brain;
      if(q && !b.fired) {
        p.stats.firstShots++;p.stats.firstShotMs+=1000*(now-b.noticedAt);b.fired=true;
      }
      p.stats.shots++;p.shield=0;
      noise(noiseKind('rifle',gun.id),p,gun.id);
      const error=shot.error||botShot(p,q,gun,now,speed);
      rotation.setFromEuler(angles.set(p.pitch+p.recoil.pitch+Math.atan2(error.vertical,range),
        yaw(p)+p.recoil.yaw-Math.atan2(error.lateral,range),0,'YXZ'));
      direction.set(0,0,-1).applyQuaternion(rotation);
      p.recoil.speed=speed;
      p.recoil.fire(gun.id,p.scoped,direction,rotation,Math.random,p.kit);
      // Blind shots have no target. Resolve the first actual intersection
      // along the fired ray, including cover and the cyclone boundary.
      const eye=feet(p)+1.63-.44*p.duck;
      let closest=skills.barrierDistance(p,direction),victim,zone;
      for(const actor of q?[q]:roster) {
        if(!actor.hp || actor.shield || (!q && actor.team===p.team)) continue;
        const dx=actor.x-p.x,dz=actor.z-p.z,plane=dx*direction.x+dz*direction.z;
        if(plane<=0) continue;
        const d2=dx*dx+dz*dz,t=d2/plane;
        if(t>=closest) continue;
        const h=eye+direction.y*t-feet(actor);
        if(h<0 || h>1.84-.44*actor.duck) continue;
        const part=h>1.51-.44*actor.duck?'head':h<.79-.25*actor.duck?'legs':'body';
        const w=Math.abs(dx*direction.z-dz*direction.x)*t/Math.sqrt(d2);
        if(w>({head:.158,body:.29,legs:.21})[part] || !arena.open(p,actor,0,eye,feet(actor)+h)) continue;
        closest=t;victim=actor;zone=part;
      }
      shotRay.origin.set(p.x,eye,p.z);shotRay.direction.copy(direction);
      const device=skills.intersect(shotRay,closest);
      if(device) {
        // Check up to the surface, so a destructible wall cannot occlude itself.
        shotRay.at(Math.max(0,device.d-.001),impact);
        if(arena.open(p,impact,0,eye,impact.y))
          skills.hitObject(device.o,damageAt(gun,device.d).body,p.team);
        return;
      }
      if(victim) damage(victim,p,damageAt(gun,closest)[zone]*(p.team===victim.team?.3:1),zone);
    }

    function turn(p) {
      const b=p.brain;
      p.cooldown=Math.max(0,p.cooldown-dt*rate(p));
      p.shield=Math.max(0,p.shield-dt);
      p.recoil.advance(dt,0);
      advanceJump(p,dt,audio,p);arena.separate(p);
      advanceWeapon(p,dt);
      if(p.action) {
        const {gesture,release,angle,pitch}=p.action;
        turnToward(p,angle,dt,true);p.pitch=pitch;
        if(p.kit.stun || p.kit.suppressed || !gesture.advance(dt,release)) p.action=null;
        return;
      }
      if(p.kit.pulling||p.kit.stun) objective.interrupt(p);
      if(p.kit.pulling||p.kit.dash) return;
      const mission=missionFor(p,order,objective,null,roster,arena,now,left());
      avoidDanger(p,skills,arena,roster,objective,mission,now,left());
      if(b.escape && !b.warning.counted) {
        p.stats.evades++;
        b.warning.counted=true;
      }
      const work=shouldWork(p,objective,mission,now,left());
      posture(p,work,dt);
      if(work) {
        const first=objective.worker!==p;
        const action=objective.hold(p,dt,yaw(p));
        if(first && action==='plant') noise('bomb',p);
        if(first && action==='defuse') noise('bomb',p,objective.half?'defuseHalf':'defuseStart');
        if(action==='planted') {p.stats.plants++;pointFor(p,'plant');}
        if(action==='defused') {p.stats.defuses++;pointFor(p,'defuse');}
        if(action) {p.target=null;p.plan=0;return;}
      }
      const {target,plan,mode,clue,push,spray}=chooseAction(p,order,objective,mission,arena,roster,spotting,now,left(),dt);
      if(!mode) return;
      const x=p.x,z=p.z;
      p.scoped=false;
      if(target) {
        if(b.noticedAt===now) {p.stats.reactionMs+=1000*b.reaction;p.stats.reactions++;b.fired=false;}
        const shot=engage(p,target,plan,dt,arena,arena,now);
        if(shot) shoot(p,target,shot);
      } else if(plan) {
        turnToward(p,angleTo(p,plan.watch),dt,true);retreat(p,plan,dt,arena);
      } else if(spray) {
        const shot=suppress(p,spray,dt,arena);
        if(shot) shoot(p,null,shot);
      } else navigate(p,push||mission,dt,mode,clue,arena,arena,roster,order,objective,now,left());
      p.target=target?trackKey(p,target):null;
      const travel=Math.hypot(p.x-x,p.z-z);
      footsteps(p,travel,travel/dt>2.5,audio,p);
    }
    while(match.winner===null) {
      if(match.round>200) throw Error('Exceeded 200 rounds, seed '+seed);
      now=0;skills.clear();spotting.clear();objective.reset();
      for(const p of roster) p.team=match.sideFor(p.startTeam);
      match.startEconomy(roster);
      for(const p of roster) {
        beginRound(p,match.round===1);
        p.stats=stats[p.startTeam];
        match.startAbilities(p);
        Object.assign(p,arena.spawn(p.team,p.slot),{hp:100,height:0,duck:0,duckTime:0,rise:0,cooldown:0,bolt:0,
          lastKill:-Infinity,shield:1.25,brain:createBrain(),pitch:0,scoped:false,motion:motion(p),action:null,
          plan:0,waypoint:null,target:null,lastPosition:{},stride:0});
        p.group.rotation.y=p.team?Math.PI:0;p.recoil.reset();
      }
      for(const p of roster) {
        restockBot(p,alive(p.team).map(q=>({startCash:q.startCash,armed:q.startedWithPrimary})),match);
        p.guns[2]??=newAccount().guns[2];
        refillInventory(p);p.motion.slot=p.guns[1]?1:2;
      }
      arena.setGates(gates);
      order=callRound(layout,roster,arena,match.staff);
      // Resolve defensive setup at the posts. Stage the attacking routes with
      // the same gate, collision, case pickup and weapon rules as the client.
      prepareBuy(order,roster,arena);
      for(const p of roster) {
        const task=order.assignments.get(p);
        if(!p.team) {
          p.x=task.hold.x;p.z=task.hold.z;
          p.group.rotation.y=angleTo(p,task.watch);
        }
        p.ground=arena.ground(p.x,p.z);
        if(!p.team) {prepareDefense(p,task,casts,1);prepareDefense(p,task,casts,1.6);}
      }
      skills.tick(.1,true);
      const attackers=alive(1);
      for(let i=0;i<buySeconds*20;i++) {
        const seconds=buySeconds-i/20,runner=caseRunner(roster,objective,null,seconds);
        for(const p of attackers) {
          p.lastPosition.x=p.x;p.lastPosition.z=p.z;
          stageAttacker(p,arena,roster,seconds,.05,null,p===runner?objective.position:null);
          p.motion.advance(.05);
        }
        objective.pickup(attackers);
      }
      for(const p of attackers) releaseBuy(p,order.assignments.get(p));
      arena.setGates(null);match.advance(buySeconds);
      let start=Math.floor(Math.random()*10);
      while(objective.winner===null) {
        now+=dt;
        const planted=!!objective.site;
        skills.tick(dt,false);
        for(let i=0;i<10;i++) {
          const p=roster[(start+i)%10];
          if(!p.hp) continue;
          const affected=status.some(k=>p.kit[k]>0);
          if(affected && !p.brain.affected) stats[1-p.startTeam].affected++;
          p.brain.affected=affected;
          p.lastPosition.x=p.x;p.lastPosition.z=p.z;
          turn(p);
          if(objective.winner!==null) break;
        }
        start=(start+1)%10;
        spotting.update(roster,(p,q)=>!skills.separated(p.remote||p,q) && (q.kit.reveal || visible(p,q)),dt);
        for(const side of [0,1]) directTeam(order,side,alive(side),spotting.reports(side),objective,now,left(),seesCase);
        objective.pickup(roster);
        objective.advance(planted?dt:0,roster,left());
        if(now>132) throw Error('Round stalled, seed '+seed);
      }
      const winner=objective.winner,won=match.sideFor(winner);
      for(const team of [0,1]) {
        const m=stats[match.sideFor(team)];
        const c=order.calls[team];
        m.combos+=c.chains||0;m.pairCalls+=c.pairs||0;
        if(c.clutch) {m.clutches++;m.clutchWins+=Number(team===winner);}
        if(!team && objective.site) {m.retakes++;m.retakeWins+=Number(!winner);}
        m.rotations+=c.turns||0;m.rotationTime+=c.turnTime||0;
        m.rounds++;m.attacks+=team;
        if(winner===team) {m.wins++;m.attackWins+=team;}
      }
      rounds.push({won,seconds:Math.round(now),style:order.style,defense:order.calls[0].style,reason:objective.reason});
      if(trace) console.log(rounds.at(-1));
      finishCalls(order,winner,objective.site);
      match.award(winner,roster,null,objective);
      match.advance(5);
    }
    return {seed,map,ratings,winner:match.sideFor(match.winner),rounds,stats};
  }
}
