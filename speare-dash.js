import {Euler,Quaternion,Vector3} from './vendor/three.module.min.js';
import {bindArm} from './case-motion.js?v=amore1';
import {sleeves} from './uniforms.js?v=speare78';

// The view rig is shared by the local camera and the spectator. Leave the
// current weapon's mixer untouched so a collision can end the dash early.
export function createDashView(rig) {
  const mount=rig.getObjectByName('Presentation');
  for(const part of [...mount.children]) {
    if(part.name!=='GripHand' && part.name!=='SupportHand') mount.remove(part);
  }
  sleeves(rig,'Speare');
  rig.visible=false;
  const arms=['L','R'].map(side=>bindArm(rig,side));
  const target=new Vector3(),rotation=new Quaternion(),angles=new Euler(0,0,0,'YXZ');
  function pose(elapsed) {
    rig.visible=true;
    const t=Math.min(1,elapsed/.22),drive=Math.sin(t*Math.PI);
    arms.forEach((arm,index)=>{
      const sign=index?1:-1;
      const reach=index?.58*drive:drive;
      target.set(sign*(.32-.126*reach),-.35+.226*reach,-.32-.14*reach);
      rotation.setFromEuler(angles.set(-1.49-.15*reach,-sign*.24,-sign*.29));
      arm.aim(target,rotation);
      for(const finger of ['index','middle','ring','little']) {
        arm.bend(finger+'01',0,sign*.7);
        arm.bend(finger+'02',0,sign*1.06);
        arm.bend(finger+'03',0,sign*.68);
      }
      arm.bend('thumb01',.5,-sign*.43);
      arm.bend('thumb02',-.26,-sign*.6);
    });
  }
  return {rig,pose};
}
