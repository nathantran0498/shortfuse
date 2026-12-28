import {Group,Quaternion,Vector3} from '../../../vendor/three.module.min.js';
import {wardenDevice} from './warden-devices.js';
import {wardenRig} from './warden-motion.js';
import {wardenView} from './warden-view.js';
import {wardenKeys} from './warden.js';
import {metre} from '../../effects/sand.js';
import {feet} from '../../maps/arena.js';

const v=(...a)=>new Vector3(...a);
// Share the rehearsal poses, but clock release, impacts and recasts from play.
export function wardenHands(rig,first) {
  const pose=wardenRig(rig,first),inverse=new Quaternion();
  let held,key;
  function hide() {
    if(!held) return;
    pose.restore();
    held.root.removeFromParent();held.dispose();held=null;
  }
  function show(kind,state) {
    if(!state) return hide();
    if(key!==wardenKeys[kind]) hide();
    key=wardenKeys[kind];
    if(!held) {
      held=wardenDevice(key);
      rig.add(held.root);
    }
    const model=held.root;
    const time=state.windTime-(key==='Q'?.15:key==='E'?.14:0);
    pose.sample({age:state.age*(1-state.fold),key,time,landed:-Infinity},model);
    held.update({age:-1});
    model.visible=!state.spent && state.fold<.98;
    if(!first && model.visible) {
      rig.worldToLocal(model.position);
      model.quaternion.premultiply(rig.getWorldQuaternion(inverse).invert());
    }
  }
  return {show,hide};
}

export function fieldDevice(o,ground) {
  if(o.kind==='gateEnd') {
    // The main device draws both ends. Anchor the second outage indicator here.
    const end=new Group();
    end.position.copy(o);
    return end;
  }
  if(o.flying) {
    const model=wardenDevice(o.key);
    model.root.userData.dispose=model.dispose;
    return model.root;
  }
  const view=wardenView(o.key,ground),g=view.root;
  g.position.copy(o);
  if(o.kind==='gate') {
    g.position.lerp(o.end,.5);
    g.quaternion.setFromUnitVectors(v(1,0,0),o.normal);
  } else if(o.normal) g.quaternion.setFromUnitVectors(v(0,1,0),o.normal);
  const inverse=g.quaternion.clone().invert();
  const hits=[];
  g.userData.animate=(dt,pov)=>{
    while(hits.length<(o.hits?.length??0)) {
      const {at,to}=o.hits[hits.length];
      hits.push({at,to:to.clone().applyQuaternion(inverse)});
    }
    let targets;
    if(o.bound) targets=Array.from(o.bound,p=>v(p.x,feet(p)+.38,p.z)
      .sub(g.position).applyQuaternion(inverse).divideScalar(metre));
    view.update({age:o.age,activateAt:o.activateAt,hits,targets,span:o.span,triggerAt:o.triggerAt,enemy:pov?.team!==o.owner?.team});
  };
  g.userData.dispose=view.dispose;
  return g;
}
