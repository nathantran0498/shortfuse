import {cloneRig} from '../../agents/scout.js';
import {createHandMotion} from '../../agents/hand-motion.js';
import {sleeves} from '../../agents/uniforms.js';
import {swayStrength,swayWeapon} from '../../agents/locomotion.js';
import {bindArsenal,followArsenal} from '../../weapons/armory-models.js';
import {holdDevice} from '../../effects/skill-view.js';
import {demolitionModel} from './scenario-grenade.js';

// Clone the unmodified first-person skeleton once. The bot's world rig owns
// animation time and audio, even while hidden from the spectator camera.
export function spectatorHands(grip,library,loadArms){
  const hands=cloneRig(grip.scene),{animations}=grip;
  const motion=createHandMotion({scene:hands,animations});
  const observer={hands,motion},pose=holdDevice(hands,animations);
  const arms=new Map();
  let subject=null,grenade,x,z,bob;
  hands.visible=false;
  bindArsenal(observer,library,hands);

  function select(p){
    pose(null);motion.reset();
    subject=p;
    hands.visible=!!p;
    if(!p)return;
    x=p.x;z=p.z;bob=0;
    // Use the built-in sleeves immediately. Fetch the detailed pair only
    // for teammates we actually watch, without blocking match startup.
    const {hero}=p;
    sleeves(hands,hero,arms.get(hero));
    if(arms.has(hero))return;
    arms.set(hero,null);
    loadArms(hero).then(asset=>{
      arms.set(hero,asset);
      if(subject?.hero===hero)sleeves(hands,hero,asset);
    },()=>arms.delete(hero));
  }

  function follow(p,dt){
    if(subject!==p)select(p);
    if(!p)return;
    followArsenal(observer,p);
    const action=p.action;
    if(action&&!action.gesture.lowering){
      motion.reset();
      pose(action.kind,p.team,dt,action.gesture.sample(),action.launch?(grenade??=demolitionModel()):null);
    }else{
      pose(null);
      motion.mirror(p.motion);
      if(motion.rewind)motion.rewind.follow=p.motion.rewind;
      if(motion.orrery)motion.orrery.follow=p.motion.orrery;
    }
    const travel=p.height?0:Math.hypot(p.x-x,p.z-z),speed=travel/Math.max(dt,.001);
    x=p.x;z=p.z;
    bob=swayStrength(bob,speed,p.duck,dt);
    swayWeapon(hands,p.model.phase,bob);
    if(action?.gesture.lowering)hands.position.y-=.37*action.gesture.dip;
  }
  return {hands,follow,clearFirearms:()=>{select(null);motion.clearFirearms();}};
}
