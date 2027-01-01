import {weaponGrips} from '../weapons/weapon-grips.js';
import {deviceGrips} from './device-grips.js';
import {deviceContact} from './device-contact.js';
import {supportPoses,magazinePoses} from '../weapons/support-poses.js';
import {pistolPoses} from '../weapons/pistol-poses.js';
import {magazines,grasp,carriedMagazine,floorPlateSlide} from '../weapons/magazine-motion.js';
import {MathUtils,Quaternion,Vector3} from '../../vendor/three.module.min.js';

// Millimetres in AK47/USP space. Centreline of the pad, not the end of
// the nail. Height/half width are sampled at each finger on the fore-end.
const rails={
  ak:  {z:-312,floor:[59,56,55,57],side:[28,29,30,29]},
  mp5: {z:-300,floor:[65,59,56,55],side:[26,29,31,32]},
  acr: {z:-312,floor:[48,48,48,48],side:[35,36,36,35]},
  m1a: {z:-312,floor:[56,54,52,50],side:[29,29,29,28]},
  m700:{z:-312,floor:[56,54,52,50],side:[29,29,29,28]}
};
const digits=['index','middle','ring','little','thumb'];
// Reference wrist rotations and positions in weapon space at full grip.
// Apply the fit as a relative offset as the wrist approaches the grip.
const trigger=new Quaternion(-.6501,.0937,.0813,.7496).normalize();
const cradle=new Quaternion(-.7579,-.3444,.1816,.5234).normalize();
const brace=new Quaternion(-.6467,.1019,.0878,.7508).normalize();
const neutral={
  knife:{R:[48,-3,93]},
  rifle:{L:[-61,56,-211],R:[48,-3,93]},
  gun:{L:[99,-183,-404],R:[178,-166,-392]}
};
const xAxis=new Vector3(1,0,0),yAxis=new Vector3(0,1,0),identity=new Quaternion();
const v=()=>new Vector3(),q=()=>new Quaternion();

// Opposition belongs to the thumb metacarpal. Its root stays attached
// to the palm. Only the proximal and distal phalanges curl beyond it.
// When relaxing an authored cast, aim back down the original pad direction.
export function thumbMotion(palm,side) {
  const [base,mid,end]=[1,2,3].map(i=>palm.getObjectByName('Glove_thumb0'+i+side));
  const before=v(),after=v(),swing=q();
  const direction=out=>out.set(0,.022,0).applyQuaternion(end.quaternion).add(end.position)
    .applyQuaternion(mid.quaternion).add(mid.position).normalize();
  function soften(joint,max) {
    const angle=joint.quaternion.angleTo(identity);
    if(angle>0) joint.quaternion.slerp(identity,1-Math.min(.78,max/angle));
  }
  return opposition=>{
    base.quaternion.premultiply(opposition);
    direction(before);
    soften(mid,.74);
    soften(end,.41);
    base.quaternion.multiply(swing.setFromUnitVectors(direction(after),before));
  };
}

// Solve the first two phalanges in the curl plane with a specified
// direction for the last one. Retain the authored twist around each bone.
function finger(chain,isThumb) {
  const [,mid,end]=chain;
  const a=mid.position.length(),b=end.position.length();
  const axes=[mid.position.clone().normalize(),end.position.clone().normalize(),yAxis];
  const ray=v(),bend=v(),last=v(),first=v(),second=v(),local=v(),axis=v();
  const parent=q(),delta=q();
  function orient(rotation,weight) {
    parent.copy(rotation);
    for(let i=0;i<3;i++) {
      const joint=chain[i],target=i===0?first:i===1?second:last;
      local.copy(target).normalize().applyQuaternion(delta.copy(parent).invert());
      axis.copy(axes[i]).applyQuaternion(joint.quaternion);
      delta.setFromUnitVectors(axis,local).multiply(joint.quaternion);
      parent.multiply(delta);
      joint.quaternion.slerp(delta,weight);
    }
  }
  if(isThumb) return (origin,rotation,weight,x,y,mcp,ip,px,py,pz)=>{
    // Slide the contact along the grip to match the glove's reach.
    // Keep MCP and IP flexion in one plane.
    const along=a+b*Math.cos(mcp)+.016*Math.cos(mcp+ip);
    const across=b*Math.sin(mcp)+.016*Math.sin(mcp+ip);
    ray.set(x*.001-origin.x,y*.001-origin.y,0);
    ray.z=-Math.sqrt(Math.max(.000025,along*along+across*across-ray.lengthSq()));
    ray.normalize();
    bend.set(px,py,pz).addScaledVector(ray,-bend.dot(ray)).normalize();
    const angle=Math.atan2(across,along);
    first.copy(ray).multiplyScalar(Math.cos(angle)).addScaledVector(bend,Math.sin(angle));
    second.copy(ray).multiplyScalar(Math.cos(angle-mcp)).addScaledVector(bend,Math.sin(angle-mcp));
    last.copy(ray).multiplyScalar(Math.cos(angle-mcp-ip)).addScaledVector(bend,Math.sin(angle-mcp-ip));
    orient(rotation,weight);
  };
  return (origin,rotation,weight,x,y,z,dx,dy,dz,px,py,pz)=>{
    last.set(dx,dy,dz).normalize();
    ray.set(x,y,z).multiplyScalar(.001).sub(origin).addScaledVector(last,-.016);
    const d=MathUtils.clamp(ray.length(),Math.abs(a-b)+.0001,a+b-.0001);
    ray.normalize();
    bend.set(px,py,pz).addScaledVector(ray,-bend.dot(ray)).normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    first.copy(ray).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    second.copy(ray).multiplyScalar(d).sub(first);
    orient(rotation,weight);
  };
}

