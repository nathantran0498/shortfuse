import {palm,reachArm,handOverlay} from '../hand-poses.js';
import {Vector3,Quaternion,MathUtils} from '../../../vendor/three.module.min.js';
import {duration} from '../../effects/status-effects.js';

const v=(...a)=>new Vector3(...a),q=()=>new Quaternion();
const ease=MathUtils.smoothstep;
export const alloyTime=.34;
export const alloyAge=kit=>duration.armor-(kit?.armor||0);
export const strikeTime=.16;

function shield(t) {
  const lift=ease(t,0,.105)*(1-ease(t,.225,alloyTime));
  const snap=ease(t,.15,.199)*(1-ease(t,.199,.27));
  return {lift,snap,curl:ease(t,.077,.158)*(1-ease(t,.245,.333))};
}
function hammer(state) {
  const t=state.windTime;
  const reach=ease(state.raise,.1,1)*(1-state.drop);
  const cock=ease(t,0,.055),hit=ease(t,.055,strikeTime);
  const rebound=ease(t,strikeTime+.018,.29);
  return {reach,curl:reach*(.38+.62*ease(t,0,.099)),
    height:(.087+.055*cock)*(1-hit)+.086*rebound,travel:.086*(1-ease(t,0,.083))+.09*rebound};
}

const hammerGrip=palm(v(-.79,.04,-.61),v(0,1,0));
function guardGrip(snap) {return palm(v(-.32+.14*snap,.84,-.4),v(-.95,.04,.36));}

function fingers(rig,native) {
  const digits=['index','middle','ring','little','thumb'].map((name,i)=>
    [1,2,3].map(j=>rig.getObjectByName(native?'R_'+['Index','Mid','Ring','Pinky','Thumb'][i]+j:name+'0'+j+'R')));
  const frame=native?q().setFromAxisAngle(v(0,1,0),2.78):q();
  const hand=native?rig.getObjectByName('R_Hand'):rig.getObjectByName('wristR');
  return {orient:rotation=>rotation.clone().multiply(frame.clone().invert()),
    curl(amount,weight=1) {
      // Close the little finger first. Keep the thumb outside the index.
      for(const [i,digit] of digits.entries()) {
        const c=ease(amount,0,1-.055*i);
        const parent=hand.getWorldQuaternion(q()).multiply(frame);
        for(const [j,bone] of digit.entries()) {
          const a=[.16,.46,.64][j]+c*[1.36,2.64,3.59][j];
          const dir=i===4?v(-.56+.52*c+.17*j*c,.76-.1*c-.26*j*c,.15-.28*j-.37*c):
            v(-Math.sin(a),Math.cos(a),(.07-.045*i)*(1-c));
          const local=dir.normalize().applyQuaternion(parent)
            .applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
          const current=v(0,1,0).applyQuaternion(bone.quaternion);
          const delta=q().setFromUnitVectors(current,local);
          bone.quaternion.premultiply(q().slerp(delta,weight));
        }
      }
    }
  };
}

export function bastionBody(rig,root,screen) {
  const right=fingers(root,true);
  const chain=side=>['Upperarm','Forearm','Hand'].map(b=>root.getObjectByName(side+'_'+b));
  const R=chain('R'),L=chain('L');
  return (age,state)=>{
    const basis=rig.getWorldQuaternion(q());
    const actor=dir=>dir.applyQuaternion(basis);
    let grip,target,curl,weight;
    if(state) {
      const h=hammer(state);
      weight=h.reach;curl=h.curl;
      if(!weight) return;
      grip=hammerGrip;
      target=screen.getWorldPosition(v()).add(actor(v(h.travel,h.height+.068,0)))
        .sub(v(0,.123,0).applyQuaternion(grip).applyQuaternion(basis));
    } else {
      const s=shield(age);
      weight=s.lift;curl=s.curl;
      grip=guardGrip(s.snap);
      target=R[0].getWorldPosition(v()).add(actor(v(-.075,.085-.038*s.snap,-.34+.074*s.snap)));
      const low=L[0].getWorldPosition(v()).add(actor(v(-.045,-.405,-.155)));
      reachArm(...L,low,actor(v(-.5,-.7,.5)),null,weight);
    }
    reachArm(...R,target,actor(v(.8,-.9,.45)),basis.multiply(right.orient(grip)),weight);
    right.curl(curl,weight);
  };
}

export function barrageHand(rig,arm) {
  const right=fingers(rig,false);
  return (panel,state)=>{
    const h=hammer(state),down=1-h.reach;
    const target=rig.worldToLocal(panel.getWorldPosition(v()));
    target.add(v(h.travel+.19*down,h.height+.063-.35*down,.002+.08*down))
      .sub(v(0,.096,0).applyQuaternion(hammerGrip));
    if(panel.parent.name==='Glove_forearmL') {
      // Close the last centimetre along the glass normal at impact.
      const contact=ease(state.windTime,.055,strikeTime)*(1-ease(state.windTime,strikeTime+.018,.29));
      const normal=panel.getWorldQuaternion(q()).premultiply(rig.getWorldQuaternion(q()).invert());
      target.add(v(0,0,-.0105*contact).applyQuaternion(normal));
    }
    arm.aim(target,right.orient(hammerGrip));
    right.curl(h.curl);
  };
}

// Overlay only for the render pass. The weapon mixer keeps its exact slot,
// ammo and phase, including while spectating or pausing the gallery.
export function alloyHands(rig,bindArm) {
  const right=fingers(rig,false),arm=bindArm(rig,'R'),left=bindArm(rig,'L');
  return handOverlay(rig,age=>{
    const {lift,snap,curl}=shield(age);
    arm.aim(v(.129+.032*snap,-.101-.033*snap,-.382+.055*snap),guardGrip(snap));
    left.aim(v(-.31,-.46,-.25),q().setFromAxisAngle(v(1,0,0),-1.6));
    right.curl(curl);
    return lift;
  });
}
