import {MathUtils,Quaternion,Vector3} from '../../../vendor/three.module.min.js';
// Narrow wrists and longer exposed fingers. Keep the ring on the index base.
export const mythGrip={
  name:'MythGlove',
  R:{flexion:.93,gun:{
    opposition:[-2,-20,4],thumb01:[-5,14,14],thumb02:[4,0,5],thumb03:[10,0,-6],
    index01:[1,0,1],index02:[0,0,-5],middle02:[0,0,5],ring02:[0,0,7],little02:[0,0,8]
  },rifle:{opposition:[-2,-25,6],thumb01:[-6,20,15]},
    knife:{index01:[6,0,6],index02:[0,0,4],thumb01:[-4,0,17]},
    utility:{opposition:[0,0,0],thumb01:[0,0,0],thumb02:[0,0,0],thumb03:[0,0,0],index01:[0,0,0],
      index02:[0,0,0],middle02:[0,0,0],ring02:[0,0,0],little02:[0,0,0]}},
  L:{flexion:.92,gun:{
    thumb01:[-2,0,-17],thumb02:[5,0,6],index02:[0,0,-4],ring02:[0,0,-6],little02:[0,0,-9]
  },knife:{thumb01:[2,0,-11],index02:[0,0,8],middle02:[0,0,4],little02:[0,0,-10]},
    rifle:{thumb01:[0,0,-10],index02:[0,0,-7]},utility:{thumb01:[0,0,0],thumb02:[0,0,0],
      index02:[0,0,0],ring02:[0,0,0],little02:[0,0,0]}}
};

// Solve the short pinch on the scanned fingers in wrist space. Only rotate
// the joints, even if the destination falls just outside a finger's reach.
export function snapPads(rig,time,hero='Myth',side='R') {
  const sign=side==='R'?1:-1;
  const ease=MathUtils.smoothstep;
  const touch=ease(time,.068,.166)*(1-ease(time,.21,.253));
  const glove=rig.getObjectByName(hero+'Glove'+side);
  if(!touch || !glove?.parent.visible) return;
  const wrist=glove.skeleton.getBoneByName('Glove_wrist'+side);
  wrist.updateWorldMatrix(true,true);
  const local=wrist.matrixWorld.clone().invert();
  for(const digit of ['middle','thumb']) {
    const thumb=digit==='thumb';
    const joints=[1,2,3].map(n=>glove.skeleton.getBoneByName('Glove_'+digit+'0'+n+side));
    const origin=new Vector3().setFromMatrixPosition(joints[0].matrixWorld).applyMatrix4(local);
    const tip=new Vector3((hero==='Vitra'?-.036:-.043)*sign,thumb?.098:hero==='Myth'?.1:.097,.016);
    const end=thumb?new Vector3(-.09*sign,.93,-.37):new Vector3(-.31*sign,-.95,.08);
    const ray=tip.addScaledVector(end.normalize(),thumb?-.021:-.020).sub(origin);
    const a=joints[1].position.length(),b=joints[2].position.length();
    const d=MathUtils.clamp(ray.length(),Math.abs(a-b)+.0001,a+b-.0001);
    ray.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    const pole=thumb?new Vector3(-sign,0,0):new Vector3(0,1,0);
    pole.addScaledVector(ray,-pole.dot(ray)).normalize();
    const first=pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(ray,along);
    const second=ray.multiplyScalar(d).sub(first);
    const parent=new Quaternion().setFromRotationMatrix(local.clone().multiply(joints[0].parent.matrixWorld));
    // The left thumb attaches directly to the palm. Account for the
    // metacarpal correction when converting the pinch to driver space.
    if(thumb && hero==='Vitra' && side==='L') parent.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.PI/5));
    for(const [i,dir] of [first,second,end].entries()) {
      dir.normalize().applyQuaternion(parent.clone().invert());
      const bone=rig.getObjectByName(digit+'0'+(i+1)+side);
      const axis=joints[i+1]?.position.clone().normalize()||new Vector3(0,1,0);
      const delta=new Quaternion().setFromUnitVectors(axis.applyQuaternion(bone.quaternion),dir);
      const next=delta.multiply(bone.quaternion);
      bone.quaternion.slerp(next,touch);
      parent.multiply(next);
    }
  }
}
