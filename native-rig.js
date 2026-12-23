import {Group,Matrix4,Quaternion,Vector3,MathUtils} from './vendor/three.module.min.js';
import {cloneRig} from './scout.js?v=vitra78';
import {weaponClip} from './hand-motion.js?v=charge1';
import {duration as effects} from './status-effects.js?v=vitra78';

const skillClips={
  Scout:{Q:'Q_Satchel',C:'C_Drone',E:'E_Trap',X:'X_Laser'},
  Vitra:{Q:'Q_Reflect',C:'C_Prism',E:'E_Return',X:'X_Wave'},
  Coda:{Q:'Q_Footsteps',C:'C_Interrupter',E:'E_Sensor',X:'X_Aftershock'},
  Suture:{Q:'Q_Warp',C:'C_Rift',E:'E_Tether',X:'X_Echo'},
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
  // particles and echo crystal move independently of their handle.
  if(hero==='Suture'||hero==='Dune') {
    for(const clip of asset.animations) for(const track of clip.tracks) {
      if(!track.name.startsWith('Gadget_') || bindings.has(track.name)) continue;
      const [name,key]=track.name.split('.');
      bind(toolRoot.getObjectByName(name),key);
    }
  }
  // The concentric rings rotate independently of the throwing wrist.
  const bands=hero==='Speare'?tools.map(tool=>tool.children[0].children[0]):[];
  for(const ring of bands) bind(ring,'quaternion');
  const clips=new Map();
  for(const clip of asset.animations) {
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
  let cycle=0,idle=0,caseAge=0,air=0,landing=0,prior,blend=1,prevDuck=0;
  let previousCalm=0,spraying=false;
  const myth=hero==='Myth',bastion=hero==='Bastion';
  let brace=0;
  let preparing=false,flying=false,wasPowered=false,powerAge=1,leapTime=0;
  let move='Hold',stepTime=0,impact,age=0;
  function reset() {
    previousCalm=0;spraying=false;brace=0;
    preparing=flying=wasPowered=false;powerAge=1;leapTime=0;
    prior=impact=null;
    age=air=landing=caseAge=idle=cycle=prevDuck=0;
    move='Hold';stepTime=0;
  }
  function travel(dt,speed,duck,dir) {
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
  function pose(dt,motion,duck=0,height=0,cast=null,plant=0,calm=0,dash=null,kit=null) {
    const {slot,active,weaponId}=motion;
    const dead=impact?.startsWith('Death');
    const low=duck>0 && duck<1;
    const onGround=!height && !dead;
    let gait=move,t=stepTime;
    // Phi Bộ has its own anticipation and one-knee tuck. Use actual lift
    // and touchdown, including low ceilings, quicksand and raised platforms.
    if(myth) {
      powerAge=kit?.boost && !wasPowered?0:powerAge+dt;
      wasPowered=!!kit?.boost;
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
    } else if(low && (move==='Hold'||move==='Crouch')) {
      const down=duck>=prevDuck;
      gait=down?'CrouchDown':'StandUp';t=.46*(down?duck:1-duck);
    }
    prevDuck=duck;
    let name=gait,at=t,holdTime=0;
    if(slot===1 && clips.has('AK'+gait)) name='AK'+gait;
    if(slot===3 || (slot===1 && !name.startsWith('AK'))) {
      name=slot===3?(gait==='Run'?'KnifeRun':'KnifeHold'):'AKHold';
      at=idle%clips.get(name).duration;
    }
    caseAge=slot===4?caseAge+dt:0;
    if(active && !motion.lowering && !active.endsWith('Hold')) {
      name=weaponClip(active,weaponId);at=motion.time;
    }
    if(slot===4) {name=plant?'CasePlant':'CaseDraw';at=plant||caseAge;}
    if(cast && !cast.gesture.lowering) {
      name=skill[cast.key];
      const state=cast.gesture.sample();
      // Hold the ready pose indefinitely, then sync the release to the
      // simulation clock even if the button was pressed during equip.
      const duration=clips.get(name).duration;
      const commit=(Math.ceil(.51*Math.ceil(duration*60))-1)*duration/Math.ceil(duration*60);
      if(hero==='Suture'||hero==='Dune') holdTime=Math.max(0,state.age-commit-Math.max(0,state.windTime));
      at=state.windTime>=0?commit+state.windTime:Math.min(state.age,commit);
      if(hero==='Vitra' && cast.key==='X' && state.windTime>=0)
        at=commit+(duration-commit)*Math.min(1,state.windTime/effects.channel);
    }
    // An instant cast cannot block gunplay or resume halfway through a spray.
    if(hero==='Amore') {
      if(calm>previousCalm) spraying=true;
      previousCalm=calm;
      const sprayTime=effects.calm-calm;
      if(dead || cast || slot===4 || motion.lowering || (active && !active.endsWith('Hold')) ||
         sprayTime>=clips.get(skill.Q).duration) spraying=false;
      if(spraying) {name=skill.Q;at=sprayTime;}
    }
    const sliding=hero==='Speare' && !!dash && !dead;
    if(sliding) {
      name=skill.E;at=dash.elapsed;
    }
    // Instant buffs leave the trigger and reload animation available.
    let impulse;
    if(myth && !dead && !leaping && !cast && !duck && slot!==4 && (!active || active.endsWith('Hold'))) {
      const sprint=effects.haste-(kit?.haste||0);
      if(powerAge<clips.get(skill.X).duration) impulse=[skill.X,powerAge];
      else if(sprint<clips.get(skill.Q).duration) impulse=[skill.Q,sprint];
      if(impulse && slot===2) [name,at]=impulse;
    }
    if(hero==='Vitra' && !dead && !cast && !motion.lowering && slot!==4 && (!active || active.endsWith('Hold'))) {
      const key=kit?.lightKey,elapsed=kit?.lightAge;
      if(key && elapsed<clips.get(skill[key]).duration) impulse=[skill[key],elapsed];
    }
    if(bastion) {
      // Alloy armor is instant. Brace the shoulders without taking away
      // the weapon, or interrupting the trigger, a reload or a deployment.
      const elapsed=effects.armor-(kit?.armor||0);
      const duration=clips.get(skill.Q).duration;
      const ready=!dead && !cast && !height && !motion.lowering && slot!==4 &&
        (!active || active.endsWith('Hold')) && elapsed>=0 && elapsed<duration;
      brace=ready?Math.sin(Math.PI*elapsed/duration)**2:0;
      if(ready) {
        impulse=[skill.Q,elapsed];
        if(slot===2) [name,at]=impulse;
      }
    }
    if(dead) {name=impact;at=age;}
    const clip=clips.get(name);
    sample(clip,at,channels);
    if(holdTime && !dead) {
      // Keep the orb and crystal spinning even when waiting for the click.
      if(hero==='Dune') {
        const device=toolRoot.getObjectByName('Gadget_'+cast.key);
        if(cast.key!=='C') {
          for(const band of device.children) {
            if(band.userData.sandBand) band.rotation.z+=holdTime;
          }
        }
      } else if(name===skill.Q) {
        const orb=toolRoot.getObjectByName('Gadget_Q');
        for(let i=1;i<=3;i++) orb.children[i].rotation.y+=holdTime*i;
      } else if(name===skill.X) toolRoot.getObjectByName('Gadget_X').children.at(-1).rotation.y+=3*holdTime;
    }
    if(dead || sliding) socket.scale.setScalar(1);
    // Preserve the upper clip's exact hand-to-socket relationship when
    // layering ducking, strafing, aiming or a flinch underneath it.
    spine.updateWorldMatrix(true,false);socket.updateWorldMatrix(true,false);
    relative.copy(spine.matrixWorld).invert().multiply(socket.matrixWorld);
    relative.decompose(offset.position,offset.quaternion,offset.scale);
    if(tools.length) {
      if(hero==='Speare') {
        // Bank toward the current dash direction in the actor's local frame.
        // The movement system owns translation, including wall stops.
        const side=sliding?dash.x*Math.cos(rig.rotation.y)-dash.z*Math.sin(rig.rotation.y):0;
        body.rotation.z=sliding?-.24*side*Math.sin(Math.PI*at/clip.duration):0;
      }
      toolRoot.visible=!sliding && !(bastion && name===skill.Q) && (myth?name===skill.C:deviceClips.has(name));
      mount.visible=!sliding && !toolRoot.visible;
      if(toolRoot.visible) {
        // Keep devices in the hands when ducking, looking up or flinching.
        toolOffset.copy(spine.matrixWorld).invert().multiply(rack.matrixWorld);
        for(const tool of tools) tool.visible=tool.name===hero+'_'+name[0] && tool.scale.x>.001;
      }
    }
    if(!dead && !sliding) {
      if(name!==gait && name!=='AK'+gait && !(hero==='Suture' && name===skill.X && gait==='Hold' && !duck)) {
        const base=clips.get(gait);
        sample(base,t,legs);
        if(duck) {
          const w=.58*duck;
          sample(base,t,bends,w);
        }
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
      // Pitch in actor space. The waist is a child of the rotated Tripo hip.
      waist.parent.getWorldQuaternion(temp).invert().multiply(rig.getWorldQuaternion(aim));
      const axis=vec.copy(up).applyQuaternion(temp);
      waist.quaternion.premultiply(aim.setFromAxisAngle(axis,chest.rotation.x));
    }
    age+=dt;
    const state=name+'-'+gait;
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
    for(const b of channels) b.previous.copy(b.value);
    saved.position.copy(offset.position);saved.quaternion.copy(offset.quaternion);saved.scale.copy(offset.scale);
    spine.updateWorldMatrix(true,false);mount.parent.updateWorldMatrix(true,false);
    if(tools.length && toolRoot.visible) {
      toolRoot.matrix.copy(body.matrixWorld).invert().multiply(spine.matrixWorld).multiply(toolOffset);
      toolRoot.matrixWorldNeedsUpdate=true;
    }
    offset.updateMatrix();
    world.multiplyMatrices(spine.matrixWorld,offset.matrix);
    mount.matrixAutoUpdate=false;
    mount.matrix.multiplyMatrices(parentInv.copy(mount.parent.matrixWorld).invert(),world);
    mount.matrixWorldNeedsUpdate=true;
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
    if(brace) {
      hands.position.y-=.032*brace;
      hands.position.z+=.046*brace;
      hands.rotation.z-=.09*brace;
    }
    if(myth) {
      const pulse=Math.sin(Math.PI*Math.min(1,powerAge/clips.get(skill.X).duration));
      hands.rotation.z-=.22*pulse;
      hands.position.x-=.032*pulse;
      if(preparing || flying) {
        const compress=preparing?Math.sin(Math.PI*leapTime/.33):0;
        const arc=Math.sin(Math.PI*MathUtils.clamp((leapTime-.33)/1.16,0,1));
        const settle=Math.sin(Math.PI*MathUtils.clamp((leapTime-1.49)/.26,0,1));
        hands.position.y+=.023*arc-.046*compress-.055*settle;
        hands.rotation.z-=.085*arc;
      }
    }
  }
  pose(0,{slot:2});
  return {root,skeleton:skin.skeleton,viewSway,pose,travel,hit,reset,dispose(){
    for(const hand of hands) hand.visible=true;
    if(tools.length) mount.visible=true;
    mount.matrixAutoUpdate=true;mount.updateMatrix();
    body.removeFromParent();skin.skeleton.dispose();
  }};
}
