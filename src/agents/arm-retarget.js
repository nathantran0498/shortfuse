import {visibleForPose} from '../core/weapon-visibility.js';
import {makeFanGrip} from '../weapons/war-fan.js';
import {rewindRack} from '../weapons/rewind-rack.js';
import {hatchetGrip} from '../weapons/hatchet-motion.js';
import {gripVolume} from './grip-volume.js';
import {gripContacts,thumbMotion} from './grip-contacts.js';
import {MathUtils,Bone,Group,Quaternion,Skeleton,SkinnedMesh,Vector3,Euler} from '../../vendor/three.module.min.js';

// The weapon mixer and the procedural casts supply wrist targets and joint
// angles. A replacement glove owns its bind, joint lengths and skin weights.
// All offsets below are rotations in local joint space, expressed in degrees.
function rotation([x=0,y=0,z=0]=[]) {
  const rad=Math.PI/180;
  return new Quaternion().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'));
}

// Fitted holds stay below this angle. Guard the animated transitions into
// and out of a grip, including the support hand carrying a magazine.
const fingerLimit=MathUtils.degToRad(80);
const minFingerW=Math.cos(fingerLimit/2);
function limitFingerRotation(joint) {
  const q=joint.quaternion;
  if(Math.abs(q.w)<minFingerW) q.rotateTowards(identity,q.angleTo(identity)-fingerLimit);
}

const forearmProfiles=new WeakMap();
export function usesArmRig(rig,hero) {
  const current=forearmProfiles.get(rig)?.active;
  return hero?current===hero:!!current;
}

// Short imports use a separate sleeve. Full-length arms bend at the elbow.
const axis=new Vector3(0,1,0);
const blades=new WeakMap();
function bladePivot(knife) {
  if(!blades.has(knife)) {
    knife.userData.stroke??=0;
    const pivot=new Group();
    knife.parent.add(pivot);pivot.add(knife);
    blades.set(knife,pivot);
  }
  return blades.get(knife);
}

