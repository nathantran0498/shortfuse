import {Vector3,Quaternion,Euler,MathUtils} from '../../vendor/three.module.min.js';
import {viewFan,fanInspectTime} from './war-fan.js';

export const inspectDuration=3.85;
export const firecrackerInspectTime=4.6;
export const inspectionLength=id=>id==='dagger'?fanInspectTime:id==='acr'?firecrackerInspectTime:inspectDuration;

// Both skeletons have a Presentation node. Only the first-person hands have
// a SupportHand. Never attach local inspection state to the world actor.
export function inspectMount(rig) {
  return rig.getObjectByName('SupportHand') && rig.getObjectByName('Presentation');
}

// Inspect is a temporary render pose over Hold, not a clip on the action
// mixer. Keep each sampler on the actual finish, out of cloned world models.
export const inspectEffects=new WeakMap();

// Adjust the view rig only for the duration of the draw call. The mixer,
// hit detection and the normal grip solver keep their original coordinates.
export function rewindInspect(rig) {
  const mount=inspectMount(rig);
  if(!mount) return {begin:()=>false,advance(){},show(){},pose(){}};
  const left=rig.getObjectByName('SupportHand'),blade=rig.getObjectByName('Dagger');
  const identity=new Quaternion();
  const pivot=new Vector3(.122,-.144,-.564);
  const base=new Vector3(),orientation=new Quaternion(),support=new Vector3();
  const turn=new Quaternion(),angles=new Euler(),point=new Vector3();
  const ease=MathUtils.smoothstep;
  const pistol=rig.getObjectByName('USP');
  const rifle=rig.getObjectByName('AK47'),inverse=new Quaternion(),target=new Vector3();
  let time=0,source=null,weapon,holdTime=0,inspectEffect;
  function restore() {
    inspectEffect?.(0);
    inspectEffect=undefined;
    mount.position.copy(base);
    mount.quaternion.copy(orientation);
    left.position.copy(support);
    mount.userData.inspect=0;
    mount.userData.inspectTime=0;
  }
  function pose(t,id='bm93r',idleTime=0) {
    if(id==='dagger') {
      if(!blade?.userData.warFan || t<=0 || t>=fanInspectTime) return;
      // The companion and spectator continue on KnifeHold even while the
      // local hands close the fan. Never reset the player's action clock.
      viewFan(blade,'KnifeInspect',t,1);
      return ()=>viewFan(blade,'KnifeHold',idleTime,1);
    }
    if(id==='usp' && !pistol?.userData.blossom) return;
    if(t<=0 || t>=inspectionLength(id) || (id==='acr' && !rifle?.userData.firecracker)) return;
    base.copy(mount.position);
    orientation.copy(mount.quaternion);
    support.copy(left.position);
    if(id==='usp' || id==='acr') {
      const body=id==='usp'?pistol.getObjectByName('uspBody'):rifle.getObjectByName('acrBody');
      inspectEffect=inspectEffects.get(body);
      inspectEffect?.(t);
    }

    if(id==='acr') {
      // Sweep along the fuse, tip the lower edge toward the eye to see
      // the magazine, then roll the painted stock through the light.
      // Pivot the whole presentation, never the gun relative to the gloves.
      const lift=ease(t,.06,.82)-ease(t,3.91,firecrackerInspectTime);
      const dip=ease(t,0,.16)-ease(t,.16,.53);
      const mag=ease(t,.79,1.68)-ease(t,1.88,2.62);
      const stock=ease(t,1.96,2.89)-ease(t,3.21,3.98);
      const roll=ease(t,1.06,1.58)-ease(t,1.69,2.05);
      const tilt=ease(t,2.66,3.23)-ease(t,3.25,3.75);
      const settle=ease(t,3.4,3.98)-ease(t,3.98,4.6);
      point.set(0,.061-.08*mag+.043*stock,-.214+.082*mag+.346*stock)
        .applyQuaternion(rifle.quaternion).add(rifle.position).applyQuaternion(orientation);
      target.copy(point).add(base);
      inverse.copy(orientation).multiply(rifle.quaternion).invert();
      angles.set(.156-.29*mag-.21*stock+.09*tilt,
        1.46+.19*mag-.285*stock+.17*settle,
        -.234+.52*mag+.14*roll+.38*stock-.41*tilt-.06*settle,'YXZ');
      turn.setFromEuler(angles).multiply(inverse).slerp(identity,1-lift);
      mount.quaternion.premultiply(turn);
      mount.position.set(.022-.05*mag+.098*stock,-.078+.019*mag+.043*stock,
        -.486+.102*mag+.105*stock-.038*settle)
        .lerp(target,1-lift).sub(point.applyQuaternion(turn));
      mount.position.y-=.026*dip;
      return restore;
    }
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
      mount.position.set(-.04+.06*focus,-.008+.005*focus,-.553+.211*focus)
        .lerp(target,1-lift).sub(point.applyQuaternion(turn));
      mount.userData.inspectTime=t;
      return restore;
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
    if(motion.slot===3 && motion.active==='KnifeHold' && blade?.userData.warFan)
      return blade.getObjectByName('WarFan');
    if(motion.weaponId==='acr' && motion.slot===1 && motion.active==='AKHold' && rifle?.userData.firecracker)
      return rifle.getObjectByName('acrBody');
    if(motion.weaponId==='usp' && motion.slot===2 && !motion.active && pistol?.userData.blossom)
      return pistol.getObjectByName('uspBody');
    if(motion.orrery && motion.slot===1 && motion.active==='AKHold') return motion.orrery;
    return (
      motion.weaponId==='bm93r' && motion.slot===2 && !motion.active ||
      motion.weaponId==='mp5' && motion.slot===1 && motion.active==='AKHold'
    ) && motion.rewind;
  }
  return {
    pose,
    begin(motion) {
      if(source) return false;
      source=ready(motion);
      if(!source) return false;
      weapon=motion.slot===3?'dagger':motion.weaponId;
      time=0;
      if(motion.orrery && weapon!=='dagger') motion.onInspect?.();
      return true;
    },
    advance(motion,dt,blocked) {
      if(!source) return;
      time+=dt;
      holdTime=motion.time;
      if(blocked || time>=inspectionLength(weapon) || source!==ready(motion)) source=null;
      else if(weapon==='acr' || weapon==='usp') motion.onInspect?.(time-dt,time);
    },
    show() {return source?pose(time,weapon,holdTime):undefined;}
  };
}
