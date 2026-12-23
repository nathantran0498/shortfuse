import {MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';
import {bindArm} from './case-motion.js?v=vitraArms1';
import {armRig,palm} from './hand-poses.js';
import {sandForm} from './sand-forms.js';

const v=(...args)=>new Vector3(...args);
const kinds={Q:'sandwall',C:'quicksand',E:'sandorb',X:'sandstorm'};
export const isSandTool=kind=>Object.values(kinds).includes(kind);
const up=v(0,1,0);

// Both views use the same release clock. Offsets in the native skeleton are
// relative to the live shoulders, so the gesture follows crouch and aim.
function shape(kind,state,first,move,place) {
  const {age,raise,charge,pull,push,drop,follow,open,spent,fold}=state;
  const breath=Math.sin(age*3.6),lower=Math.max(1-raise,drop);
  const lift=.004*breath-.24*lower;
  const size=spent?0:charge*(1-fold);
  const curl=.14+.14*pull-.11*open;
  if(kind==='quicksand'||kind==='sandorb'){
    const wind=pull*(1-push),toss=push-.24*follow;
    const centre=v((first?.207:.156)+(first?.14:.224)*wind-.08*toss,
      (first?-.089:-.052)+lift+.212*wind+.058*toss-.09*follow,
      -.49+.297*wind-.09*toss+.066*lower);
    const gap=(kind==='sandorb'?.142:.116)+.049*wind+(first?.006:.035)*push;
    const wrist=centre.clone().add(v(.076-.05*wind,-gap,.105-.019*toss));
    // Roll the palm outward on the backswing and open the fingers on release.
    move(1,wrist,palm(v(-.74+.38*wind+.47*push,.11+.18*wind-.37*follow,-1),
      v(1,.18*wind,-.79)),curl);
    move(-1,v(-.25-.13*wind,(first?-.39:-.19)+lift+.18*wind,-.34-.12*wind),
      palm(v(.54,-.18,-1),v(.8,.65,.72)),.29-.17*wind);
    centre.y+=.007*Math.sin(age*4.5);
    place(centre,size);
  } else {
    const storm=kind==='sandstorm';
    const centre=v(0,(first?-.174:-.086)+lift-.037*pull+.046*push,-.51+.079*pull-.107*push+.075*lower);
    const spread=(storm?.231:.254)-.004*pull+(storm?.18:.056)*push+.068*lower;
    for(const side of [-1,1]) {
      const hand=centre.clone().add(v(side*spread,-.043+.009*side*breath,.095+.018*side*pull));
      move(side,hand,palm(v(-side*(.34-.49*push),.19+.14*push,-1),
        v(.35+.39*push,.96,-.36*side)),curl+.04);
    }
    place(centre,size*(1-.14*pull+.14*push));
  }
}

function display(model,state,size) {
  model.visible=size>0;
  model.scale.setScalar(size);
  model.userData.sample(state.age,state.charge);
}

export function duneRig(rig,holder) {
  const arms=['L','R'].map(s=>bindArm(rig,s));
  const gun=rig.getObjectByName('USP'),full=!!rig.getObjectByName('WeaponMount');
  function update(kind,state) {
    holder.visible=true;gun.visible=false;
    holder.rotation.set(0,0,0);
    shape(kind,state,!full,(side,point,frame,curl)=>{
      const arm=arms[side>0?1:0];
      arm.aim(point,frame,1.05);
      for(const [i,finger] of ['index','middle','ring','little'].entries()){
        const bend=curl+.035*i;
        arm.bend(finger+'01',[-.16,.07,.30,.57][i],side*(.09+.46*bend));
        arm.bend(finger+'02',0,side*bend);
        arm.bend(finger+'03',0,side*bend*.65);
      }
      arm.bend('thumb01',.53,-side*.17);
      arm.bend('thumb02',-.1,side*.18);
      arm.bend('thumb03',-.27,side*.13);
    },(point,size)=>{
      holder.position.copy(point);
      display(holder.children[0],state,size);
    });
  }
  function hide(){
    holder.visible=false;gun.visible=true;
    for(const arm of arms) arm.restore();
  }
  return {hide,update};
}

export function duneBody(rig,tools) {
  const arms=['L','R'].map(side=>armRig(rig,side));
  const slots={};
  for(const [key,kind] of Object.entries(kinds)){
    const slot=tools.getObjectByName('Dune_'+key);
    slot.clear().add(sandForm(kind));slots[key]=slot;
  }
  return {
    pose(key,state,pitch){
      const basis=rig.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),pitch));
      const origin=arms[0].shoulder.getWorldPosition(v()).lerp(arms[1].shoulder.getWorldPosition(v()),.5);
      const weight=state.raise*(1-state.drop);
      const world=p=>p.applyQuaternion(basis).add(origin);
      const slot=slots[key];
      shape(kinds[key],state,false,(side,point,frame,curl)=>{
        arms[side>0?1:0].move(world(point),frame,curl,basis,weight,v(side,-.8,.28));
      },(point,size)=>{
        slot.visible=size>0;
        slot.position.copy(tools.worldToLocal(world(point)));
        slot.quaternion.copy(tools.getWorldQuaternion(new Quaternion()).invert().multiply(basis));
        slot.scale.setScalar(1/tools.getWorldScale(v()).x);
        display(slot.children[0],state,size);
      });
    },
    dispose(){for(const slot of Object.values(slots)) slot.children[0].userData.dispose();}
  };
}
