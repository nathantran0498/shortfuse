import {wardenHands} from './warden/warden-live.js';
import {floorMotion} from './stride-motion.js';
import {knifeBody} from '../weapons/knife-body.js';
import {thirdPersonAK} from '../weapons/ak-third.js';
import {magazines,grasp,carriedMagazine,floorPlateSlide} from '../weapons/magazine-motion.js';
import {akReload} from '../weapons/ak-reload.js';
import {reachArm,armRig,palm} from './hand-poses.js';
import {amoreBody} from './amore/amore-body.js';
import {sprayTime} from './hand-actions.js';
import {duneBody} from './dune/dune-motion.js';
import {sutureBody} from './suture/suture-body.js';
import {speareMotion,dashLag} from './speare/speare-motion.js';
import {miroCamera} from './miro/miro-motion.js';
import {mythBody,updateGloves} from './myth/myth-motion.js';
import {alloyCoat} from '../effects/alloy-view.js';
import {codaBody} from './coda/coda-body.js';
import {aftershock} from './coda/coda-motion.js';
import {vitraBody} from './vitra/vitra-body.js';
import {alloyAge,alloyTime,bastionBody} from './bastion/bastion-motion.js';
import {laserGun,droneTablet} from './scout/scout-gear.js';
import {Euler,Group,Matrix4,Quaternion,Vector3,MathUtils} from '../../vendor/three.module.min.js';
import {cloneRig} from './scout.js';
import {weaponClip} from './hand-motion.js';
import {duration as effects} from '../effects/status-effects.js';

const skillClips={
  Warden:{},
  Bruma:{},
  Scout:{Q:'Q_Satchel',C:'C_Drone',E:'E_Trap',X:'X_Laser'},
  Vitra:{Q:'Q_Reflect',C:'C_Prism',E:'E_Return',X:'X_Wave'},
  Coda:{Q:'Q_Footsteps',C:'C_Interrupter',E:'E_Sensor',X:'X_Aftershock'},
  Suture:{Q:'Q_Warp',C:'C_Rift',E:'E_Tether',X:'Q_Warp'},
  Miro:{Q:'Q_Alarm',C:'C_Grenade',E:'E_Camera',X:'X_Lock'},
  Dune:{Q:'Q_Sandwall',C:'C_Quicksand',E:'E_Sandorb',X:'X_Sandstorm'},
  Bastion:{Q:'Q_Alloy',C:'C_Fortify',E:'E_Smoke',X:'X_Barrage'},
  Myth:{Q:'Q_Haste',C:'C_Flash',E:'E_InPlace',X:'X_Overdrive'},
  Speare:{Q:'Q_ShockOrb',C:'C_Scrambler',E:'E_Dash',X:'X_Surge'},
  Amore:{Q:'Q_Calm',C:'C_Atomizer',E:'E_Perfume',X:'X_Wild'}
};
const lower=/^(BoneRoot|Hip|Pelvis|[LR]_(Thigh|Knee|Calf|Foot|Toe|Train))/;
const up=new Vector3(1,0,0);

