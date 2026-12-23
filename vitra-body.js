import {MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';
import {armRig,palm} from './hand-poses.js';
import {bastionBody} from './bastion-motion.js';
import {chargeGem,chargeValue,diamond,shieldPose} from './vitra-optics.js';
import {duration} from './status-effects.js?v=rose2';

const v=(...a)=>new Vector3(...a),world=b=>b.getWorldPosition(v()),ease=MathUtils.smoothstep;

export function vitraBody(rig,root,tools) {
  const arms=['L','R'].map(s=>armRig(rig,s)),guard=bastionBody(rig,root);
  const seal=diamond(1.8,true);
  rig.add(seal);seal.visible=false;
  function pose(key,state,kit,pitch,dead,duck) {
    shieldPose(seal,duration.reflect-(kit?.reflect||0),dead?0:kit?.reflect,duck);
    const age=kit?.lightAge;
    if(dead || !key) return;
    if(key==='Q') {guard(age);return;}
    const basis=rig.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),pitch));
    const origin=world(arms[0].shoulder).lerp(world(arms[1].shoulder),.5);
    const at=(x,y,z)=>v(x,y,z).applyQuaternion(basis).add(origin);
    if(key==='E') {
      const snap=ease(age,.14,.19),flick=snap-.6*ease(age,.21,.39);
      const weight=ease(age,0,.12)*(1-ease(age,.35,.61));
      const recall=kit.lightRecall;
      const frame=recall?palm(v(.2,1,-.28-.51*flick),v(1,-.08,.12)):palm(v(.28,-.37,-1),v(1,.1,.32));
      arms[0].move(at(-.233-.05*flick,-.066+.086*flick,-.32-.068*flick),frame,
        recall?[.17,.38+.62*snap,.83,.92,.91-.67*snap]:[.12,.11,.82,.85,.4],
        basis,weight,v(-1,-1,.26));
      return;
    }
    const tool=tools.getObjectByName('Vitra_'+key);
    const {windTime:t,raise,fold}=state;
    const bob=.009*Math.sin(4.8*state.age);
    const place=(pt,scale)=>{
      tool.position.copy(tools.worldToLocal(pt));
      tool.quaternion.copy(tools.getWorldQuaternion(new Quaternion()).invert()).multiply(basis);
      tool.scale.setScalar(scale);tool.visible=scale>.001;
    };
    if(key==='C') {
      const wind=ease(t,0,.23)*(1-ease(t,.23,.4));
      const push=ease(t,.235,.42)*(1-ease(t,.44,.73));
      const r=arms[1],frame=palm(v(-.41+.33*push,.09+1.36*wind-.43*state.follow,-1),v(1,.16-.84*push,.31));
      r.move(at(.249+.144*wind-.15*push,-.181+.32*wind+.16*push,-.348+.47*wind-.163*push),
        frame,.22+.27*wind-.18*state.open,basis,raise*(1-state.drop),v(1,-1+.95*wind,.28));
      const base=world(r.digits[0][0]).lerp(world(r.digits[3][0]),.5);
      place(base.add(v(-.137+bob,.025,0).applyQuaternion(frame).applyQuaternion(basis)),state.spent?0:.78*raise*(1-fold));
      tool.children[0].rotation.set(0,state.age*3.8+wind*1.58,.47*wind-.58*push);
      return;
    }
    const p=chargeValue(state),load=ease(p,0,.94),burst=ease(p,.94,1);
    const weight=raise*(1-fold)*(1-ease(t,duration.channel+.015,duration.channel+.215));
    const y=-.084+.064*load+bob,depth=-.426-.109*burst;
    arms.forEach((arm,i)=>{
      const sign=i?1:-1;
      arm.move(at(sign*(.21-.016*load+.137*burst),y-.04,depth+.095),
        palm(v(-sign*(.29-.22*burst),.31,-1),v(0,1,.17)),.41+.19*load-.53*burst,basis,weight,v(sign,-1,.28));
    });
    place(at(0,y,depth),p>=1?0:(.68+.22*load)*(1-.46*burst)*weight);
    chargeGem(tool.children[0],state);
  }
  pose.dispose=()=>{
    seal.removeFromParent();
    seal.userData.dispose();
    tools.getObjectByName('OpticCharge')?.userData.dispose();
  };
  return pose;
}
