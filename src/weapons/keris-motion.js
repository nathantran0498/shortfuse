import {MathUtils,Quaternion,Vector3} from '../../vendor/three.module.min.js';
import {viewFan} from './war-fan.js';
import {meleeImpact,sampleGrip,viewHatchet,withdrawHand} from './hatchet-motion.js';

// The same grip frame as the hatchet, with a single hand and the tip on +Y.
// Time, first-person wrist anchor, third-person reach, yaw/pitch/roll (YXZ).
const ready=[.24,-.153,-.478, .44,-.36,-.77, .60,-.64,.22];
const draw=[
  [0,.32,-.56,-.17, .49,-.98,-.34, .09,-1.45,.74],
  [.19,.31,-.32,-.32, .59,-.69,-.59, .30,-1.13,.58],
  [.37,.227,-.147,-.494, .36,-.3,-.82, .72,-.55,.16],
  [.51,.263,-.178,-.455, .45,-.37,-.75, .57,-.67,.24],
  [.59,...ready]
];
// The sharpened mid-blade crosses the reticle at the stock Slash impact.
function diagonal(side) {
  return [
    [0,...ready],
    [.079,side>0?.31:-.163,-.054,-.412,side>0?.71:-.32,.07,-.68, .14*side,-.63,.03*side],
    [.106,.236*side,-.055,-.504, .52*side,.05,-.89, .36*side,-.91,.07*side],
    [meleeImpact.Slash,.158*side,-.112,-.551, .13*side,-.11,-1.02, .54*side,-1.16,.10*side],
    [.217,-.175*side,-.222,-.459, -.51*side,-.44,-.78, .93*side,-1.69,.34*side],
    [.255,-.163*side,-.235,-.422, -.45*side,-.50,-.66, .91*side,-1.79,.42*side],
    [.371,.18,-.218,-.426, .27,-.52,-.67, .57,-.96,.35],
    [.45,...ready]
  ];
}
const left=diagonal(1),right=diagonal(-1);
// Line the point up before extending the elbow. No overhead wind-up.
const thrust=[
  [0,...ready],
  [.11,.265,-.188,-.34, .53,-.37,-.53, .41,-1.02,.22],
  [.19,.143,-.118,-.316, .4,-.21,-.46, .332,-1.26,.12],
  [.253,.13,-.108,-.474, .13,-.09,-.82, .328,-1.31,0],
  [meleeImpact.Stab,.13,-.108,-.643, .08,-.09,-1.07, .328,-1.31,0],
  [.343,.13,-.108,-.672, .08,-.09,-1.10, .328,-1.31,0],
  [.43,.146,-.117,-.57, .12,-.15,-.96, .34,-1.29,.04],
  [.62,.252,-.195,-.363, .51,-.39,-.63, .58,-1.04,.24],
  [.81,.251,-.161,-.46, .41,-.35,-.8, .62,-.60,.21],
  [.9,...ready]
];
const contact=new Vector3(),arc=new Quaternion(),xAxis=new Vector3(1,0,0);
export function kerisPose(action,time,side,first,position,rotation) {
  const frames=action==='Slash'?(side<0?right:left):action==='Stab'?thrust:action==='KnifeDraw'?draw:null;
  sampleGrip(ready,frames,time,first,position,rotation);
  if(first && (action==='Slash'||action==='Stab')) {
    const stab=action==='Stab',ease=MathUtils.smoothstep;
    const lift=stab ? ease(time,.1,.29)-ease(time,.37,.62)
      : ease(time,.02,.13)-ease(time,.26,.42);
    if(lift) {
      // Rotate the wrist path around the edge meeting the crosshair.
      contact.set(0,stab ? .418 : .284,0).applyQuaternion(rotation);
      arc.setFromAxisAngle(xAxis,lift*(stab ? .26 : side>0 ? .36 : .22));
      position.add(contact).sub(contact.applyQuaternion(arc));
      rotation.premultiply(arc);
      // Follow through below the sightline after the cross-body cut.
      if(!stab && side>0) position.y-=.085*(ease(time,meleeImpact.Slash,.213)-ease(time,.285,.39));
    }
  }
}
export function viewMelee(blade,action,time,side) {
  if(blade?.userData.warFan)return viewFan(blade,action,time,side);
  if(!blade?.userData.keris)return viewHatchet(blade,action,time,side);
  if(blade.scale.x<.5)return;
  kerisPose(action,time,side,true,blade.position,blade.quaternion);
  blade.userData.support=0;
  blade.userData.withdraw=action==='Slash'&&side>0?withdrawHand(time):0;
}
