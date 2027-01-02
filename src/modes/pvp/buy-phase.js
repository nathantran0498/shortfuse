import {distance} from '../../maps/arena.js';
import {angleTo,turnError,turnToward,moveBot,laneVelocity} from '../../bots/bot-ai.js';
import {gates,buySeconds} from './rounds.js';
import {advanceJump,footsteps,jump,posture,movementSpeed} from '../../core/movement.js';

// Project the first route crossing onto the friendly side of the barrier.
// Reserve separate shoulders even when the entire squad takes one entrance.
function staging(task,arena,used) {
  const gate=gates[1],route=task.route;
  const index=route.findIndex(q=>q.z>=gate);
  const after=route[index]||task.site,before=route[index-1]||after;
  const x=after.z===before.z?after.x:before.x+(after.x-before.x)*(gate-before.z)/(after.z-before.z);
  for(const depth of [.75,1.7,2.8,4,6]) for(let i=0;i<19;i++) {
    const q={x:x+(i%2?-1:1)*Math.ceil(i/2)*.97,z:gate-depth};
    if(!arena.clear(q.x,q.z) || used.some(r=>distance(q,r)<.92)) continue;
    if(!arena.open(q,{x:q.x,z:gate},.33)) continue;
    return {goal:q,index:Math.max(0,index),watch:after};
  }
  return {goal:before,index:Math.max(0,index-1),watch:after};
}

export function prepareBuy(order,roster,arena,random=Math.random) {
  const used=[];
  for(const p of roster) if(p.brain && p.team && p.hp) {
    const task=order.assignments.get(p),b=p.brain;
    if(b.buy?.route===task.route) {used.push(b.buy.goal);continue;}
    const spot=staging(task,arena,used);
    used.push(spot.goal);
    const skill=p.mastery??.5;
    const active=p.style==='aggressive'||p.style==='unpredictable';
    b.buy={...spot,route:task.route,delay:.35+random()*2.4,
      knife:random()<.68 || active,playful:random()<(active?.9:.68-.35*skill),
      ready:3.4+skill*1.7+random()*1.4,next:0};
    p.plan=0;p.waypoint=null;
  }
}

// The case is public to the attackers. Leave the human a moment to take it.
export function caseRunner(roster,bomb,player,seconds) {
  if(bomb.carrier || bomb.site || seconds<2 || (player?.team && seconds>buySeconds-3)) return;
  let runner,best=Infinity;
  for(const p of roster) if(p.team && p.brain && p.hp && p!==bomb.excluded) {
    const d=distance(p,bomb.position);
    if(d<best) {best=d;runner=p;}
  }
  return runner;
}

function walkToPost(p,goal,arena,roster,dt,low=false) {
  const d=distance(p,goal);
  if(d<.14) {p.brain.vx=p.brain.vz=0;return;}
  p.plan-=dt;
  if(p.plan<=0 || !p.waypoint || distance(p,p.waypoint)<.08) {
    p.waypoint=arena.next(p,goal);
    p.plan=.4;
  }
  // A teammate posted against the barrier leaves no room on the front
  // side. Pass behind them instead of pressing into their collision hull.
  if(p.team && d>1 && Math.abs(p.z-gates[1])<1.25 && Math.abs(goal.z-gates[1])<1.4) {
    const dir=Math.sign(goal.x-p.x);
    if(roster.some(q=>q!==p && q.hp && q.team===p.team && (q.x-p.x)*dir>.1 &&
        (q.x-p.x)*dir<1.4 && Math.abs(q.z-p.z)<.83)) {
      const detour={x:p.x+dir*.15,z:gates[1]-1.85};
      if(arena.clear(detour.x,detour.z) && arena.open(p,detour,.34)) {
        p.waypoint=detour;p.plan=.36;
      }
    }
  }
  const waypoint=p.waypoint;
  if(!waypoint || distance(p,waypoint)<.02) return;
  const step=distance(p,waypoint);
  const {vx,vz}=laneVelocity(p,roster,arena,waypoint,movementSpeed(p,false,low));
  moveBot(p,arena,vx,vz,dt,step);
  return waypoint;
}

