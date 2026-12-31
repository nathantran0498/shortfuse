import {shotLength,skillDemo} from './skill-demo.js';
import {updateGloves} from '../../agents/myth/myth-motion.js';
import {dress} from '../../agents/uniforms.js';
import {kindOf} from '../../agents/skills.js';
import {castMotion,usesDevice} from '../../agents/cast-motion.js';
import {metre} from '../../effects/sand.js';
import {holdDevice} from '../../effects/skill-view.js';
import {createDashView} from '../../agents/speare/speare-dash.js';
import {cloneRig,createScout} from '../../agents/scout.js';

export const moves={
  Walk:['Đi bộ',2.5], Run:['Chạy',6.35], Backpedal:['Lùi',2.5,{x:0,z:1}],
  Jump:['Nhảy',0], StrafeLeft:['Sang trái',2.5,{x:-1,z:0}], StrafeRight:['Sang phải',2.5,{x:1,z:0}],
  Crouch:['Ngồi xuống',0], CrouchWalk:['Đi khom',1.95]
};
export {recallAt} from './skill-demo.js';
export const skillKind=(hero,key)=>kindOf({hero},key);
export const canEquip=(hero,key)=>usesDevice(skillKind(hero,key));

// Sample the same release event as live play. The arm gesture ends before
// the demonstration so we can still watch a projectile, trap or channel.
export function rehearsal(hero,key,perform) {
  const kind=skillKind(hero,key),gesture=usesDevice(kind)?castMotion(kind):null;
  const commitAt=1.12;
  let age=0,finished=false,release=perform && !gesture?0:Infinity;
  return {hero,kind,gesture,key,perform,sounds:[],
    get age(){return age;},
    get time(){
      if(perform && gesture && !gesture.spent)return Math.min(-1e-7,age-commitAt);
      return age-release;
    },
    get finished(){return finished;},
    advance(dt) {
      age+=dt;
      if(gesture && !finished) {
        if(perform && age>=commitAt) gesture.commit();
        finished=!gesture.advance(dt,()=>{release=age;return true;});
      } else if(!gesture) finished=perform;
      return this.time>=shotLength(kind);
    }};
}

export function studioEcho(body,outfit,o) {
  const clone=createScout(body);
  dress(clone.scene,outfit,'Suture');
  clone.motion.equip(o.slot,true);clone.update(1,0);
  let fired=false;
  return {scene:clone.scene,dispose(){
    clone.scene.userData.deform.dispose();
    clone.scene.traverse(o=>o.skeleton?.dispose());
  },update(dt) {
    if(o.fired && !fired) {fired=true;clone.motion.play('Fire');}
    clone.update(dt,0);clone.scene.rotation.y=o.yaw;
    clone.scene.userData.deform.pose(dt,clone.motion);
  }};
}

const accents={reflect:[-.12,.16],anchor:[.14,-.14],dash:[.16,.12],armor:[0,0]};
export function skillStage(scene,body,hands,animations,createEcho) {
  let demo,take;
  const dash=createDashView(cloneRig(hands));
  scene.add(dash.rig);
  const fp=holdDevice(hands,animations),third=holdDevice(body);
  function clear(){
    demo?.dispose();demo=take=null;
    fp(null);third(null);dash.rig.visible=false;
    for(const rig of [hands,body]) updateGloves(rig,null);
  }
  function show(action,hero,first,dt,lift) {
    if(take!==action) {
      if(take)clear();
      take=action;
      demo=skillDemo(scene,action,first,createEcho);
    }
    const {kind,gesture,age}=action;
    const {player}=demo;
    const x=player.x,z=player.z;
    demo.update(dt);
    const native=body.userData.deform;
    const {kit}=player,slide=kit.dash,motion={slot:2,weaponId:'usp'};
    const holding=gesture && !action.finished;
    if(holding && !gesture.lowering){
      if(first) fp(kind,0,dt,gesture.sample());
      else if(hero==='Coda') third(kind,0,dt,gesture.sample());
    } else if(action.finished && gesture) {fp(null);third(null);}
    if(hero==='Myth') updateGloves(hands,kit,dt);
    dash.rig.visible=!!slide && first;
    hands.visible=first && !slide && !demo.feed;
    body.visible=!first || !!demo.feed;
    if(lift)demo.place(lift);
    if(dash.rig.visible) dash.pose(slide);
    const remote=age<4.35?player.remote:null;
    const dx=player.x-x,dz=player.z-z;
    const speed=dt && !slide && !kit.pulling && Math.hypot(dx,dz)<.95?Math.hypot(dx,dz)/dt:0;
    const travel=speed?{x:dx,z:dz}:undefined;
    native.travel(dt,speed,0,travel);
    native.pose(dt,motion,0,player.height/(3*metre),holding?action:null,0,kit.calm,slide,kit,remote);
    if(first && !gesture && action.perform) {
      native.viewSway(hands,Math.min(1,speed/6.35));
      if(accents[kind]) {
        const pulse=Math.sin(Math.PI*Math.min(1,age/.4))**2;
        hands.rotation.x+=accents[kind][0]*pulse;
        hands.rotation.z+=accents[kind][1]*pulse;
      }
    }
  }
  return {clear,show,setDashArms:dash.setArms,follow:(view,focus)=>demo?.follow(view,focus),
    draw:(view,dt)=>demo?.draw(view,dt)};
}
