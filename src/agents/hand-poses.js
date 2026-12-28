import {Vector3,Quaternion,Matrix4,MathUtils} from '../../vendor/three.module.min.js';

const v=(...a)=>new Vector3(...a),q=()=>new Quaternion();

// In this frame Y points along the metacarpals and Z towards the thumb.
// Derive this frame separately for each native hand and the first-person rig.
export function palm(forward,thumb) {
  const y=forward.normalize(),x=y.clone().cross(thumb).normalize(),z=x.clone().cross(y);
  return q().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
}
// Keep the outside edge of the closed hand on the moving button, even
// while crouching, aiming or taking a hit. No translation of skeletal joints.
export function reachArm(upper,fore,hand,target,pole,rotation,weight) {
  const start=upper.getWorldPosition(v()),mid=fore.getWorldPosition(v()),end=hand.getWorldPosition(v());
  const a=start.distanceTo(mid),b=mid.distanceTo(end);
  const ray=target.clone().sub(start),d=MathUtils.clamp(ray.length(),Math.abs(a-b)+.001,a+b-.001);
  ray.normalize();
  const along=(d*d+a*a-b*b)/(2*d);
  const elbow=pole.addScaledVector(ray,-ray.dot(pole)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(ray,along).add(start);
  function point(joint,child,to) {
    const from=joint.worldToLocal(child.getWorldPosition(v())).normalize();
    const dest=joint.worldToLocal(to.clone()).normalize();
    joint.quaternion.multiply(q().slerp(q().setFromUnitVectors(from,dest),weight));
  }
  point(upper,fore,elbow);
  point(fore,hand,target);
  if(rotation) hand.quaternion.slerp(fore.getWorldQuaternion(q()).invert().multiply(rotation),weight);
}

// Preserve the weapon mixer's live state around a first-person render pass.
export function handOverlay(rig,pose,keepWeapons=false) {
  const bones=[];
  for(const side of ['L','R']) rig.getObjectByName('forearm'+side).traverse(b=>{
    if(b.isBone) bones.push({b,p:v(),r:q()});
  });
  const weapons=keepWeapons?[]:['USP','Dagger','AK47'].map(n=>rig.getObjectByName(n)).filter(Boolean);
  return action=>{
    const visible=weapons.map(w=>w.visible);
    for(const w of weapons) w.visible=false;
    for(const {b,p,r} of bones) {p.copy(b.position);r.copy(b.quaternion);}
    const lift=pose(action);
    for(const {b,p,r} of bones) {b.position.lerp(p,1-lift);b.quaternion.slerp(r,1-lift);}
    return ()=>{
      weapons.forEach((w,i)=>w.visible=visible[i]);
      for(const {b,p,r} of bones) {b.position.copy(p);b.quaternion.copy(r);}
    };
  };
}

const names=['Index','Mid','Ring','Pinky','Thumb'],fpNames=['index','middle','ring','little','thumb'];

export function armRig(rig,side,fp) {
  const find=name=>rig.getObjectByName(side+'_'+name);
  const hand=fp?rig.getObjectByName('wrist'+side):find('Hand');
  const chain=fp?null:[find('Upperarm'),find('Forearm'),hand];
  const digits=names.map((name,i)=>[1,2,3].map(n=>fp?rig.getObjectByName(fpNames[i]+'0'+n+side):find(name+n)));
  const axis=digits[0][0].position.clone().sub(digits[3][0].position);
  const frame=fp?q():palm(v(0,1,0),axis);
  const sign=side==='R'?1:-1;
  const rolls=fp?[]:[find('ForearmTwist01'),find('ForearmTwist02')];
  const neutral=hand.quaternion.clone();
  return {shoulder:chain?.[0],hand,digits,move(target,pose,curl,basis,weight,pole) {
    if(fp) fp.aim(target,pose,.68);
    else reachArm(...chain,target,pole.applyQuaternion(basis),
      basis.clone().multiply(pose).multiply(frame.clone().invert()),weight);
    if(!fp) {
      // The wrist and the two skin twist bones are separate branches.
      // Carry pronation along the sleeve instead of crushing the glove seam.
      const turn=hand.quaternion.clone().multiply(neutral.clone().invert());
      const roll=q().set(0,turn.y,0,turn.w).normalize();
      for(const joint of rolls) joint.quaternion.slerp(q().slerp(roll,.48),weight);
    }
    const orient=hand.getWorldQuaternion(q()).multiply(frame);
    for(const [i,finger] of digits.entries()) for(const [j,bone] of finger.entries()) {
      const bend=Array.isArray(curl)?curl[i]:curl+.025*i;
      const angle=[1.14,2.25,3.24][j]*bend;
      const local=i===4?v(-sign*(.35+.32*bend),.8,.67-.36*bend):
        v(-sign*Math.sin(angle),Math.cos(angle),(.17-i*.109)*(1-bend));
      local.normalize().applyQuaternion(orient).applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
      const delta=q().setFromUnitVectors(v(0,1,0).applyQuaternion(bone.quaternion),local);
      bone.quaternion.premultiply(q().slerp(delta,fp?1:weight));
    }
  }};
}
