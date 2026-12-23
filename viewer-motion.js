import {MathUtils} from 'three';
import {kindOf} from './skills.js?v=sutureVA1';
import {castMotion,usesDevice} from './cast-motion.js?v=vitra78';
import {duration} from './status-effects.js?v=vitra78';
import {holdDevice} from './skill-view.js?v=vitra78';
import {createDashView} from './speare-dash.js?v=native1';
import {cloneRig} from './scout.js?v=vitra78';

export const moves={
  Walk:['Đi bộ',2.5], Run:['Chạy',6.35], Backpedal:['Lùi',2.5,{x:0,z:1}],
  Jump:['Nhảy',0], StrafeLeft:['Sang trái',2.5,{x:-1,z:0}], StrafeRight:['Sang phải',2.5,{x:1,z:0}],
  Crouch:['Ngồi xuống',0], CrouchWalk:['Đi khom',1.95]
};
export const skillKind=(hero,key)=>kindOf({hero},key);
export const canEquip=(hero,key)=>usesDevice(skillKind(hero,key));

// Advance the same cast clock as a live match. Device grips in the native
// body clips are authored separately from the first person hand rig.
export function rehearsal(hero,key,perform) {
  const kind=skillKind(hero,key),gesture=usesDevice(kind)?castMotion(kind):null;
  let age=0,finished=false,rest=0;
  return {kind,gesture,key,get age(){return age;},get finished(){return finished;},
    advance(dt) {
      age+=dt;
      if(finished) return (rest+=dt)>.62;
      if(gesture) {
        if(perform && age>=1.12) gesture.commit();
        finished=!gesture.advance(dt,()=>true);
      } else finished=age>(kind==='jump'?1.82:kind==='dash'?.72:1.45);
      return false;
    }};
}

const accents={reflect:[-.12,.16],anchor:[.14,-.14],calm:[-.11,.16],dash:[.16,.12],
  armor:[.12,-.18],boost:[.09,.19],jump:[-.16,.05],haste:[-.07,-.12]};
export function skillStage(scene,body,hands) {
  const dash=createDashView(cloneRig(hands));
  scene.add(dash.rig);
  const fp=holdDevice(hands),third=holdDevice(body);
  function clear(){
    fp(null);third(null);dash.rig.visible=false;
    for(const rig of [hands,body]) {
      for(const part of rig.userData.power||[]) part.visible=false;
    }
  }
  function show(action,hero,first,dt) {
    const {kind,key,gesture,age}=action;
    const native=body.userData.deform;
    const kit={},motion={slot:2,weaponId:'usp'};
    let leap=0,slide=null;
    const holding=gesture && !action.finished;
    if(holding && !gesture.lowering){
      if(first) fp(kind,0,dt,gesture.sample());
      else if(hero==='Coda') third(kind,0,dt,gesture.sample());
    } else if(action.finished && gesture) {fp(null);third(null);}
    if(kind==='jump') {
      kit.flight=Math.max(0,duration.flight-age);
      const t=MathUtils.clamp((age-duration.flight)/1.16,0,1);
      leap=4*t*(1-t);
    }
    if(kind==='armor'||kind==='haste') kit[kind]=duration[kind]-age;
    if(kind==='boost') {
      kit.boost=true;
      for(const rig of [body,hands]) for(const part of rig.userData.power||[]) part.visible=true;
    }
    if(kind==='reflect'||kind==='anchor') Object.assign(kit,{lightKey:key,lightAge:age});
    if(kind==='dash' && age<.22) slide={elapsed:age,x:0,z:-1};
    dash.rig.visible=!!slide && first;
    hands.visible=first && !slide;
    if(dash.rig.visible) dash.pose(age);
    native.travel(dt,0,0);
    native.pose(dt,motion,0,leap,holding?action:null,0,kind==='calm'?duration.calm-age:0,slide,kit);
    // Track the vertical leap with the camera so the character stays framed.
    if(first && !gesture) {
      native.viewSway(hands,0);
      const pulse=Math.sin(Math.PI*Math.min(1,age/.4))**2;
      hands.rotation.x+=accents[kind][0]*pulse;
      hands.rotation.z+=accents[kind][1]*pulse;
    }
    return leap;
  }
  return {clear,show};
}
