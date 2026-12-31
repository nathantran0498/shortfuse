import {distance} from '../../maps/arena.js';
import {stops} from './station-layout.js';

// The platform ends at x=8. The extraction path is only available in the
// open centre doorway, once the last wave has actually been cleared.
export const coach={x:9.89,z:stops.train.z,rail:.222,floor:.68,foot:6.68,sill:8.10};
export const filmDuration=11.4;
export const marks=[
  {x:.48,z:2.65,yaw:-2.53,duck:0,pitch:-.29},
  {x:-.45,z:-2.53,yaw:-.27,duck:1,pitch:.06},
  {x:.48,z:-1.47,yaw:-.99,duck:.02,pitch:-.62},
  {x:-.46,z:1.48,yaw:-2.71,duck:.18,pitch:-.42}
];
export const approachSpeed=4.65;
const rampWidth=.65;
const entry={x:coach.foot+.05,z:coach.z};
const approach={x:coach.foot-.54,z:coach.z};
const floor=coach.rail+coach.floor;
const onSteps=p=>p.x>=coach.foot-.01&&Math.abs(p.z-coach.z)<=rampWidth;
const inCar=p=>p.x>8.65&&p.x<10.56&&Math.abs(p.z-coach.z)<3.82&&Math.abs(p.height-floor)<.01;

function point(p,target,speed,dt){
  const dx=target.x-p.x,dz=target.z-p.z,step=Math.min(1,speed*dt/(Math.hypot(dx,dz)||1));
  p.x+=dx*step;p.z+=dz*step;
  if(dx||dz)turn(p,Math.atan2(dx,dz),dt);
  return distance(p,target)<.001;
}
function turn(p,yaw,dt){
  const a=yaw-p.yaw;
  p.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*14));
}

export function boarding(s){
  const passengers=new Map(),waiting=new Map();
  const {me,party,arena}=s;
  const survivors=party.filter(p=>p.hp);
  for(const p of survivors){
    Object.assign(p,{height:0,rise:0,duck:0,focus:null,goal:null,via:null,reviver:null,travel:0});
    // Combat timers stop here. Clear any residual impairment before the walk.
    Object.assign(p.kit,{flash:0,stun:0,paranoia:0,nearsight:0,intoxicated:0,slow:0,suppressed:0,quicksand:0});
    if(p===me)p.yaw=(p.lookYaw||0)+Math.PI;
  }
  // Once committed, each passenger walks the full distance to the sill,
  // crosses the vestibule and moves out of the next passenger's way.
  function admit(p){
    const mark=marks[passengers.size];
    passengers.set(p,{p,mark,waypoint:0,route:[
      {x:coach.sill,z:coach.z},{x:coach.x,z:coach.z},
      {x:coach.x,z:coach.z+Math.sign(mark.z)*1.24},
      {x:coach.x+mark.x,z:coach.z+mark.z}
    ]});
  }
  function board(member,dt){
    const {p,route,mark}=member;
    const to=route[member.waypoint];
    if(to){
      if(point(p,to,member.waypoint===0?1.98:2.5,dt))member.waypoint++;
      p.height=floor*Math.min(1,Math.max(0,(p.x-coach.foot)/(coach.sill-coach.foot)));
    }else{
      turn(p,mark.yaw,dt);
      member.settled=(member.settled||0)+dt;
    }
  }
  function approachTrain(p,dt){
    const goal=distance(p,approach)<.52||p.x>approach.x-.1&&Math.abs(p.z-coach.z)<.7?entry:approach;
    const via=arena.next(p,goal);
    if(!via)return;
    const d=distance(p,via);
    if(!d)return;
    const x=(via.x-p.x)/d,z=(via.z-p.z)/d,step=Math.min(d,dt*approachSpeed);
    turn(p,Math.atan2(x,z),dt);
    const start={x:p.x,z:p.z};
    arena.move(p,x*step,z*step);
    const delay=distance(start,p)<step*.3?(waiting.get(p)||0)+dt:0;
    waiting.set(p,delay);
    if(delay>.16){
      // Alternate the lane when a teammate stops on the approach.
      const sign=(p.slot+Math.floor(delay*1.3))%2?1:-1;
      const remaining=Math.max(0,step-distance(start,p));
      arena.move(p,-z*remaining*sign,x*remaining*sign);
    }
  }
  function advance(dt){
    for(const p of survivors){
      if(!p.hp)continue;
      const before={x:p.x,z:p.z};
      if(!passengers.has(p)){
        if(p!==me&&!onSteps(p))approachTrain(p,dt);
        if(onSteps(p)&&![...passengers.values()].some(a=>a.p.hp&&a.p.x<coach.foot+.81))admit(p);
      }
      const member=passengers.get(p);
      if(member)board(member,dt);
      p.travel=distance(before,p);
    }
    return survivors.every(p=>!p.hp||(inCar(p)&&passengers.get(p)?.settled>=.24));
  }
  return {passengers,advance,
    get committed(){return passengers.has(me);},
    get aboard(){return survivors.filter(p=>p.hp&&passengers.has(p)&&inCar(p)).length;},
    get total(){return survivors.filter(p=>p.hp).length;}
  };
}
