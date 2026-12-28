import {setDeviceContact} from '../device-contact.js';
import {Quaternion,Vector3} from '../../../vendor/three.module.min.js';
import {armRig,palm} from '../hand-poses.js';
import {bindArm} from '../../modes/pvp/case-motion.js';
import {brumaProp} from './bruma-view.js';

const v=(...a)=>new Vector3(...a);
const kinds={Q:'mistJet',C:'pressure',E:'coldSmoke',X:'cyclone'};
export const isWeather=kind=>Object.values(kinds).includes(kind);

// Targets use camera coordinates in first person and a shoulder-relative
// frame on the native skeleton. Both take the same release clock.
export function weatherRig(rig,first=false) {
  const parent=first?rig.getObjectByName('Presentation'):rig;
  const weapon=rig.getObjectByName(first?'USP':'WeaponMount');
  const bindings=first?['L','R'].map(s=>bindArm(rig,s)):[];
  const arms=['L','R'].map((s,i)=>armRig(rig,s,bindings[i]));
  let model;
  function hide() {
    if(first)setDeviceContact(rig,null);
    if(!model) return;
    model.removeFromParent();model.userData.dispose();model=null;
    weapon.visible=true;
    for(const b of bindings) b.restore();
  }
  function update(kind,state,pitch=0) {
    if(!state) return hide();
    if(model?.kind!==kind) {
      hide();model=brumaProp(kind,first);parent.add(model);
      model.kind=kind;model.name='Bruma_'+Object.keys(kinds).find(k=>kinds[k]===kind);
    }
    weapon.visible=false;
    const {age,raise,push,drop,follow,open,spent,charge,fold}=state;
    const basis=first?new Quaternion():rig.getWorldQuaternion(new Quaternion())
      .multiply(new Quaternion().setFromAxisAngle(v(1,0,0),pitch));
    const origin=first?v():arms[0].shoulder.getWorldPosition(v()).lerp(arms[1].shoulder.getWorldPosition(v()),.5);
    const world=p=>p.applyQuaternion(basis).add(origin);
    const lift=(first?-.14:-.084)+.005*Math.sin(4*age)-.27*Math.max(1-raise,drop);
    const one=kind==='pressure',map=kind==='coldSmoke',dial=kind==='cyclone';
    const center=v(one ? .198-.1*push : 0,lift+(one ? .055 : map ? -.057 : 0)+.064*push-.052*follow,-.51-.121*push);
    for(const [i,s] of [-1,1].entries()) {
      const rest=one && s<0;
      const x=one ? .063 : map ? .25 : dial ? .143 : .169;
      const wrist=rest?v(-.242,lift-.224,-.335):center.clone().add(v(s*(x+(one?0:.08*open)),map?-.025:dial?-.048:-.106,.089));
      const frame=rest?palm(v(.53,-.22,-1),v(.8,.7,.75)):
        palm(v(-s*((map ? .42 : .77)-.51*push),.09+.14*push-.28*follow,-1),v(s,map ? .6 : .07,-.65));
      arms[i].move(world(wrist),frame,(map ? .09 : dial ? .11 : .18)-.085*open,basis,raise*(1-drop),v(s,-.78,.3));
    }
    if(first)setDeviceContact(rig,model,kind,raise*(1-drop)*(1-open));
    model.visible=!spent && charge>0;
    if(model.visible) {
      if(first) model.position.copy(center);
      else {
        model.position.copy(parent.worldToLocal(world(center)));
        model.quaternion.copy(parent.getWorldQuaternion(new Quaternion()).invert().multiply(basis));
      }
      model.scale.setScalar(charge*(1-fold)/(first?1:parent.getWorldScale(v()).x));
      model.userData.sample(age);
    }
  }
  return {update,hide};
}
