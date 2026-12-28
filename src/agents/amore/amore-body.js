import {Vector3,Quaternion,MathUtils} from '../../../vendor/three.module.min.js';
import {armRig,palm,reachArm} from '../hand-poses.js';
import {calmFlask,roseDevice} from './amore-gear.js';

const v=(...a)=>new Vector3(...a);
export function amoreBody(rig,tools){
  const right=armRig(rig,'R'),left=armRig(rig,'L');
  const slot=tools.getObjectByName('Amore_Q'),vial=calmFlask();
  slot.clear().add(vial);
  const items={};
  for(const [key,kind] of Object.entries({C:'atomizer',E:'perfume',X:'wild'})){
    const item=items[key]=roseDevice(kind,false);
    item.scale.multiply(v(.62,.44,.59));
    tools.getObjectByName('Amore_'+key).clear().add(item);
  }
  function spray(t,pitch){
    const up=MathUtils.smoothstep(t,0,.3)*(1-MathUtils.smoothstep(t,.52,.8));
    const basis=rig.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),pitch));
    const origin=left.shoulder.getWorldPosition(v()).lerp(right.shoulder.getWorldPosition(v()),.5);
    const world=p=>p.applyQuaternion(basis).add(origin);
    const press=vial.userData.spray(t);
    const wrist=world(v(.228-.068*up,-.39+.37*up-.009*press,-.2-.045*up));
    const pose=palm(v(-.24,.24,-1),v(0,1,0));
    right.move(wrist,pose,[.61+.056*press,.88,.92,.95,.55],basis,1,v(1,-1,.4));
    left.move(world(v(-.22,-.43,-.14)),palm(v(.22,-1,-.5),v(0,0,-1)),.33,basis,1,v(-1,-1,.5));
    const center=v(-.04,.112,-.03).applyQuaternion(pose).applyQuaternion(basis).add(right.hand.getWorldPosition(v()));
    slot.visible=true;
    slot.scale.setScalar(1/tools.getWorldScale(v()).x);
    slot.position.copy(tools.worldToLocal(center));
    slot.quaternion.copy(tools.getWorldQuaternion(new Quaternion()).invert().multiply(basis));
    vial.rotation.set(-.25*up,-.36,0);
    // Solve the last knuckle from the moving plunger. Keep all phalanx
    // lengths intact while the other fingertips wrap around the glass.
    const tip=v(.003,.064-.006*press,0);
    const axis=v(-.76,-.36,.54).normalize();
    const rotation=vial.getWorldQuaternion(new Quaternion());
    const [index,middle,ring,little,thumb]=right.digits;
    reachArm(...index,vial.localToWorld(tip.addScaledVector(axis,-.014)),
      v(1,.95,-.15).applyQuaternion(rotation),null,1);
    function aim(bone,dir){
      const local=dir.applyQuaternion(rotation).applyQuaternion(bone.parent.getWorldQuaternion(new Quaternion()).invert());
      bone.quaternion.premultiply(new Quaternion().setFromUnitVectors(v(0,1,0).applyQuaternion(bone.quaternion),local.normalize()));
    }
    aim(index[2],axis);
    for(const finger of [middle,ring,little]){
      aim(finger[0],v(-1,-.52,-.67));
      aim(finger[1],v(-1,-.2,.19));
      aim(finger[2],v(-.76,-.13,.82));
    }
    aim(thumb[0],v(-1,.28,.04));aim(thumb[1],v(-1,.12,-.26));aim(thumb[2],v(-1,-.15,-.34));
  }
  return {spray,animate(dt){items.X.userData.animate(dt);},dispose(){items.X.userData.dispose();}};
}
