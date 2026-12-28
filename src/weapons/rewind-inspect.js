import {Vector3,Quaternion,Euler,MathUtils} from '../../vendor/three.module.min.js';

export const inspectDuration=3.85;

// Adjust the view rig only for the duration of the draw call. The mixer,
// hit detection and the normal grip solver keep their original coordinates.
export function rewindInspect(rig) {
  const mount=rig.getObjectByName('Presentation'),left=rig.getObjectByName('SupportHand');
  const identity=new Quaternion();
  const pivot=new Vector3(.122,-.144,-.564);
  const base=new Vector3(),orientation=new Quaternion(),support=new Vector3();
  const turn=new Quaternion(),angles=new Euler(),point=new Vector3();
  const ease=MathUtils.smoothstep;
  const rifle=rig.getObjectByName('AK47'),inverse=new Quaternion(),target=new Vector3();
  let time=0,source=null,weapon;
  function restore() {
    mount.position.copy(base);
    mount.quaternion.copy(orientation);
    left.position.copy(support);
    mount.userData.inspect=0;
  }
  function pose(t,id='bm93r',dial) {
    if(t<=0 || t>=inspectDuration) return;
    base.copy(mount.position);
    orientation.copy(mount.quaternion);
    support.copy(left.position);

    if(id==='m700'||id==='m1a') {
      const solar=id==='m1a';
      // Present the full scope, then bring the astrolabe on the stock
      // toward the eye. Both hands remain attached to the same mount.
      const lift=ease(t,0,.73)-ease(t,3.12,inspectDuration);
      const focus=ease(t,.85,1.86)-ease(t,2.65,3.58);
      const roll=ease(t,.56,2.36)-ease(t,2.6,3.48);
      point.set(0,solar?.062:.084,.034+(solar?.19:.15)*focus).applyQuaternion(rifle.quaternion).add(rifle.position).applyQuaternion(orientation);
      target.copy(point).add(base);
      inverse.copy(orientation).multiply(rifle.quaternion).invert();
      turn.setFromEuler(angles.set(.07+.13*roll,(solar?1.02:1.3)+(solar?.46:.22)*focus,-.07+(solar?.17:.29)*roll,'YXZ')).multiply(inverse);
      turn.slerp(identity,1-lift);
      mount.quaternion.premultiply(turn);
      mount.position.set(-.04+.06*focus,-.008+.042*focus,-.553+.211*focus)
        .lerp(target,1-lift).sub(point.applyQuaternion(turn));
      if(dial) dial.inspect=t;
      return ()=>{if(dial) dial.inspect=0;restore();};
    }
    if(id==='mp5') {
      // Keep both grips fixed relative to the receiver. Rotate around the
      // transport keys, then roll the top display into view.
      const lift=ease(t,0,.74)-ease(t,3.09,inspectDuration);
      const roll=ease(t,.89,2.28)-ease(t,2.62,3.67);
      const drift=ease(t,.7,1.62)-ease(t,2.65,3.48);
      point.set(0,.077,-.097).applyQuaternion(rifle.quaternion).add(rifle.position).applyQuaternion(orientation);
      target.copy(point).add(base);
      inverse.copy(orientation).multiply(rifle.quaternion).invert();
      turn.setFromEuler(angles.set(.08+.31*roll,1.17-.87*roll+.09*drift,-.08+.33*roll,'YXZ')).multiply(inverse);
      turn.slerp(identity,1-lift);
      mount.quaternion.premultiply(turn);
      mount.position.set(-.022+.042*roll,-.013+.012*drift,-.48+.05*drift)
        .lerp(target,1-lift).sub(point.applyQuaternion(turn));
      return restore;
    }

    // Release the support hand, present the cassette, roll past the
    // controls and return to the grip after the muzzle faces forward.
    const release=ease(t,0,.34)-ease(t,3.45,inspectDuration);
    const lift=ease(t,.14,.78)-ease(t,3.13,3.7);
    const side=ease(t,.16,.84)-ease(t,1.55,2.46);
    const reverse=ease(t,1.55,2.46)-ease(t,3.04,3.67);
    const tip=ease(t,.74,1.63)-ease(t,1.72,2.44);
    const drift=ease(t,.78,1.62)-ease(t,2.42,3.1);
    turn.setFromEuler(angles.set(.08*lift+.45*tip+.30*reverse,1.28*side-1.08*reverse,
      -.12*side+.33*reverse+.18*drift,'YXZ'));
    point.copy(pivot).applyQuaternion(orientation);
    mount.position.copy(point).applyQuaternion(turn).negate().add(point).add(base);
    mount.quaternion.premultiply(turn);
    mount.position.x-=.124*side+.121*reverse;
    mount.position.y+=.161*lift+.008*drift;
    mount.position.z+=.16*lift+.047*side;
    mount.userData.inspect=reverse;
    left.position.x-=.105*release;
    left.position.y-=.48*release;
    return restore;
  }
  function ready(motion) {
    if(motion.orrery && motion.slot===1 && motion.active==='AKHold') return motion.orrery;
    return motion.rewind && (
      motion.weaponId==='bm93r' && motion.slot===2 && !motion.active ||
      motion.weaponId==='mp5' && motion.slot===1 && motion.active==='AKHold'
    );
  }
  return {
    pose,
    begin(motion) {
      if(!source && ready(motion)) {
        source=motion.orrery??motion.rewind;weapon=motion.weaponId;time=0;
        if(motion.orrery) motion.onInspect?.();
      }
    },
    advance(motion,dt,blocked) {
      if(!source) return;
      time+=dt;
      if(blocked || !ready(motion) || source!==(motion.orrery??motion.rewind) || time>=inspectDuration) source=null;
    },
    show() {return source?pose(time,weapon,source):undefined;}
  };
}