class ArmPose extends Group {
  constructor(rig,source,side,fit,hero) {
    super();
    const bones=source.skeleton.bones;
    // A full sleeve has two additional skin joints driven by the elbow solve.
    const upper=source.skeleton.getBoneByName('upperSleeve'+side);
    const crease=source.skeleton.getBoneByName('elbowFold'+side);
    const driven=bones.filter(b=>b!==upper && b!==crease);
    const live=driven.map(b=>rig.getObjectByName(b.name));
    if(live.some(b=>!b?.isBone)) throw new Error('Thiếu khớp tay '+side);
    const joints=bones.map(b=>{
      const bone=new Bone();
      bone.name='Glove_'+b.name;
      bone.position.copy(b.position);
      return bone;
    });
    for(const [i,b] of bones.entries()) {
      const parent=joints[bones.indexOf(b.parent)]||this;
      parent.add(joints[i]);
    }
    const fore=driven.findIndex(b=>b.name==='forearm'+side);
    const wrist=driven.findIndex(b=>b.name==='wrist'+side);
    const volume=gripVolume(source.geometry);
    const glove=new SkinnedMesh(volume.geometry,source.material);
    glove.name=source.name;
    glove.bind(new Skeleton(joints,source.skeleton.boneInverses),source.bindMatrix);
    glove.frustumCulled=false;
    this.add(glove);
    const shift=new Vector3(...(fit.offset||[]));
    const point=new Vector3(),aim=new Quaternion();
    const driver=live[fore],hand=live[wrist];
    const knife=rig.getObjectByName('Dagger'),pistol=rig.getObjectByName('USP');
    const long=rig.getObjectByName('AK47');
    const pivot=side==='R' && knife?bladePivot(knife):null;
    const root=joints[bones.indexOf(driven[fore])],palm=joints[bones.indexOf(driven[wrist])];
    const sleeve=upper?joints[bones.indexOf(upper)]:driven[fore].getObjectByName('Sleeve'+side).clone();
    const fold=crease && joints[bones.indexOf(crease)];
    const seam=sleeve.position.clone();
    const presentation=rig.getObjectByName('Presentation');
    const elbow=new Vector3(),direction=new Vector3(),turn=new Quaternion();
    const anchor=new Vector3(side==='R'?.295:-.295,-.45,-.025);
    if(!upper) {
      root.add(driven[fore].getObjectByName('Cuff'+side).clone());
      this.add(sleeve);
    }
    const display=driven[fore].getObjectByName('WristProjector');
    if(display) {
      this.display=display.clone();
      root.add(this.display);
    }
    const target=new Vector3(side==='R'?.295:-.295,-.425,-.025);
    const roll=new Quaternion(),center=new Vector3();
    palm.add(joints[bones.findIndex(b=>b.name==='thumb01'+side)]);
    const shapeThumb=thumbMotion(palm,side);
    const thumb={};
    for(const mode of ['gun','rifle','knife','utility'])
      thumb[mode]=rotation(fit[mode]?.opposition??fit.gun?.opposition);
    const rotations=driven.map((bone,i)=>{
      const joint=joints[bones.indexOf(bone)];
      const name=bone.name.slice(0,-1);
      const poses={};
      for(const key of ['gun','knife','rifle','utility']) {
        poses[key]=rotation(fit[key]?.[name]??fit.gun?.[name]);
      }
      return {joint,driver:live[i],poses};
    });
    const digits=joints.filter(j=>/^Glove_(thumb|index|middle|ring|little)0[123]/.test(j.name));
    const gripBones=[...digits,...joints.filter(b=>b.name.endsWith('meta'+side))];
    const axeGrip=hatchetGrip(hero,side,gripBones,true);
    let fanGrip;
    const dialAxis=upper && side==='R' && new Vector3(hero==='Miro'?-.43:-.35,.83,-.42).normalize();
    const pressure={amount:0},sight=new Vector3(),lateral=new Vector3();
    const fitGrip=gripContacts(side,palm,pistol,long,knife,hero,rig,pressure);
    // These left gloves have a different palm plane from the animation rig.
    // Distribute its rotation at the wrist instead of folding the back of
    // the hand in half at the base of the metacarpals.
    const originalGrip=hero==='Myth'||hero==='Bastion';
    const alignPalm=side==='L' && !originalGrip;
    const palmTurn=alignPalm && rotation([0,0,-36]);
    const counter=alignPalm && palmTurn.clone().invert();
    const bridge=alignPalm && joints.filter(j=>j.parent===palm);
    const pivotPoint=alignPalm && palm.getObjectByName('Glove_indexmetaL').position;
    const palmOffset=alignPalm && pivotPoint.clone().sub(pivotPoint.clone().applyQuaternion(palmTurn));
    const rack=side==='L' && rewindRack(hero,pistol,root,palm,limitFingerRotation);
    const sample=()=>{
      // A one-handed cast may use the off hand while the weapon stays drawn.
      const mode=side==='L' && rig.userData.offHandGrip || (
        !visibleForPose(pistol)?'utility':knife.scale.x>.5?'knife':long.scale.x>.5?'rifle':'gun'
      );
      for(const {joint,driver,poses} of rotations)
        joint.quaternion.copy(driver.quaternion).multiply(poses[mode]);
      shapeThumb(thumb[mode]);
      // Solve from the wrist backwards, transferring axial twist to the
      // forearm before limiting wrist bend. Never scale or move a finger joint.
      center.copy(hand.position).applyQuaternion(driver.quaternion).add(driver.position);
      aim.multiplyQuaternions(driver.quaternion,palm.quaternion);
      const customMelee=mode==='knife' && (knife.userData.hatchet||knife.userData.keris||knife.userData.warFan);
      const shortGrip=mode==='knife' && side==='R' && (knife.userData.keris||knife.userData.warFan);
      const grasp=customMelee?(side==='R'?1:knife.userData.support||0):0;
      const braced=customMelee?0:fitGrip(mode,center,aim);
      const holding=mode==='gun'||mode==='rifle'?pressure.amount:0;
      volume.apply(mode,holding,mode==='rifle'?long.userData.weaponId:pistol?.userData.weaponId);
      // Keep the elbow on its own side while the wrist rolls the pistol outward.
      const inspect=side==='R' && mode==='gun'?presentation.userData.inspect:0;
      if(alignPalm && (mode!=='utility'||hero==='Warden'||hero==='Bruma'||hero==='Vitra')) {
        center.add(point.copy(palmOffset).applyQuaternion(aim));
        aim.multiply(palmTurn);
        for(const joint of bridge) joint.quaternion.premultiply(counter);
      }
      // The off hand tucks behind the cutting plane before the blade crosses it.
      const stroke=mode==='knife' && !customMelee?knife.userData.stroke:0;
      const ease=MathUtils.smoothstep;
      if(stroke>0 && side==='L')
        center.lerp(point.set(-.32,-.34,-.19),ease(stroke,.025,.155)-ease(stroke,.29,.44));
      if(customMelee && side==='L' && knife.userData.withdraw)
        center.lerp(point.set(-.43,-.43,-.235),knife.userData.withdraw);
      if(grasp) {
        const contact=knife.userData.warFan?(fanGrip??=makeFanGrip(hero,gripBones,true)).follow(knife.userData.fanSpread??1):axeGrip;
        const reach=contact.reach(grasp);
        center.lerp(contact.target(point,grasp).applyQuaternion(knife.quaternion).add(knife.position),reach);
        aim.slerp(turn.multiplyQuaternions(knife.quaternion,contact.wrist),reach);
        contact.close(grasp);
      }
      // The magazine solve can fold the support hand well past the
      // imported glove's range, even when both end poses are valid.
      for(const joint of digits) limitFingerRotation(joint);
      palm.quaternion.copy(driver.quaternion).invert().multiply(aim);
      roll.set(0,palm.quaternion.y,0,palm.quaternion.w).normalize();
      palm.quaternion.premultiply(roll.invert());
      const bend=palm.quaternion.angleTo(identity);
      const limit=pivot && mode==='knife'?.56:fit.flexion;
      if(bend>limit) palm.quaternion.slerp(identity,1-limit/bend);
      if(pivot && mode==='knife' && !customMelee) {
        // Rotate blade and hand around the same pivot through the slash.
        root.quaternion.copy(driver.quaternion).multiply(roll.invert());
        pivot.quaternion.multiplyQuaternions(root.quaternion,palm.quaternion).multiply(inverse.copy(aim).invert());
        // Rotate the hand and blade as one rigid unit. Aim the thrust
        // along the view axis before extension, reversing it on recovery.
        if(stroke<0) {
          const extend=ease(-stroke,.105,.27)-ease(-stroke,.362,.616);
          point.set(0,1,0).applyQuaternion(knife.quaternion).applyQuaternion(pivot.quaternion);
          direction.set(.085,.105,-1).normalize();
          turn.setFromUnitVectors(point,direction);
          // Roll the edge over during the wind-up so the elbow stays
          // below the hand instead of crossing the centre of the view.
          turn.premultiply(roll.setFromAxisAngle(direction,2.14)).slerp(identity,1-extend);
          root.quaternion.premultiply(turn);
          pivot.quaternion.premultiply(turn);
        }
        pivot.position.copy(center).sub(point.copy(center).applyQuaternion(pivot.quaternion));
        if(stroke) {
          if(stroke<0) point.set(-.031,-.067,.048).multiplyScalar(ease(-stroke,.12,.30)-ease(-stroke,.35,.57));
          else point.set(.061,-.009,-.027).multiplyScalar(ease(stroke,.065,.14)-ease(stroke,.15,.26));
          pivot.position.add(point);
          center.add(point);
        }
      } else {
        if(pivot) {pivot.quaternion.identity();pivot.position.set(0,0,0);}
        root.quaternion.copy(aim).multiply(inverse.copy(palm.quaternion).invert());
      }
      root.position.copy(center).add(point.copy(shift).applyQuaternion(aim))
        .sub(point.copy(palm.position).applyQuaternion(root.quaternion));
      // Apply the slide grip before aiming the elbow and joining the sleeve.
      if(rack && mode==='gun') {
        rack();
        center.copy(palm.position).applyQuaternion(root.quaternion).add(root.position);
      }
      const dialTime=upper && mode==='rifle' && long.userData.orrery && presentation.userData.inspectTime;
      const show=dialTime ? ease(dialTime,.04,.48)-ease(dialTime,3.37,3.81) : 0;
      if(upper || braced || inspect) {
        // Keep the forearm on the shoulder-to-grip line while supporting
        // a primary. Blend back to the authored elbow on release. The
        // counter-rotation preserves every contact in weapon space.
        target.copy(anchor).sub(presentation.position).applyQuaternion(inverse.copy(presentation.quaternion).invert());
        if(show && side==='L' && hero==='Bruma') target.y-=.075*show;
        if(shortGrip)target.x+=knife.userData.warFan?.083:.155;
        if(shortGrip && knife.userData.warFan)
          target.y-=.327*MathUtils.smoothstep(-center.z,.44,.625);
        // At full knife extension the elbow should drop toward the ribs.
        // Keep the end of a long sleeve below the near edge of the view.
        if(upper && side==='L' && mode==='gun' && hero==='Miro')
          target.y-=.09*MathUtils.smoothstep(-center.z,.29,.46);
        if(upper && mode==='knife' && !shortGrip && (side==='R'||grasp))
          target.y-=.46*MathUtils.smoothstep(-center.z,.44,.63);
        elbow.copy(root.position).applyMatrix4(presentation.matrix);
        const lift=MathUtils.clamp((elbow.y-.58*elbow.z+.045)/.17,0,1);
        const swing=shortGrip?1:Math.max(braced||0,inspect||0,upper ? .64*lift*lift*(3-2*lift) : 0);
        if(swing>0) {
          point.copy(palm.position).applyQuaternion(root.quaternion).normalize();
          direction.copy(center).sub(target).normalize();
          if(shortGrip && !knife.userData.warFan) {
            // The hooked end needs clearance on the return from a diagonal cut.
            direction.applyQuaternion(inverse.copy(knife.quaternion).invert());
            direction.x=Math.min(direction.x,-.12);
            direction.z=Math.min(direction.z,.06);
            direction.normalize().applyQuaternion(knife.quaternion);
          }
          turn.setFromUnitVectors(point,direction).slerp(identity,1-swing);
          aim.multiplyQuaternions(root.quaternion,palm.quaternion);
          root.quaternion.premultiply(turn);
          palm.quaternion.copy(root.quaternion).invert().multiply(aim);
          root.position.copy(center).sub(point.copy(palm.position).applyQuaternion(root.quaternion));
        }
      }
      if(holding) {
        // Open the elbow in proportion to the individual wrist bend. The
        // supporting arm of a rifle stays nearly collinear with the shoulder.
        // Rotate around the wrist, preserving the complete hand transform.
        const bracing=side==='L' && mode==='rifle';
        const share=bracing?.023:side==='L'?.215:.16;
        aim.multiplyQuaternions(root.quaternion,palm.quaternion);
        point.copy(palm.position).normalize().applyQuaternion(root.quaternion);
        direction.copy(axis).applyQuaternion(aim);
        // Remove the component that would point the forearm into the
        // lens, then ease the elbow out a little more on foreshortened arms.
        sight.copy(presentation.position).applyQuaternion(inverse.copy(presentation.quaternion).invert())
          .add(center).addScaledVector(point,-.5*palm.position.length()).normalize();
        const along=sight.dot(point);
        lateral.copy(sight).addScaledVector(point,-along).normalize();
        direction.sub(point).multiplyScalar(share);
        const depth=direction.dot(lateral);
        if(depth*along>0 || Math.abs(along)<.08) direction.addScaledVector(lateral,-depth);
        direction.addScaledVector(lateral,-along*(bracing?.018:.078));
        direction.add(point).normalize();
        // The Orrery dial opens on the right side of the stock. Keep the
        // elbow outside its rim while turning the rifle, without sliding the
        // trigger hand. Miro's wider cuff also needs space on the Luna reload.
        if(upper && side==='R' && mode==='rifle' && long.userData.orrery) {
          const mag=long.userData.magTime;
          const reload=hero==='Miro' && long.userData.weaponId==='m700'
            ? ease(mag,0,.3)-ease(mag,1.86,1.94) : 0;
          if(show || reload) {
            direction.applyQuaternion(inverse.copy(long.quaternion).invert());
            if(show) {
              // Tuck the elbow under the stock. Keeping it behind the stock
              // exposes the cut end of the sleeve as the dial fills the view.
              target.y-=.52*show;
              direction.lerp(dialAxis,show);
            }
            if(reload) direction.x+=Math.min(0,-.7*Math.hypot(direction.y,direction.z)-direction.x)*reload;
            direction.normalize().applyQuaternion(long.quaternion);
          }
        }
        turn.setFromUnitVectors(point,direction);
        // A short upper arm amplifies a small change at the wrist. Bound
        // the elbow angle using the available shoulder-to-wrist reach.
        if(bracing) {
          const reach=Math.max(.001,center.distanceTo(target));
          const limit=.021*Math.max(0,1-palm.position.length()/reach);
          const change=turn.angleTo(identity);
          if(change>limit) turn.slerp(identity,1-limit/change);
        }
        turn.slerp(identity,1-holding);
        root.quaternion.premultiply(turn);
        palm.quaternion.copy(root.quaternion).invert().multiply(aim);
        root.position.copy(center).sub(point.copy(palm.position).applyQuaternion(root.quaternion));
      }
      const fixedGrip=grasp>0;
      if(fixedGrip || stroke || mode==='gun' && pistol.userData.weaponId || mode==='rifle' && long.userData.weaponId) {
        // The support solve can add bend after the initial wrist limit.
        // Transfer the excess to the elbow without moving any contact.
        const flex=palm.quaternion.angleTo(identity);
        const cap=fixedGrip && knife.userData.warFan ? limit : (fixedGrip || stroke && pivot) ? .78 : 1.18;
        if(flex>cap) {
          center.copy(palm.position).applyQuaternion(root.quaternion).add(root.position);
          aim.multiplyQuaternions(root.quaternion,palm.quaternion);
          const q=palm.quaternion;
          roll.set(0,q.y,0,q.w).normalize();
          roll.slerp(identity,1-ease(flex,cap,cap+.26));
          q.premultiply(roll.invert());
          const bend=q.angleTo(identity);
          if(bend>cap) q.slerp(identity,1-cap/bend);
          root.quaternion.copy(aim).multiply(inverse.copy(palm.quaternion).invert());
          root.position.copy(center).sub(point.copy(palm.position).applyQuaternion(root.quaternion));
        }
      }
      if(upper) {
        // Once the wrist has straightened, aim the far end of the sleeve
        // below the camera on the cross-body swing and the extended stab.
        if(fixedGrip && !knife.userData.warFan && side==='R') {
          target.y-=.46*ease(-center.z,.37,.54);
        }
        point.copy(root.position).sub(target).normalize().applyQuaternion(inverse.copy(root.quaternion).invert());
        sleeve.quaternion.setFromUnitVectors(axis,point);
        fold.quaternion.identity().slerp(sleeve.quaternion,.5);
        return;
      }
      sleeve.position.copy(seam).applyQuaternion(root.quaternion).add(root.position);
      target.x=anchor.x;
      target.y=Math.min(-.425,sleeve.position.y-.19);
      target.z=Math.max(-.025,sleeve.position.z+.12);
      direction.copy(target).sub(sleeve.position).normalize();
      if(braced) direction.lerp(point.copy(axis).applyQuaternion(root.quaternion).negate(),braced).normalize();
      sleeve.quaternion.setFromUnitVectors(axis,direction);
    };
    this.sample=sample;
  }
  updateMatrix() {
    if(this.visible) this.sample();
    super.updateMatrix();
  }
}
const identity=new Quaternion(),inverse=new Quaternion();