export function stageAttacker(p,arena,roster,seconds,dt,audio,collect,random=Math.random) {
  const b=p.brain,state=b.buy,age=buySeconds-seconds;
  const x=p.x,z=p.z,ready=seconds<=state.ready;
  advanceJump(p,dt,audio,p);
  arena.separate(p);
  if(!ready && state.knife && age>state.delay*.6 && p.motion.slot!==3) p.motion.equip(3);
  if(ready && p.motion.slot===3) p.motion.equip(p.guns[1]?1:2);
  if(ready || collect || age>state.until) {state.side=null;state.low=false;}
  if(!ready && !collect && state.playful && age>=state.next && distance(p,state.goal)<.45) {
    state.next=age+2+random()*3;
    state.until=age+.5+random()*.55;
    const roll=random();
    if(roll<.35 && p.motion.slot===3 && Math.abs(p.z-gates[1])<1.45) {
      state.slash=true;
    } else if(roll<.8) {
      const side={x:x+(random()<.5?-1:1)*1.5,z:z-.55};
      if(arena.clear(side.x,side.z) && arena.open(p,side,.35) &&
          !roster.some(q=>q!==p && q.hp && distance(q,side)<1)) state.side=side;
      if(roll<.62 && p.headroom>1.5) jump(p,{play:name=>audio?.play(name,0,p)});
    } else state.low=true;
  }
  if(ready || collect || age>state.until) state.slash=false;
  posture(p,!!state.low,dt);
  const goal=collect||state.side||state.goal;
  const waypoint=(age>=state.delay || ready || collect) && walkToPost(p,goal,arena,roster,dt,!!state.low);
  if(!ready && !waypoint && age>=(state.glanceAt??0)) {
    state.glanceAt=age+2+random()*4;
    state.lookUntil=age+.55+random()*.8;
    state.look=roster.find(q=>q!==p && q.team===p.team && q.hp && distance(p,q)<4 && arena.open(p,q));
  }
  const look=state.slash?{x:p.x,z:gates[1]}:waypoint||
    (!ready && age<state.lookUntil && state.look)||state.watch;
  const yaw=angleTo(p,look);
  turnToward(p,yaw,dt);
  if(state.slash && Math.abs(turnError(yaw,p.group.rotation.y))<.18 && p.motion.attack(false)) state.slash=false;
  const travel=Math.hypot(x-p.x,z-p.z);
  if(audio) footsteps(p,travel,!p.height && travel>3*dt,audio,p);
}

export function releaseBuy(p,task) {
  const state=p.brain?.buy;
  if(p.brain) delete p.brain.idle;
  if(state) {
    if(p.brain.signal?.hold) p.brain.signal.goal={x:p.x,z:p.z};
    // Only skip the spawn approach when we actually reached the entry.
    if(state.route===task.route && distance(p,state.goal)<3) task.index=state.index;
    else {
      let i=0;
      for(let j=1;j<task.route.length && task.route[j].z<gates[1];j++)
        if(distance(p,task.route[j])<distance(p,task.route[i])) i=j;
      task.index=i;
    }
    if(p.motion.slot===3) p.motion.equip(p.guns[1]?1:2,true);
    delete p.brain.buy;
  }
  p.plan=0;p.waypoint=null;
}

// A defender already at their post can briefly check a teammate or adjust
// their stance. Do not disturb a setup animation or the final angle.
export function guardPost(p,task,arena,roster,seconds,dt,random=Math.random) {
  const signal=p.brain.signal;
  const goal=signal?.watch?signal.goal:task.hold;
  const watch=signal?.watch||task.watch;
  arena.separate(p);
  const waypoint=walkToPost(p,goal,arena,roster,dt);
  const age=buySeconds-seconds;
  const idle=p.brain.idle??={next:age+4+random()*4};
  const free=!waypoint && seconds>4 && (signal?.watch || task.setup>=2);
  if(free && age>=idle.next) {
    idle.next=age+3.5+random()*5;
    idle.until=age+.55+random()*.8;
    idle.low=random()<.38;
    const mate=roster.find(q=>q!==p && q.team===p.team && q.hp && distance(p,q)<7 && arena.open(p,q));
    idle.look=mate && !idle.low?mate:{x:watch.x+random()*4-2,z:watch.z};
  }
  const adjust=free && age<idle.until;
  posture(p,adjust && idle.low,dt);
  turnToward(p,angleTo(p,waypoint||(adjust?idle.look:watch)),dt);
  return !waypoint && !signal?.watch;
}
