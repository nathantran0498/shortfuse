import {MathUtils,Vector3,Euler,Quaternion} from './vendor/three.module.min.js';
import {handOverlay} from './hand-poses.js?v=rose1';
import {bindArm} from './case-motion.js?v=rose2';
import {calmFlask} from './amore-gear.js';
import {sprayTime} from './hand-actions.js?v=rose2';

const gestures=new WeakMap(),ease=MathUtils.smoothstep;
function spray(rig) {
  const arm=bindArm(rig,'R'),left=bindArm(rig,'L');
  const vial=calmFlask();
  rig.getObjectByName('Presentation').add(vial);
  const point=new Vector3(),offset=new Vector3(),frame=new Quaternion(),rotation=new Euler(0,0,0,'YXZ');
  const frameLocal=new Quaternion(),grip=new Quaternion(),turn=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),1.18);
  const overlay=handOverlay(rig,t=>{
    const up=ease(t,.04,.29)*(1-ease(t,.53,.77));
    const press=vial.userData.spray(t);
    vial.visible=up>0;
    vial.position.set(.188-.079*up,-.383+.285*up-.006*press,-.323+.019*up);
    vial.rotation.set(-.27*up,-.58,.14-.10*up);
    grip.copy(vial.quaternion).multiply(turn);
    frame.copy(grip).multiply(frameLocal.setFromEuler(rotation.set(-1.51,-.09,.015)));
    point.set(-.033,.101,-.008).applyQuaternion(frame).negate().add(vial.position);
    point.add(offset.set(.005,-.004,-.005).applyQuaternion(grip));
    arm.aim(point,frame);
    // Keep the index pad on the plunger throughout its six mm stroke.
    arm.bend('index01',.981-.077*press,.223+.003*press);
    arm.bend('index02',.096+.073*press,.924+.16*press);
    arm.bend('index03',.249+.138*press,1.064-.017*press);
    arm.bend('middle01',.266,.355);arm.bend('middle02',-.055,.712);arm.bend('middle03',.073,.767);
    arm.bend('ring01',.589,.382);arm.bend('ring02',-.046,.552);arm.bend('ring03',.074,.739);
    arm.bend('little01',.799,.522);arm.bend('little02',-.006,.14);arm.bend('little03',.028,.276);
    arm.bend('thumb01',.17,.537);arm.bend('thumb02',-.499,.377);arm.bend('thumb03',-.403,.001);
    left.aim(offset.set(-.21,-.45,-.23),frameLocal.setFromEuler(rotation.set(-1.4,0,0)));
    return 1;
  });
  return t=>{
    const restore=overlay(t);
    return ()=>{vial.visible=false;restore();};
  };
}
export function showCalm(rig,age) {
  if(!(age>=0 && age<sprayTime-1e-8)) return;
  if(!gestures.has(rig)) gestures.set(rig,spray(rig));
  return gestures.get(rig)(age);
}
