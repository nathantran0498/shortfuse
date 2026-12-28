import {weatherScene} from './bruma-preview.js';
import {anchorView,refraction,opticalBurst} from '../../agents/vitra/vitra-optics.js';
import {sphericalBlast} from '../../effects/blast-view.js';
import {optics} from '../../agents/vitra/vitra.js';
import {warpFlight} from '../../agents/suture/suture-flight.js';
import {beams} from '../../effects/beams.js';
import {metre} from '../../effects/sand.js';
import {mythTimes} from '../../agents/hand-actions.js';
import {updateGloves} from '../../agents/myth/myth-motion.js';
import {alloyBreak} from '../../effects/alloy-view.js';
import {MathUtils} from 'three';
import {kindOf} from '../../agents/skills.js';
import {castMotion,usesDevice} from '../../agents/cast-motion.js';
import {duration} from '../../effects/status-effects.js';
import {holdDevice} from '../../effects/skill-view.js';
import {createDashView} from '../../agents/speare/speare-dash.js';
import {cloneRig} from '../../agents/scout.js';

export const moves={
  Walk:['Đi bộ',2.5], Run:['Chạy',6.35], Backpedal:['Lùi',2.5,{x:0,z:1}],
  Jump:['Nhảy',0], StrafeLeft:['Sang trái',2.5,{x:-1,z:0}], StrafeRight:['Sang phải',2.5,{x:1,z:0}],
  Crouch:['Ngồi xuống',0], CrouchWalk:['Đi khom',1.95]
};
export const recallAt=1.05;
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
      if(finished) return (rest+=dt)>(kind==='cyclone'?2.98:kind==='pressure'||kind==='coldSmoke'?1.64:(kind==='drone' || kind==='camera')?3.3:kind==='armor'?.74:.62);
      if(gesture) {
        if(perform && age>=1.12) gesture.commit();
        finished=!gesture.advance(dt,()=>true);
      } else finished=age>(kind==='armor'?duration.armor:kind==='jump'?1.82:kind==='dash'?.72:1.45);
      return false;
    }};
}

const accents={reflect:[-.12,.16],anchor:[.14,-.14],dash:[.16,.12],
  armor:[0,0]};
export function skillStage(scene,body,hands,animations) {
  let fragments,flight,weather;
  const opticsPreview=[];
  function preview(mesh) {
    body.add(mesh);
    opticsPreview.push(mesh);
    return mesh;
  }
  const ray={length:beams.warp.range*metre,radius:beams.warp.width*metre/2,
    start:{x:0,y:0,z:0},yaw:0,pitch:0,age:0,traveled:0};
  const dash=createDashView(cloneRig(hands));
  scene.add(dash.rig);
  const fp=holdDevice(hands,animations),third=holdDevice(body);
  function clear(){
    weather?.dispose();weather=null;
    for(const mesh of opticsPreview.splice(0)) {
      mesh.removeFromParent();
      mesh.userData.dispose?.();
    }
    if(fragments) fragments.visible=false;
    if(flight) flight.visible=false;
    fp(null);third(null);dash.rig.visible=false;
    for(const rig of [hands,body]) {
      updateGloves(rig,null);
    }
  }
  function show(action,hero,first,dt) {
    const {kind,key,gesture,age}=action;
    const native=body.userData.deform;
    const kit={},motion={slot:2,weaponId:'usp'};
    let leap=0,slide=null;
    if(hero==='Bruma' && gesture?.spent) {
      weather??=weatherScene(scene,body,first,kind);
      action.weatherAge=weather.advance(dt);
    }
    if(kind==='warp' && gesture.spent) {
      if(!flight) {
        flight=warpFlight(ray);
        scene.add(flight);
      }
      if(!action.launched) {
        action.launched=true;
        ray.age=0;
        flight.position.set(0,first?0:1.63,0);
        if(!first) body.localToWorld(flight.position);
        if(first) flight.quaternion.identity();
        else body.getWorldQuaternion(flight.quaternion);
      } else ray.age+=dt;
      ray.traveled=ray.length*Math.min(1,ray.age/beams.warp.travel);
      const end=ray.age-beams.warp.travel;
      flight.visible=end<flight.userData.duration;
      if(end<0) flight.userData.animate();
      else if(flight.visible) flight.userData.sample(end);
    }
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
    if(kind==='armor'||kind==='haste') kit[kind]=Math.max(0,duration[kind]-age);
    if(kind==='armor' && !first && age>=duration.armor) {
      if(!fragments) {
        fragments=alloyBreak({x:0,z:0,height:0,duck:0});
        scene.add(fragments);
      }
      fragments.visible=true;
      fragments.userData.sample(age-duration.armor);
    }
    if(kind==='boost') {
      kit.boost=true;
    }
    if(hero==='Myth') {
      if(age<mythTimes[kind]) kit.mythGesture={kind,age};
      updateGloves(hands,kit,dt);
    }
    if(kind==='reflect') Object.assign(kit,{lightKey:key,lightAge:age,reflect:duration.reflect-age});
    if(kind==='anchor') {
      const recall=age>=recallAt;
      Object.assign(kit,{lightKey:key,lightRecall:recall,lightAge:recall?age-recallAt:age});
      if(!first) {
        action.mark??={x:.6,y:0,z:-.25,age};
        action.mark.age=age;
        action.crystal??=preview(anchorView(action.mark));
        action.crystal.visible=!recall;
        if(!recall) action.crystal.userData.animate();
        else {
          action.arrival??=preview(refraction({x:0,y:0,z:0},true));
          action.arrival.userData.sample(kit.lightAge);
          action.arrival.visible=kit.lightAge<action.arrival.userData.duration;
        }
      }
    }
    if(kind==='optic' && !first) {
      const time=gesture.sample().windTime-duration.channel;
      if(time>=0) {
        if(!action.wave) {
          const wave=action.wave={x:0,y:.95,z:0,kind,radius:optics.range*metre,age:time,
            sweep:optics.sweep,duration:optics.sweep+optics.fade};
          action.blast=preview(sphericalBlast(wave));
          opticalBurst(action.blast,wave);
        }
        action.wave.age=time;
        action.blast.userData.sample();
      }
    }
    if(kind==='dash' && age<.22) slide={elapsed:age,x:0,z:-1};
    dash.rig.visible=!!slide && first;
    hands.visible=first && !slide;
    if(dash.rig.visible) dash.pose(slide);
    const remote=kind==='drone' && gesture.spent && age<4.35?{kind,age:age-1.28}:
      kind==='camera' && !first && gesture.spent && age>1.85 && age<4.35?{kind}:null;
    native.travel(dt,0,0);
    native.pose(dt,motion,0,leap,holding?action:null,0,kind==='calm'?duration.calm-age:0,slide,kit,remote);
    // Track the vertical leap with the camera so the character stays framed.
    if(first && !gesture) {
      native.viewSway(hands,0);
      if(hero==='Myth' || kind==='calm') return leap;
      const pulse=Math.sin(Math.PI*Math.min(1,age/.4))**2;
      hands.rotation.x+=accents[kind][0]*pulse;
      hands.rotation.z+=accents[kind][1]*pulse;
    }
    return leap;
  }
  return {clear,show,setDashArms:dash.setArms};
}