// Fit knuckle and pad surfaces to the frame, including the trigger guard.
// Decode once per glove. Only the wrist moves, finger lengths stay fixed.
function fittedGrip(poses,side,palm,pistol) {
  if(!poses) return;
  const joints=digits.flatMap(name=>[1,2,3].map(i=>palm.getObjectByName('Glove_'+name+'0'+i+side)));
  const axis=v(),result={},curl=q();
  const trigger=side==='R' && pistol?.getObjectByName('Trigger');
  function rotation(values,i) {
    axis.fromArray(values,3+i*3);
    const angle=axis.length()*.001;
    return q().setFromAxisAngle(axis.normalize(),angle);
  }
  for(const [id,values] of Object.entries(poses)) {
    const shift=v().fromArray(values).multiplyScalar(.001),pose=rotation(values,0);
    const angles=joints.map((_,i)=>rotation(values,i+1));
    const pulled=trigger && [16,17,18].map(i=>rotation(values,i));
    result[id]={shift,pose,apply(weight){
      // The Fire clip rotates the trigger about X by 0.33 radians.
      const t=trigger?MathUtils.clamp(-trigger.rotation.x/.33,0,1):0;
      for(let i=0;i<joints.length;i++) {
        const angle=t && i<3?curl.slerpQuaternions(angles[i],pulled[i],t):angles[i];
        joints[i].quaternion.slerp(angle,weight);
      }
    }};
  }
  return result;
}

