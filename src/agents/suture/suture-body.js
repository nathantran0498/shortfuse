import {MathUtils,Quaternion,Vector3} from '../../../vendor/three.module.min.js';
import {armRig,palm,reachArm} from '../hand-poses.js';
import {cocoonCore} from './cocoon-view.js';
import {cordTo,lightTips,riftLights,warpOrb} from './suture-light.js';

const v=(...args)=>new Vector3(...args),ease=MathUtils.smoothstep;
const world=bone=>bone.getWorldPosition(v());

// Solve against the live shoulder line after locomotion, aim and recoil.
export function sutureBody(rig,tools) {
  const arms=['L','R'].map(side=>armRig(rig,side));
  const right=arms[1],fore=rig.getObjectByName('R_Forearm');
  const sphere=tools.getObjectByName('Suture_Q'),marks=tools.getObjectByName('Suture_C');
  const reel=tools.getObjectByName('Gadget_E'),thread=reel.getObjectByName('Gadget_E_10');
  const pod=tools.getObjectByName('Suture_X'),core=cocoonCore();
  pod.clear().add(core);
  const orb=warpOrb(),tips=riftLights();
  sphere.clear().add(orb);marks.clear().add(tips);
  return (key,state,pitch)=>{
    const {age,windTime,raise,drop,pull,push,spent,charge,burst}=state;
    const weight=raise*(1-drop);
    const basis=rig.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),pitch));
    const origin=world(arms[0].shoulder).lerp(world(right.shoulder),.5);
    const point=(x,y,z)=>v(x,y,z).applyQuaternion(basis).add(origin);
    if(key==='Q'||key==='X') {
      const focus=key==='X'?pod:sphere;
      sphere.visible=false;
      const press=Math.max(push,spent?ease(windTime,.04,.16):0);
      const depth=-.393-.132*press+.072*pull;
      for(const [i,arm] of arms.entries()) {
        const s=i?1:-1;
        const target=point(.114*s,-.036-s*(.157+.003*press),depth+.084);
        const frame=palm(v(-s*(.94-.68*press),s*(.15-.29*press),-1),v(1,0,-s*.94));
        arm.move(target,frame,.25-.21*press,basis,weight,v(s,-.71,.22));
      }
      focus.visible=!spent && charge>0 && weight>0;
      focus.position.copy(tools.worldToLocal(point(0,-.036,depth)));
      focus.quaternion.identity();
      focus.scale.setScalar(.068*charge*state.size*ease(weight,.7,1));
      (key==='X'?core:orb).userData.sample(age,pull);
    } else if(key==='C') {
      const cut=ease(windTime,.032,.232);
      const frame=palm(v(-.23,1-.41*cut,-.42-.58*cut),v(.61,.46,1));
      right.move(point(.215-.093*cut,.024+.057*pull-.173*cut,-.315-.151*cut),
        frame,[.025,.032,.97,1,.92],basis,weight,v(1,-1,.17));
      marks.visible=weight>0 && cut<1;
      marks.position.copy(tools.worldToLocal(world(right.hand)));marks.quaternion.identity();marks.scale.setScalar(1);
      lightTips(tips,right.digits[0][2],right.digits[1][2],[.012,.012],age,charge*(1+.21*burst)*(1-ease(cut,.74,1)),cut);
    } else if(!spent && reel.parent.visible && reel.parent.scale.x>.01) {
      // Reach for the existing spool, then rejoin the authored release.
      const reach=ease(Math.max(age,.7*ease(windTime,0,.115)),.22,.71);
      const pinch=()=>world(right.digits[0][2]).lerp(world(right.digits[4][2]),.5);
      const move=world(reel).sub(pinch()).multiplyScalar(.86*(1-reach));
      if(move.lengthSq()>1e-8) reachArm(right.shoulder,fore,right.hand,world(right.hand).add(move),
        v(1,-1,.28).applyQuaternion(basis),right.hand.getWorldQuaternion(new Quaternion()),weight);
      cordTo(thread,pinch());
    }
  };
}