// The same grip library works on both the player and the spectator rig.
export function showArmRig(rig,hero,asset,profile) {
  let view=forearmProfiles.get(rig);
  if(!view && (!profile || !asset?.scene)) return false;
  if(!view) {
    view={arms:new Map(),base:['HandR','HandL'].map(name=>rig.getObjectByName(name))};
    forearmProfiles.set(rig,view);
  }
  if(profile && !view.arms.has(hero) && asset?.scene) {
    const pair=['R','L'].map(side=>{
      const skin=asset.scene.getObjectByName(profile.name+side);
      const pose=new ArmPose(rig,skin,side,profile[side],hero);
      rig.getObjectByName('forearm'+side).parent.add(pose);
      return pose;
    });
    view.arms.set(hero,pair);
  }
  view.active=view.arms.has(hero)?hero:null;
  if(!view.active) {
    const pivot=blades.get(rig.getObjectByName('Dagger'));
    if(pivot) {pivot.quaternion.identity();pivot.position.set(0,0,0);}
  }
  for(const original of view.base) original.visible=!view.active;
  for(const [name,pair] of view.arms) for(const arm of pair) {
    arm.visible=name===hero;
    if(arm.display) arm.display.name=arm.visible?'WristProjector':'ParkedDisplay';
  }
  return !!view.active;
}

// The practice range can cycle through the whole roster on one rig.
// Return detached arms to the caller for disposal with their source GLB.
export function detachInactiveArms(rig){
  const view=forearmProfiles.get(rig),removed=[];
  if(view)for(const [hero,pair] of view.arms){
    if(hero===view.active)continue;
    for(const arm of pair)removed.push(arm.removeFromParent());
    view.arms.delete(hero);
  }
  return removed;
}
