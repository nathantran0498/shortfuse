import {brace} from './coda-motion.js?v=sonic2';
import {Euler,MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';

// The thicker pads on Coda's gloves sit outside the weapon grip.
// Release the fingertips independently of the wrist and sleeve.
export const codaGrip={
  name:'CodaGlove',
  R:{flexion:.91,gun:{
    opposition:[-1,-19,3],thumb01:[-3,16,14],thumb02:[5,0,4],thumb03:[7,0,-5],
    index01:[0,0,2],index02:[0,0,-6],middle02:[0,0,4],ring02:[0,0,6],little02:[0,0,7]
  },rifle:{opposition:[-2,-23,5],thumb01:[-5,20,14]},
    knife:{index01:[4,0,4],index02:[0,0,6],thumb01:[-3,0,16]},
    utility:{opposition:[0,-6,1],thumb01:[0,5,4],index02:[0,0,-3],middle02:[0,0,0],ring02:[0,0,0],little02:[0,0,0]}},
  L:{flexion:.85,gun:{
    thumb01:[-3,0,19],thumb02:[3,0,6],index02:[0,0,-5],ring02:[0,0,-7],little02:[0,0,-9]
  },knife:{thumb01:[2,0,-11],index02:[0,0,7],middle02:[0,0,4],little02:[0,0,-10]},
    rifle:{thumb01:[0,0,-12],index02:[0,0,-8]},utility:{thumb01:[-2,0,-6]}}
};

// Local wrist positions and rotations fitted to the puck rim and the
// interrupter casing. Each finger has three pairs of joint angles (X,Z).
const fingers=['thumb','index','middle','ring','little'];
const grip=(point,angles,digits)=>({
  point:new Vector3(...point),
  frame:new Quaternion().setFromEuler(new Euler(...angles,'YXZ')),
  digits
});
const rightRim=grip([0.1323, 0.0823, 0.0867],[-0.8528, 3.0953, -2.8149],[
  [0.219, -0.362, 0.184, 1.314, -0.392, -0.033],
  [-0.334, 0.16, -0.101, 0.473, 0.019, 0.671],
  [0.013, -0.009, -0.023, 1.214, 0.029, 0.623],
  [0.335, 0.235, -0.027, 1.238, 0.098, 0.466],
  [0.564, 0.655, -0.037, 0.63, 0.066, 0.623]
]);
const leftRim=grip([-0.1536, 0.0735, 0.0789],[-0.8565, -2.9422, 2.8037],[
  [0.214, -1.06, 0.007, 0.246, -0.222, -0.174],
  [-0.272, 0.386, -0.156, -0.355, 0.032, -0.608],
  [-0.082, 0.659, -0.135, -1.284, 0.029, -0.459],
  [0.231, 0.456, -0.151, -1.19, 0.094, -0.275],
  [0.534, -0.058, -0.195, -0.222, 0.124, -0.614]
]);
const cylinder=grip([0.005216,0.028033,0.106811],[-1.398591,-0.791115,0.376533],[
  [0.617654,0.830302,-0.213757,0.001345,-0.520842,-0.017198],
  [-0.253338,0.264603,-0.017135,0.661291,0.035948,0.636659],
  [0.074335,0.106234,-0.032964,1.067508,0.041074,0.611193],
  [0.284165,0.2475,-0.006459,0.836474,0.034071,0.608802],
  [0.434222,0.254908,0.016514,0.545848,0.030857,0.51692]
]);

function seat(arm,profile,model,sign,release,dx,dy) {
  const target=profile.point.clone();
  target.x+=sign*(dx+release*.072);
  target.y+=dy;
  target.z+=release*.024;
  arm.aim(target.applyQuaternion(model.quaternion).add(model.position),
    model.quaternion.clone().multiply(profile.frame));
  for(const [i,finger] of fingers.entries()) {
    const bend=profile.digits[i];
    const open=MathUtils.smoothstep(release,.035*i,1);
    for(let j=0;j<3;j++) {
      const relax=i===0?(j?0:.34):.08*(i-2);
      const curl=i===0?-.26*sign:.14*sign;
      arm.bend(finger+'0'+(j+1),MathUtils.lerp(bend[j*2],relax,open),
        MathUtils.lerp(bend[j*2+1],curl,open));
    }
  }
}

export function holdCoda(arms,model,kind,state) {
  const {raise,follow,open,drop}=state;
  const lift=MathUtils.smoothstep(raise,.13,1)*(1-drop);
  if(kind==='interrupter') {
    model.position.add(new Vector3(0,.032*lift,-.046*lift));
    model.rotation.z+=.13*lift+.17*follow;
    arms[0].carry(model,false,false,open);
    seat(arms[1],cylinder,model,1,open,0,0);
    return;
  }
  const ult=kind==='aftershock',sensor=kind==='sensor';
  // Lift the emitter, brace through the pulse, then lower it with both hands.
  // The other devices leave the palms at the release frame.
  if(ult) {
    const emitter=model.children[0];
    emitter.visible=true;
    emitter.scale.copy(emitter.userData.gripScale);
    const {load,beat,shake,strike}=brace(state);
    model.position.set(shake,-.152-.31*(1-lift)+.023*load-.046*strike+.007*beat,
      -.524+.063*load-.11*strike+.031*beat);
    model.rotation.set(.64+.16*load-.43*strike,.02*beat,.02*Math.sin(4*state.age)+shake*4);
    emitter.userData.charge(state);
  }
  if(!ult) model.position.x-=lift*.035;
  if(!ult) model.position.y+=lift*(sensor?.046:.052);
  if(!ult) model.position.z-=.041*lift;
  if(!ult) model.rotation.x+=lift*(sensor?.12:.015);
  for(const [i,arm] of arms.entries()) {
    const release=ult?0:MathUtils.smoothstep(open,i?.14:.06,1);
    seat(arm,i?rightRim:leftRim,model,i?1:-1,release,
      ult?.012:sensor?-.009:0,ult?-.032:0);
  }
}