// The native Tripo skeleton owns the entire skin. The standard weapon rig
// still drives the slides, magazines, bolt, live devices and case controls.
import {weatherRig} from './bruma/bruma-motion.js';
export function bindNative(rig,asset,hero) {
  const skill=skillClips[hero],deviceClips=new Set(Object.values(skill));
  const body=cloneRig(asset.scene),skin=body.getObjectByName(hero);
  const root=body.getObjectByName('Armature'),spine=body.getObjectByName('Spine02');
  const rack=body.getObjectByName('Loadout'),socket=rack.getObjectByName('WeaponMount');
  const mount=rig.getObjectByName('WeaponMount'),chest=rig.getObjectByName('Chest');
  const hands=['HandL','HandR'].map(n=>rig.getObjectByName(n));
  // Keep the game's live weapons and the agent's own baked device grips.
  const tools=hero==='Coda'?[]:rack.children.filter(o=>o!==socket && o.name.startsWith(hero+'_'));
  const toolRoot=new Group(),toolOffset=new Matrix4();
  if(tools.length) {
    toolRoot.matrixAutoUpdate=false;
    toolRoot.add(...tools);
    body.add(toolRoot);
  }
  const scout=hero==='Scout';
  const gun=scout && laserGun(),tablet=scout && droneTablet();
  const launcher=scout && toolRoot.getObjectByName('Scout_X');
  if(scout) {
    launcher.clear().add(gun);
    toolRoot.add(tablet);
  }
  rack.clear();socket.clear();rack.add(socket);
  for(const hand of hands) hand.visible=false;
  rig.add(body);
  rig.userData.outfit=body;
  const joints=skin.skeleton.bones;
  const bindings=new Map();
  function bind(o,key) {
    const value=o[key];
    bindings.set(o.name+'.'+key,{value,rest:value.clone(),previous:value.clone(),from:value.clone(),
      lower:lower.test(o.name),socket:o===socket});
  }
  for(const bone of joints) bind(bone,'quaternion');
  bind(root.getObjectByName('BoneRoot'),'position');
  for(const target of [socket,...tools]) for(const key of ['position','quaternion','scale']) bind(target,key);
  // Only bind animated descendants of the device. The filament, orbiting
  // particles move independently of their handle.
  if(hero==='Suture') {
    for(const clip of asset.animations) for(const track of clip.tracks) {
      if(!track.name.startsWith('Gadget_') || bindings.has(track.name)) continue;
      const [name,key]=track.name.split('.');
      bind(toolRoot.getObjectByName(name),key);
    }
  }
  const coda=hero==='Coda' && codaBody(rig,mount);
  const vitra=hero==='Vitra' && vitraBody(rig,root,toolRoot);
  const rose=hero==='Amore'?amoreBody(rig,toolRoot):null;
  const warden=hero==='Warden'?wardenHands(rig,false):null;
  const bruma=hero==='Bruma'?weatherRig(rig):null;
  const dune=hero==='Dune'?duneBody(rig,toolRoot):null;
  const weave=hero==='Suture' && sutureBody(rig,toolRoot);
  const speare=hero==='Speare' && speareMotion(rig);
  const clips=new Map();
  const rifle=mount.getObjectByName('AK47'),pistol=mount.getObjectByName('USP');
  const blade=mount.getObjectByName('Dagger');
  const indexPad=root.getObjectByName('L_Index3'),thumbPad=root.getObjectByName('L_Thumb3');
  const indexTip=new Vector3(),thumbTip=new Vector3(),targetPad=new Vector3(),targetThumb=new Vector3();
  const palmTurn=new Quaternion(),grip=new Quaternion(),pole=new Vector3(),goal=new Vector3();
  const support=['L_Upperarm','L_Forearm','L_Hand'].map(n=>root.getObjectByName(n));
  const swap=akReload(asset.animations.find(c=>c.name==='AKReload'));
  const ak=thirdPersonAK(rig,root,rifle,swap);
  for(const clip of [...asset.animations,swap]) {
    const tracks=new Map();
    for(const track of clip.tracks) {
      const b=bindings.get(track.name);
      if(b) tracks.set(b,track.createInterpolant());
    }
    clips.set(clip.name,{tracks,duration:clip.duration});
  }
  socket.name=hero+'Socket';
  const channels=[...bindings.values()];
  const legs=channels.filter(b=>b.lower);
  const bends=channels.filter(b=>['Waist','Spine01','Spine02','Head','NeckTwist01','NeckTwist02']
    .some(name=>root.getObjectByName(name).quaternion===b.value));
  const temp=new Quaternion(),vec=new Vector3();
  function sample(clip,t,list,weight=1) {
    for(const b of list) {
      const data=clip.tracks.get(b);
      const v=data?(b.value.isQuaternion?temp:vec).fromArray(data.evaluate(t)):b.rest;
      if(weight===1) b.value.copy(v);
      else if(b.value.isQuaternion) b.value.slerp(v,weight);
      else b.value.lerp(v,weight);
    }
  }

  const relative=new Matrix4(),world=new Matrix4(),parentInv=new Matrix4();
  const offset=new Group(),saved=new Group(),start=new Group();
  const waist=root.getObjectByName('Waist'),boneRoot=root.getObjectByName('BoneRoot');
  let cycle=0,idle=0,caseAge=0,air=0,landing=0,prior,blend=1;
  const myth=hero==='Myth',bastion=hero==='Bastion';
  const hammer=bastion && bastionBody(rig,root,toolRoot.getObjectByName('Bastion_X'));
  const throwArms=(scout || hero==='Miro' || myth) && ['L','R'].map(side=>armRig(rig,side));
  function releaseDevice(state,trap) {
    // Keep the ready shoulder position. Reach toward the launch line,
    // open the hand and let the wrist settle as the arm comes down.
    const {push,follow,drop,open,raise}=state;
    const basis=rig.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromAxisAngle(up,chest.rotation.x));
    const center=throwArms[0].shoulder.getWorldPosition(new Vector3())
      .lerp(throwArms[1].shoulder.getWorldPosition(new Vector3()),.5);
    for(const [i,arm] of throwArms.entries()) {
      if(!i && !trap) continue;
      const sign=i?1:-1;
      const target=new Vector3(sign*(trap?.154:.085),-.012-.064*follow,-.445).applyQuaternion(basis).add(center);
      const frame=palm(new Vector3(-sign*.21,-.24*follow,-1),new Vector3(-sign*.45,1,.12));
      arm.move(target,frame,.26-.125*open,basis,raise*push*(1-drop),new Vector3(sign,-1,.45));
    }
  }
  const monitor=hero==='Miro' && miroCamera(rig,root);
  const mythPose=myth && mythBody(rig);
  let preparing=false,flying=false,leapTime=0;
  let move='Hold',stepTime=0,impact,age=0;
  function reset() {
    if(monitor) monitor(false,0);
    preparing=flying=false;leapTime=0;
    prior=impact=null;
    age=air=landing=caseAge=idle=cycle=0;floor.reset();
    move='Hold';stepTime=0;
  }
  function travel(dt,speed,duck,dir) {
    floor.travel(dt,speed,duck,dir);
    idle+=dt;
    const side=dir && Math.abs(dir.x)>Math.abs(dir.z)*1.25;
    if(duck>.55) move=speed>.12?'CrouchWalk':'Crouch';
    else if(speed<.12) move='Hold';
    else if(side) move=dir.x<0?'StrafeLeft':'StrafeRight';
    else if(dir?.z>0) move='Backpedal';
    else move=speed>3.5?'Run':'Walk';
    const duration=clips.get(move).duration;
    if(speed>.12) cycle=(cycle+dt*MathUtils.clamp(speed/(speed>3.5?6.35:duck>.55?1.95:2.5),.7,1.45)/duration)%1;
    stepTime=speed>.12?cycle*duration:idle%duration;
  }
  function hit(zone,side) {impact=side?'Death'+side:zone;age=0;}
  const basis=new Quaternion(),delta=new Quaternion();
  function rotateJoint(bone,x,y,z) {
    bone.parent.getWorldQuaternion(basis).invert().multiply(rig.getWorldQuaternion(delta));
    delta.setFromEuler(twist.set(x,y,z,'YXZ'));
    bone.quaternion.premultiply(delta.premultiply(basis).multiply(basis.invert()));
  }
  const twist=new Euler(),qDash=new Quaternion();
  function pose(dt,motion,duck=0,height=0,cast=null,plant=0,calm=0,dash=null,kit=null,remote=null) {
    const {active,weaponId}=motion;
    // Equip selects the incoming inventory slot before the outgoing weapon
    // leaves the hand. Pose the weapon still carried by the driver.
    const slot=motion.lowering ? (blade.scale.x>.001?3:rifle.scale.x>.001?1:2) : motion.slot;
    const holdingWeapon=!cast || cast.gesture.lowering;
    const dead=impact?.startsWith('Death');
    const onGround=!height && !dead;
    let gait=move,t=stepTime;
    // Phi Bộ has its own anticipation and one-knee tuck. Use actual lift
    // and touchdown, including low ceilings, quicksand and raised platforms.
    if(myth) {
      updateGloves(rig,dead?null:kit,dt);
      if(dead) preparing=flying=false;
      else if(kit?.flight>0) {
        preparing=true;flying=false;leapTime=effects.flight-kit.flight;
        air=landing=0;
      } else if(preparing && height>0) {
        preparing=false;flying=true;leapTime=effects.flight;
      } else if(flying && height>0) leapTime=Math.min(1.49,leapTime+dt);
      else if(flying) {
        leapTime=Math.max(1.49,leapTime)+dt;
        if(leapTime>=clips.get(skill.E).duration) flying=false;
      } else if(preparing) preparing=false;
    }
    const leaping=preparing||flying;
    if(leaping) {gait=skill.E;t=leapTime;}
    else if(height>0 && !dead) {
      // Physics already translates the actor. Remove only the authored arc.
      air=Math.min(.7,air+dt);landing=.22;
      gait='Jump';t=.17+air*.74;
    } else if(onGround && landing>0) {
      air=0;gait='Jump';t=.92-landing;landing=Math.max(0,landing-dt);
    } else if(onGround) {
      // Locomotion shares the idle pointing pose. The floor solver supplies
      // all weight transfer, including partial crouches during a shot.
      gait='Hold';t=idle%clips.get(gait).duration;
    }
    let name=gait,at=t;
    if(slot===1 && clips.has('AK'+gait)) name='AK'+gait;
    if(slot===3 || (slot===1 && !name.startsWith('AK'))) {
      name=slot===3?'KnifeHold':'AKHold';
      at=idle%clips.get(name).duration;
    }
    caseAge=slot===4?caseAge+dt:0;
    if(active && !motion.lowering && !active.endsWith('Hold')) {
      name=active==='AKReload' && weaponId==='ak'?swap.name:weaponClip(active,weaponId);at=motion.time;
    }
    if(slot===3 && holdingWeapon && !dead) {name='KnifeHold';at=idle%clips.get(name).duration;}
    if(slot===4) {name=plant?'CasePlant':'CaseDraw';at=plant||caseAge;}
    const watching=monitor && !dead && !cast && remote?.kind==='camera';
    if(watching) {name='Hold';at=idle%clips.get(name).duration;}
    const piloting=scout && !dead && remote?.kind==='drone' && remote.age>=.14;
    let scoutCast,strike,throwPose,energy,weaving,sandPose,lightPose,codaPose;
    if(cast && !cast.gesture.lowering) {
      name=bruma||warden?'Hold':skill[cast.key];
      const state=cast.gesture.sample();
      if(speare && !dead) energy=state;
      if(dune && !dead) sandPose=state;
      if(vitra && !dead) lightPose=state;
      if(coda && !dead) codaPose=state;
      if(weave && !dead) weaving=state;
      // Hold the ready pose indefinitely, then sync the release to the
      // simulation clock even if the button was pressed during equip.
      const duration=clips.get(name).duration;
      const commit=(Math.ceil(.51*Math.ceil(duration*60))-1)*duration/Math.ceil(duration*60);
      at=state.windTime>=0?commit+state.windTime:Math.min(state.age,commit);
      if(bastion && cast.key==='X') {
        strike=state;
        // Hold the watch steady. The live fist replaces the baked index tap.
        at=Math.min(at,commit);
      }
      if(scout) {
        scoutCast=state;
      }
      if(cast.gesture.tossing) {
        throwPose=state;
        // Skip the baked wind-up. The fingers and recovery use the same
        // release clock as the projectile, including a quick click.
        at=Math.min(state.age,commit);
      }
      if(coda && cast.key==='X' && state.windTime>=0)
        at=commit+(duration-commit)*MathUtils.smoothstep(state.windTime,aftershock.delay-.12,aftershock.delay+.24);
      if(hero==='Vitra' && cast.key==='X' && state.windTime>=0)
        at=commit+(duration-commit)*Math.min(1,state.windTime/effects.channel);
    }
    const sprayAge=effects.calm-calm;
    const spraying=rose && !dead && sprayAge>=0 && sprayAge<sprayTime-1e-8;
    if(spraying) {name=skill.Q;at=sprayAge*clips.get(skill.Q).duration/sprayTime;}
    const sliding=hero==='Speare' && !!dash && !dead;
    const lag=sliding && dashLag(dash,twist.setFromQuaternion(rig.getWorldQuaternion(qDash),'YXZ').y);
    if(sliding) {
      name=skill.E;at=dash.elapsed;
    }
    // Only the anchor keeps the weapon in the other hand.
    const reflecting=vitra && !dead && !cast && kit?.lightKey==='Q' && kit.lightAge<alloyTime-1e-8;
    let impulse;
    const gesture=myth && !dead && !cast && slot!==4 && kit?.mythGesture;
    if(hero==='Vitra' && !dead && !cast && !motion.lowering && slot!==4 && (!active || active.endsWith('Hold'))) {
      const key=kit?.lightKey,elapsed=kit?.lightAge;
      if(key==='E' && elapsed<.62) impulse=[skill[key],elapsed];
    }
    const alloy=bastion && !dead && !cast && slot!==4 && alloyAge(kit)<alloyTime-1e-8;
    if(piloting) {name=skill.C;at=.58;}
    if(dead) {name=impact;at=age;}
    const clip=clips.get(name);
    const firing=scout && name===skill.X;
    const throwing=throwPose && !dead && throwPose.spent;
    // The rifle stance closes the right hand around the trigger grip and
    // puts the left palm under the fore-end instead of gripping two rails.
    if(firing) sample(clips.get('AKHold'),0,channels);
    else sample(clip,at,channels);
    if(throwing && throwPose.drop) sample(clip,clip.duration,channels,throwPose.drop);
    if(dead || sliding) socket.scale.setScalar(1);
    // Preserve the upper clip's exact hand-to-socket relationship when
    // layering ducking, strafing, aiming or a flinch underneath it.
    spine.updateWorldMatrix(true,false);socket.updateWorldMatrix(true,false);
    relative.copy(spine.matrixWorld).invert().multiply(socket.matrixWorld);
    relative.decompose(offset.position,offset.quaternion,offset.scale);
    if(tools.length) {
      if(speare) body.rotation.z=sliding?-.24*lag.side*Math.sin(Math.PI*at/clip.duration):0;
      toolRoot.visible=!sliding && !(bastion && name===skill.Q) && (myth?name===skill.C:deviceClips.has(name));
      mount.visible=!reflecting && !watching && !gesture && !alloy && !sliding && !toolRoot.visible;
      if(toolRoot.visible) {
        // Keep devices in the hands when ducking, looking up or flinching.
        toolOffset.copy(spine.matrixWorld).invert().multiply(rack.matrixWorld);
        if(scout) {
          tablet.visible=piloting;
          if(firing || piloting) {
            // Place the new props in the same actor space as the sampled hands.
            toolOffset.copy(spine.matrixWorld).invert().multiply(rig.matrixWorld);
            if(firing) {
              launcher.position.set(.08,1.272,-.323);
              launcher.quaternion.identity();launcher.scale.setScalar(1);
              gun.userData.charge(scoutCast);
            } else {
              const lift=MathUtils.smoothstep(remote.age,.14,.44);
              tablet.position.set(-.008,1.188-.035*(1-lift),-.352);
              tablet.rotation.set(-.54-.26*(1-lift),0,-.035+.022*Math.sin(remote.age*3));
              tablet.userData.track(remote.age);
            }
          }
        }
        for(const tool of tools) tool.visible=!piloting && !throwing && tool.name===hero+'_'+name[0] && tool.scale.x>.001;
      }
    }
    if(!dead && !sliding) {
      if(name!==gait && name!=='AK'+gait) {
        const base=clips.get(gait);
        sample(base,t,legs);
        if(duck && gait!=='Hold') {
          const w=.58*duck;
          sample(base,t,bends,w);
        }
      }
      if(gait==='Hold' && onGround) {
        if(duck || move!=='Hold') sample(clips.get('Hold'),0,legs);
        floor.apply(duck,name==='KnifeHold');
      }
      if(impulse && (slot!==2 || hero==='Vitra')) {
        const action=clips.get(impulse[0]);
        sample(action,impulse[1],bends,.75*Math.sin(Math.PI*impulse[1]/action.duration));
      }
      if(leaping && name!==gait) sample(clips.get(gait),t,bends,.85);
      if(gait==='Jump') boneRoot.position.y-=.46/1.82*Math.max(0,1-((t-.435)/.265)**2);
      if(impact) {
        const hitClip=clips.get(impact);
        if(age>=hitClip.duration) impact=null;
        else {
          const w=Math.sin(Math.PI*age/hitClip.duration);
          sample(hitClip,age,bends,w);
          if(impact.startsWith('HitLeg') && !duck) sample(hitClip,age,legs,w*.7);
        }
      }
      if(throwing) rotateJoint(waist,-.055*throwPose.follow,.065*throwPose.push,0);
      if(piloting) {
        const nod=MathUtils.smoothstep(remote.age,.14,.47);
        rotateJoint(root.getObjectByName('Head'),-.39*nod,.028*Math.sin(remote.age*3),0);
        rotateJoint(root.getObjectByName('R_Thumb1'),.095*Math.sin(remote.age*8),0,0);
      }
      if(firing) {
        const dip=Math.max(1-scoutCast.raise,scoutCast.drop);
        rotateJoint(waist,-.6*dip+.055*scoutCast.burst,0,0);
      }
      if(name===swap.name) ak.posture(at,rotateJoint);
      // Pitch in actor space. The waist is a child of the rotated Tripo hip.
      waist.parent.getWorldQuaternion(temp).invert().multiply(rig.getWorldQuaternion(aim));
      const axis=vec.copy(up).applyQuaternion(temp);
      waist.quaternion.premultiply(aim.setFromAxisAngle(axis,watching?0:chest.rotation.x));
    }
    age+=dt;
    const state=watching?'Monitor':name+'-'+gait;
    if(prior!==state) {
      blend=prior && !name.endsWith('Fire')?0:1;
      for(const b of channels) b.from.copy(b.previous);
      start.position.copy(saved.position);start.quaternion.copy(saved.quaternion);start.scale.copy(saved.scale);
      prior=state;
    }
    if(blend<1) {
      blend=Math.min(1,blend+dt/(sliding?.052:dead?.14:.09));
      const w=1-MathUtils.smoothstep(blend,0,1);
      for(const b of channels) {
        if(b.value.isQuaternion) b.value.slerp(b.from,w);else b.value.lerp(b.from,w);
      }
      offset.position.lerp(start.position,w);offset.quaternion.slerp(start.quaternion,w);offset.scale.lerp(start.scale,w);
    }
    if(monitor) monitor(watching,dt);
    for(const b of channels) b.previous.copy(b.value);
    saved.position.copy(offset.position);saved.quaternion.copy(offset.quaternion);saved.scale.copy(offset.scale);
    spine.updateWorldMatrix(true,false);mount.parent.updateWorldMatrix(true,false);
    if(tools.length && toolRoot.visible) {
      toolRoot.matrix.copy(body.matrixWorld).invert().multiply(spine.matrixWorld).multiply(toolOffset);
      toolRoot.matrixWorldNeedsUpdate=true;
    }
    if(spraying) rose.spray(sprayAge,chest.rotation.x);
    if(rose && toolRoot.visible && name===skill.X) rose.animate(dt);
    if(throwing && throwArms) releaseDevice(throwPose,scout && cast.key==='E');
    if(warden) {
      if(cast && !cast.gesture.lowering && !dead) warden.show(cast.kind,cast.gesture.sample());
      else warden.hide();
    }
    if(bruma) bruma.update(cast?.kind,cast && !cast.gesture.lowering && !dead?cast.gesture.sample():null,chest.rotation.x);
    if(coda) coda(cast?.key,codaPose,chest.rotation.x);
    if(vitra) vitra(lightPose?cast.key:reflecting?'Q':impulse?'E':null,lightPose,kit,chest.rotation.x,dead,duck);
    if(sandPose && toolRoot.visible) dune.pose(cast.key,sandPose,chest.rotation.x);
    if(weaving && toolRoot.visible) weave(cast.key,weaving,chest.rotation.x);
    if(energy || sliding) {
      if(energy) {
        toolRoot.matrix.copy(body.matrixWorld).invert().multiply(rig.matrixWorld);
        toolRoot.matrixWorldNeedsUpdate=true;
      }
      speare(sliding?'E':cast.key,energy || {age:dash.elapsed,raise:1,drop:0},null,lag,chest.rotation.x);
    }
    if(gesture) mythPose(gesture);
    if(bastion) alloyCoat(rig,dead?0:kit?.armor||0);
    if(alloy || (strike && !dead)) hammer(alloyAge(kit),strike);
    offset.updateMatrix();
    world.multiplyMatrices(spine.matrixWorld,offset.matrix);
    mount.matrixAutoUpdate=false;
    mount.matrix.multiplyMatrices(parentInv.copy(mount.parent.matrixWorld).invert(),world);
    mount.matrixWorldNeedsUpdate=true;
    if(name==='KnifeHold' && !dead && holdingWeapon && !sliding && mount.visible) {
      // Reverse the 0.59 s melee draw while holstering, including the fan fold.
      const dip=cast?.gesture.dip || motion.holsterDip;
      bladePose(dip?'KnifeDraw':active,dip ? .59*(1-dip) : motion.time||0,
        chest.rotation.x,onGround?floor.swing:0,duck,motion.slashSide);
    }
    if(name===swap.name) ak.place(at);
    const profile=magazines[weaponId];
    if(profile && name.endsWith('Reload')) {
      const weight=grasp(weaponId,at);
      if(weight>0) {
        // Fit the measured pad span on the actual skin. The weapon
        // driver's wrist can be several centimetres away on short arms.
        const [upper,fore,hand]=support,primary=!!profile.front;
        const gun=primary?rifle:pistol,mag=carriedMagazine(gun,weaponId,at);
        gun.updateWorldMatrix(true,false);
        const y=profile.index[1]-floorPlateSlide(profile,at);
        indexPad.getWorldPosition(indexTip);
        thumbPad.getWorldPosition(thumbTip);
        if(primary) {
          // Slide the index along the front edge so a short thumb can
          // oppose it on the side without passing through the box.
          const span=indexTip.distanceTo(thumbTip)*1000/vec.setFromMatrixScale(gun.matrixWorld).x;
          const across=MathUtils.clamp(.54*span-profile.width-8,-6,9);
          targetPad.set(across,y,profile.front[0]-8);
          targetThumb.set(-profile.width-8,y,profile.front[0]+48);
        } else {
          targetPad.set(149,y,-498);
          targetThumb.set(105,y,-464);
        }
        for(const pad of [targetPad,targetThumb]) {
          pad.multiplyScalar(.001).applyQuaternion(mag.quaternion).add(mag.position).applyMatrix4(gun.matrixWorld);
        }
        palmTurn.setFromUnitVectors(thumbTip.sub(indexTip).normalize(),targetThumb.sub(targetPad).normalize());
        hand.getWorldQuaternion(grip).premultiply(palmTurn);
        hand.getWorldPosition(goal).sub(indexTip).applyQuaternion(palmTurn).add(targetPad);
        fore.getWorldPosition(pole).sub(upper.getWorldPosition(vec));
        reachArm(upper,fore,hand,goal,pole,grip,weight);
      }
    }
  }
  const aim=new Quaternion();
  // Keep the close-up grip and the weapon's recoil tracks intact. Transfer
  // only the low-amplitude lateral and vertical travel of the agent's socket.
  const mountPosition=bindings.get('WeaponMount.position');
  const anchors=new Map();
  for(const [name,clip] of clips) {
    const track=clip.tracks.get(mountPosition);
    if(!track) continue;
    const mean=new Vector3();
    for(let i=0;i<16;i++) mean.add(vec.fromArray(track.evaluate(clip.duration*i/16)));
    anchors.set(name,mean.divideScalar(16));
  }
  function viewSway(hands,bob) {
    const anchor=anchors.get(move);
    if(!anchor) return;
    const sample=clips.get(move).tracks.get(mountPosition).evaluate(stepTime);
    vec.fromArray(sample).sub(anchor);
    const scale=move==='Hold'||move==='Crouch'?.46:.36*bob;
    hands.position.set(vec.x*scale,vec.y*scale,vec.z*scale*.45);
    floor.sway(hands.position,bob);
    if(myth) {
      if(preparing || flying) {
        const compress=preparing?Math.sin(Math.PI*leapTime/.33):0;
        const arc=Math.sin(Math.PI*MathUtils.clamp((leapTime-.33)/1.16,0,1));
        const settle=Math.sin(Math.PI*MathUtils.clamp((leapTime-1.49)/.26,0,1));
        hands.position.y+=.023*arc-.046*compress-.055*settle;
        hands.rotation.z-=.085*arc;
      }
    }
  }
  sample(clips.get('Hold'),0,legs);
  const floor=floorMotion(rig,root,hero,rotateJoint);
  const bladePose=knifeBody(rig,root,mount,hero,rotateJoint);
  pose(0,{slot:2});
  return {root,skeleton:skin.skeleton,viewSway,pose,travel,hit,reset,dispose(){
    for(const hand of hands) hand.visible=true;
    if(tools.length) mount.visible=true;
    mount.matrixAutoUpdate=true;mount.updateMatrix();
    warden?.hide();
    if(coda) coda.dispose();
    if(vitra) vitra.dispose();
    rose?.dispose();
    bruma?.hide();
    dune?.dispose();
    body.removeFromParent();skin.skeleton.dispose();
  }};
}