// Clearance over the raised porcelain magazine trim, in local degrees.
const trimLift={Scout:1,Bastion:.5,Myth:.5,Suture:1};
export function gripContacts(side,palm,pistol,long,knife,hero,rig,pressure) {
  const left=side==='L';
  const hand=fittedGrip(pistolPoses[hero+side],side,palm,pistol);
  const support=fittedGrip(left?supportPoses[hero]:weaponGrips[hero],side,palm);
  const carried=left && fittedGrip(magazinePoses[hero],side,palm);
  const devices=fittedGrip(deviceGrips[hero+side],side,palm);
  // The viewer owns its own mixer, separate from the gameplay controller.
  for(const gun of [long,pistol]) if(gun) gun.userData.magTime??=0;
  if(pistol) pistol.userData.drawTime??=0;
  if(long) long.userData.drawTime??=0;
  const bolt=!left && long?.getObjectByName('BoltTravel');
  // Lateral clearance in mm at full lift, measured on each glove against
  // the M700 knob. Use the same contact for draw, cycling and reload.
  const clearance=bolt && {Scout:23,Bastion:22.3,Myth:16.3,Miro:17.5,Suture:15.7,Speare:9.8,
    Bruma:16.2,Dune:17.7,Amore:17.2,Vitra:8.3,Coda:13,Warden:29.7}[hero];
  const carrier=!left && long?.getObjectByName('AKCarrier');
  const carrierClearance=carrier && {Scout:36.1,Bastion:35.2,Myth:29.4,Miro:30.9,Suture:32.5,Speare:28.7,
    Bruma:31.2,Dune:32.6,Amore:35.2,Vitra:25.7,Coda:30.7,Warden:44.8}[hero];
  const handle=left && long?.getObjectByName('LeftCharge');
  // Distance from the magazine grip to the front face of the handle (mm).
  const pullOffset={Scout:197.2,Bastion:193,Myth:194.4,Miro:195.6,Suture:193.6,Speare:196.8,
    Bruma:194.7,Dune:195.1,Amore:194.5,Vitra:192.4,Coda:197,Warden:196.5}[hero];
  const fingers=digits.map(name=>{
    const chain=[1,2,3].map(i=>palm.getObjectByName('Glove_'+name+'0'+i+side));
    const parent=chain[0].parent;
    return {parent,base:chain[0],solve:finger(chain,name==='thumb'),origin:v(),rotation:q()};
  });
  const inverse=q(),pose=q(),turn=q(),shift=v(),spread=v(),rest=v(),target=v();
  // The short original pinky cannot reach the magazine corner while
  // the wrist rolls from the belt. Keep its middle joint on the flexion
  // side of the hinge rather than flipping at the IK singularity.
  const pinky=left && hero==='Bastion' && palm.getObjectByName('Glove_little02L');
  const tucked=q().set(0,-.09,-.56,.82).normalize();
  const magFrame=q(),magPoint=v();
  function knuckles() {
    for(const f of fingers) {
      f.origin.copy(f.base.position);
      if(f.parent!==palm) f.origin.applyQuaternion(f.parent.quaternion).add(f.parent.position);
      f.origin.applyQuaternion(pose);
    }
  }
  function holdMagazine(gun,id,t,center,aim) {
    const spec=magazines[id],rifle=!!spec.front;
    // The new pistol magazine must already be seated in the palm when the
    // spare appears. Reach for it while the spent magazine falls clear.
    const weight=!rifle && t<.79?MathUtils.smoothstep(t,.41,.57):grasp(id,t);
    if(!weight) return;
    // Follow the carried socket, even during the AK sweep when both
    // magazines are visible. The sockets are children of the weapon.
    const mag=carriedMagazine(gun,id,t);
    magFrame.multiplyQuaternions(gun.quaternion,mag.quaternion);
    magPoint.copy(mag.position).applyQuaternion(gun.quaternion).add(gun.position);
    const slide=floorPlateSlide(spec,t);
    const grip=carried?.[id] ?? (rifle?null:carried?.pistol);
    if(grip) {
      // The whole hand follows the socket. This avoids forcing longer
      // fingers to reach the same narrow line on every magazine.
      shift.copy(grip.shift);
      // Seat the index on the shorter magazine from pickup to insertion.
      // The end of the travel remains on the same floor plate.
      const start=hero==='Warden'||hero==='Bruma'?0:10;
      const end=hero==='Scout'?19.4:17;
      shift.y-=.001*(grip===carried.pistol?start+(end-start)*slide/22:slide);
      if(hero==='Scout' && grip===carried.pistol) shift.x-=.0007*slide/22;
      center.lerp(shift.applyQuaternion(magFrame).add(magPoint),weight);
      aim.slerp(turn.multiplyQuaternions(magFrame,grip.pose),weight);
      grip.apply(weight);
      // Bruma's fingertip rests higher than the lip of the short boxes.
      // Roll it onto the bottom plate as the last few millimetres seat.
      if(hero==='Bruma' && grip===carried.pistol) {
        const fold=weight*MathUtils.smoothstep(slide,0,15);
        fingers[0].base.rotateX(-.16*fold).rotateY(-.22*fold).rotateZ(.16*fold);
      }
      return;
    }
    pose.copy(magFrame).invert().multiply(aim);
    knuckles();
    const y=spec.index[1]-slide;
    shift.fromArray(spec.index);
    shift.y-=slide;
    shift.multiplyScalar(.001).sub(fingers[0].origin);
    center.lerp(target.copy(shift).applyQuaternion(magFrame).add(magPoint),weight);
    for(let i=0;i<5;i++) {
      const f=fingers[i],p=f.origin.add(shift),r=f.rotation.copy(pose);
      if(f.parent!==palm) r.multiply(f.parent.quaternion);
      if(i===4) {
        f.solve(p,r,weight,rifle?-spec.width-8:105,y+2,.37,.16,-1,.5,0);
      } else if(!rifle) {
        f.solve(p,r,weight,i===3?137:152,y-20*i,-496+6*i,.72,0,.7,-.42,0,-1);
      } else if(y-21*i<spec.bottom-4) {
        // Cup the base of a short box with the lower fingers.
        f.solve(p,r,weight,i===3?4:17,y-21*i,-26,.55,0,1,-.25,0,-1);
      } else {
        f.solve(p,r,weight,i===3?1:13,y-21*i,spec.front[i]-8,1,0,.14,-.35,0,-1);
      }
    }
    if(pinky && !rifle && t<.79)
      pinky.quaternion.slerp(tucked,MathUtils.smoothstep(t,.42,.525)-MathUtils.smoothstep(t,.67,.79));
  }
  // Release the fore-end below its flared lip before moving to the box
  // magazine. Follow its actual pivot until the spare has been seated.
  function boxSupport(gun,id,center,aim) {
    const fore=support[id],box=carried[id]??carried.m1a,t=gun.userData.magTime;
    const mag=carriedMagazine(gun,id,t),ease=MathUtils.smoothstep;
    const take=ease(t,.14,id==='ak'?.45:.426)-ease(t,1.714,1.94);
    pressure.amount=1-take;
    const lower=ease(t,.056,.179)-ease(t,.22,.412)+ease(t,1.72,1.849)-ease(t,1.918,2.03);
    target.copy(box.shift);
    shift.copy(fore.shift).lerp(target.applyQuaternion(mag.quaternion).add(mag.position),take);
    shift.x-=.061*Math.sin(Math.PI*take);
    if(id==='ak') shift.x-=.015*(ease(t,1.714,1.79)-ease(t,1.79,1.92));
    // Clear the lower magazine corner as the little finger opens.
    if(id==='ak' && (hero==='Vitra'||hero==='Coda'))
      shift.z-=.002*(ease(t,1.714,1.74)-ease(t,1.75,1.80));
    shift.y-=.078*lower;
    const spreadThumb=ease(t,.02,.066)-ease(t,.12,.19)+ease(t,1.9,1.97)-ease(t,2.02,2.08);
    shift.x+=.0045*ease(lower,0,.14)*spreadThumb;
    if(id==='m700' && hero==='Bruma') shift.y-=.002*spreadThumb;
    center.copy(shift).applyQuaternion(gun.quaternion).add(gun.position);
    pose.multiplyQuaternions(mag.quaternion,box.pose);
    aim.copy(fore.pose).slerp(pose,take).premultiply(gun.quaternion);
    fore.apply(1);
    box.apply(take);
    if(spreadThumb) {
      spread.set(0,0,1).applyQuaternion(gun.quaternion).applyQuaternion(inverse.copy(aim).invert());
      const angle=id==='m700' && hero==='Bruma'?.10:.19;
      fingers[4].base.quaternion.premultiply(turn.setFromAxisAngle(spread,angle*spreadThumb));
    }
    return 1;
  }
  function leftChargeSupport(gun,center,aim) {
    const {magTime,drawTime}=gun.userData;
    const id=gun.userData.weaponId;
    // Both ACR and MP5 pull the same handle. Keep the grip specific
    // to the magazine until the fingertips move onto the handle.
    const fore=support[id],pullGrip=carried.mp5;
    const box=gun.userData.firecracker && carried.firecracker || carried[id] || carried.firecracker;
    const ease=MathUtils.smoothstep;
    const lifting=magTime>1.714;
    const t=lifting ? magTime-1.57 : drawTime;
    const take=ease(magTime,.13,.427);
    const pull=ease(t,lifting?.144:.222,.427);
    const release=ease(t,.55,.758);
    const curl=(lifting?1:take+pull)*(1-release);
    pressure.amount=1-curl;
    // Keep the left palm braced on the fore-end until it can clear it.
    shift.copy(fore.shift);
    if(magTime>0) {
      const mag=carriedMagazine(gun,id,magTime);
      shift.lerp(target.copy(box.shift).applyQuaternion(mag.quaternion).add(mag.position),take);
      pose.multiplyQuaternions(mag.quaternion,box.pose);
      shift.x-=.046*Math.sin(Math.PI*take);
      shift.y-=.078*(ease(magTime,.032,.185)-ease(magTime,.24,.413));
      if(lifting) shift.x-=.081*Math.sin(Math.PI*pull);
    } else {
      pose.copy(pullGrip.pose);
    }
    // Follow the moving knob and let go before the spring returns it.
    if(pull) {
      target.copy(pullGrip.shift).add(handle.position);
      target.x-=.064;
      // Pass outside the raised Firecracker trim until the middle
      // knuckle clears it. Finish at the original index-finger contact.
      if(id==='acr') {
        const wide=hero==='Myth'||hero==='Warden';
        const start=gun.userData.firecracker && wide ? .46 : .385;
        target.x-=.009*(1-ease(t,start,.49));
      }
      if(id==='mp5' && hero==='Vitra' && lifting)
        target.z-=.001*(1-ease(t,.41,.45));
      target.y+=.226;
      target.z-=.001*pullOffset;
      shift.lerp(target,pull);
      if(lifting) shift.z-=.024*Math.sin(Math.PI*pull);
      pose.slerp(pullGrip.pose,pull);
    }
    if(!magTime) {
      shift.x-=.101*Math.sin(Math.PI*pull);
      shift.y-=.096*(ease(t,.136,.255)-ease(t,.303,.425));
    }
    shift.lerp(fore.shift,release);
    shift.x-=.103*Math.sin(Math.PI*release);
    shift.y-=.096*(ease(t,.55,.679)-ease(t,.722,lifting?.849:.814));
    center.copy(shift).applyQuaternion(gun.quaternion).add(gun.position);
    aim.copy(fore.pose).slerp(pose,curl).premultiply(gun.quaternion);
    fore.apply(1);
    if(box===pullGrip) box.apply(curl);
    else if(!magTime) pullGrip.apply(curl);
    else {
      box.apply(take*(1-release));
      pullGrip.apply(pull*(1-release));
    }
    // Myth's thumb wraps higher on the handguard. Open it slightly
    // before lowering the palm, then close it after the return.
    if(hero==='Myth') {
      const open=magTime && !lifting ? ease(magTime,0,.046)-ease(magTime,.1,.17) :
        ease(t,.1,.146)-ease(t,.21,.29)+ease(t,.69,.76)-ease(t,lifting?.843:.807,lifting?.88:.839);
      if(open) {
        spread.set(0,0,1).applyQuaternion(gun.quaternion).applyQuaternion(inverse.copy(aim).invert());
        fingers[4].base.quaternion.premultiply(turn.setFromAxisAngle(spread,.11*open));
      }
    }
    return 1;
  }
  // Uncurl as the hand leaves the grip, arc behind the stock and
  // bring the middle finger back against the raised bolt handle.
  function clearStock(gun,center,aim,distance) {
    const sidePull=gun.userData.weaponId!=='m700';
    const lift=sidePull?MathUtils.smoothstep(rest.y,.086,.109):MathUtils.clamp(bolt.rotation.z/.65,0,1);
    // Ease past the flared end as the hand picks up or lets go of the
    // carrier. During the pull the wrist tracks it at a constant 7 mm.
    const bypass=sidePull?.008*MathUtils.smoothstep(Math.abs(rest.z-carrier.position.z-.007),0,.0014):0;
    const clearanceAtCatch=sidePull?.0026*(1-MathUtils.smoothstep(carrier.position.z,0,.001)):0;
    const reach=MathUtils.smoothstep(distance,.002,.082);
    const ak=gun.userData.weaponId==='ak';
    const open=MathUtils.smoothstep(distance,.002,.035)-MathUtils.smoothstep(distance,.058,.115);
    const back=hero==='Bruma'?.017:hero==='Warden'?.026:.021;
    // The reload pose closes slightly tighter at the back of the stroke.
    const gap=sidePull?carrierClearance*.001+bypass+clearanceAtCatch:(clearance+(gun.userData.magTime ? .6 : 0))*.001;
    // The AK stock overhangs the web of the thumb. Unwrap first, then
    // dip under its edge while moving out to the charging handle.
    const dip=ak?MathUtils.smoothstep(distance,.002,.033)-MathUtils.smoothstep(distance,.053,.135):0;
    let lateral=reach*(gap+.024*(1-lift));
    // On the M700 reload the thumb passes under the bolt knob before lift.
    if(!sidePull && (hero==='Coda'||hero==='Scout'||hero==='Speare')) {
      const t=gun.userData.magTime||0;
      lateral+=.004*(MathUtils.smoothstep(t,1.88,1.906)-MathUtils.smoothstep(t,1.915,1.957));
    }
    center.add(shift.set(lateral,ak?-.044*dip:open*.012,open*back).applyQuaternion(gun.quaternion));
    if(open) {
      const release=ak?MathUtils.smoothstep(distance,.002,.021)-MathUtils.smoothstep(distance,.058,.115):open;
      for(const [i,f] of fingers.entries()) {
        spread.set(0,i===4?-.68:i===0?-.7:-1.18,i===0?.3:1).normalize().applyQuaternion(gun.quaternion)
          .applyQuaternion(inverse.copy(aim).invert());
        if(f.parent!==palm) spread.applyQuaternion(inverse.copy(f.parent.quaternion).invert());
        f.base.quaternion.premultiply(turn.setFromAxisAngle(spread,i===4?-.84*open:release*(i===3?.91:.79)));
      }
    }
  }
  function fitWeapon(mode,center,aim) {
    const rifle=mode==='rifle',blade=mode==='knife' && !left,gun=blade?knife:rifle?long:pistol;
    if(!gun || (!rifle && !blade && mode!=='gun') || !gun.visible) return;
    const id=gun.userData.weaponId;
    // The source wrist stays fixed in weapon space during sway/recoil.
    // Release the constraints as the animation moves it to a mag or bolt.
    inverse.copy(gun.quaternion).invert();
    rest.copy(center).sub(gun.position).applyQuaternion(inverse);
    const distance=rest.distanceTo(target.fromArray(neutral[mode][side]).multiplyScalar(.001));
    const weight=1-MathUtils.smoothstep(distance,.002,rifle?(left?.19:.12):.066);
    const cycling=rifle && (id==='m700'?clearance:(id==='m1a'||id==='ak') && carrierClearance) && distance>.002;
    if(!weight && !cycling) return;
    const contact=blade?support?.knife:rifle?support?.[id||'ak']:hand?.[id==='bm93r'?'p228':id||'usp'];
    if(contact) {
      center.lerp(target.copy(contact.shift).applyQuaternion(gun.quaternion).add(gun.position),weight);
      aim.slerp(turn.multiplyQuaternions(gun.quaternion,contact.pose),weight);
      contact.apply(weight);
      if(!blade) pressure.amount=weight;
      if(left && !rifle && !blade && trimLift[hero] && id==='usp' && pistol.userData.porcelainRim)
        fingers[3].base.rotateZ(MathUtils.degToRad(trimLift[hero])*weight);
      if(cycling) clearStock(gun,center,aim,distance);
      return rifle && left?weight:0;
    }
    pose.copy(left?(rifle?cradle:brace):trigger);
    const rail=rails[id]||rails.ak;
    const stock=rifle && (id==='m1a'||id==='m700');
    knuckles();
    // Align the support knuckles along the barrel instead of letting the
    // index penetrate the handguard while the little finger floats below.
    if(!left && stock) {
      // Roll over the neck of the stock so the thumb web clears the wood.
      turn.setFromAxisAngle(xAxis,id==='m700'?-.46:-.55);
      pose.premultiply(turn);
      for(const f of fingers) f.origin.applyQuaternion(turn);
    }
    if(left && rifle) {
      spread.subVectors(fingers[0].origin,fingers[3].origin).normalize();
      turn.setFromUnitVectors(spread,target.set(-.16,.14,-1).normalize());
      pose.premultiply(turn);
      for(const f of fingers) f.origin.applyQuaternion(turn);
      shift.set(id==='acr'?-17:-22,rail.floor[0]-12,rail.z);
    } else if(blade) shift.set(32,-2,-4);
    else if(left) shift.set(92,-156,-505);
    else if(rifle) shift.set(32,id==='m1a'?10:6,id==='m1a'?21:stock?4:-5);
    else shift.set(160,-158,-498);
    shift.multiplyScalar(.001).sub(fingers[left?0:1].origin);
    // Blend the correction, preserving travel while releasing or regripping.
    rest.lerp(target.fromArray(neutral[mode][side]).multiplyScalar(.001),MathUtils.smoothstep(distance,.002,.015));
    center.addScaledVector(spread.subVectors(shift,rest).applyQuaternion(gun.quaternion),weight);
    aim.slerp(turn.multiplyQuaternions(gun.quaternion,pose),weight);
    for(let i=0;i<5;i++) {
      const f=fingers[i],p=f.origin.add(shift),r=f.rotation.copy(pose);
      if(f.parent!==palm) r.multiply(f.parent.quaternion);
      if(i===4) {
        if(blade) f.solve(p,r,weight,-27,24,.42,.17,-1,.1,1);
        else if(left && rifle) f.solve(p,r,weight,-rail.side[0]-8,rail.floor[0]+38,.22,.09,-1,.6,0);
        else if(left) f.solve(p,r,weight,99,-121,.28,.14,-1,.6,0);
        else if(stock) f.solve(p,r,weight,-30,48,.64,.29,-.65,1,.6);
        else if(rifle) f.solve(p,r,weight,-28,28,.52,.22,-1,.4,.9);
        else f.solve(p,r,weight,102,-129,.48,.23,-1,.4,.9);
      } else if(blade) {
        if(i===3) f.solve(p,r,weight,0,-46,-30,-1,0,.15,.45,0,-1);
        else if(i===0) f.solve(p,r,weight,-22,20,-20,-.8,0,.6,.45,0,-1);
        else f.solve(p,r,weight,-29,20-22*i,-8,-.4,0,1,.45,0,-1);
      } else if(left && rifle) {
        f.solve(p,r,weight,rail.side[i]+7,rail.floor[i]+(i===3?8:20),rail.z+22*i,
          .11,1,0,.5,-1,0);
      } else if(!left && !i) {
        if(rifle) f.solve(p,r,weight,2,32,stock?-44:-52,-1,-.13,.12,1,.12,-1);
        else f.solve(p,r,weight,126,-130,-545,-1,-.12,.13,1,.05,-1);
      } else if(left) {
        f.solve(p,r,weight,137,-157-20*i,-536+5*i,1,0,.26,-.18,0,-1);
      } else {
        if(id==='m700' && i===3) {
          f.solve(p,r,weight,4,-35,-8,-1,0,.04,.5,0,-1);
        } else if(id==='m1a') {
          // The M1A stock curves underneath the hand instead of ending
          // in a vertical pistol grip. Let the little finger tuck under it.
          f.solve(p,r,weight,i===3?-10:-24,10-20*(i-1),10+i*9,-.78,.1,1,.5,-.25,-1);
        } else {
          const front=rifle?(stock?1:-25+5*i):-518+4*i;
          f.solve(p,r,weight,rifle?(i===3?-9:-24):(i===3?121:106),
            (rifle?6:-158)-21*(i-1),front+(i===3?-8:3),-.65,0,1,.5,0,-1);
        }
      }
    }
  }
  return (mode,center,aim)=>{
    pressure.amount=0;
    if(mode==='utility') {
      const mount=deviceContact(rig);
      const grip=mount && devices?.[mount.key];
      if(grip && mount.model.visible) {
        const {model,weight}=mount;
        // The mesh scale is already baked into the contact positions.
        center.lerp(target.copy(grip.shift).applyQuaternion(model.quaternion).add(model.position),weight);
        aim.slerp(turn.multiplyQuaternions(model.quaternion,grip.pose),weight);
        grip.apply(weight);
      }
      return;
    }
    if(mode==='rifle' && left && long?.visible) {
      const {weaponId:id,drawTime,magTime}=long.userData;
      if(id==='ak'||id==='m1a'||id==='m700') {
        if(magTime && carried?.m1a && support?.[id]) return boxSupport(long,id,center,aim);
        if(drawTime && support?.[id]) {
          const hold=support[id];
          center.copy(hold.shift).applyQuaternion(long.quaternion).add(long.position);
          aim.multiplyQuaternions(long.quaternion,hold.pose);
          hold.apply(1);
          pressure.amount=1;
          return 1;
        }
      }
    }
    if(mode==='rifle' && left && long?.visible && handle && pullOffset && carried?.mp5) {
      const {weaponId,magTime,drawTime}=long.userData;
      if((magTime || drawTime) && (weaponId==='mp5' || weaponId==='acr') &&
        (carried[weaponId] || carried.firecracker) && support?.[weaponId])
        return leftChargeSupport(long,center,aim);
    }
    const braced=fitWeapon(mode,center,aim)||0;
    if(!left || (mode!=='rifle' && mode!=='gun')) return;
    const gun=mode==='rifle'?long:pistol;
    if(!gun?.visible) return;
    const {weaponId=mode==='rifle'?'ak':'usp',magTime}=gun.userData;
    if(magTime>0 && magazines[weaponId]) {
      holdMagazine(gun,weaponId,magTime,center,aim);
      pressure.amount*=1-grasp(weaponId,magTime);
      return braced*(1-grasp(weaponId,magTime));
    }
    return braced;
  };
}
