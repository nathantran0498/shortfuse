import {MathUtils,Quaternion,Vector3} from '../../vendor/three.module.min.js';
import {actionRate} from '../agents/hand-motion.js';
import {reachArm} from '../agents/hand-poses.js';
import {contact,release,dropEnd} from './ak-reload.js';

const ease=MathUtils.smoothstep;
const hump=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c));
const v=()=>new Vector3();

// The viewmodel never shows the belt or the ground. In the world both
// are visible, and the rifle is rolled relative to the character's hips.
export function thirdPersonAK(rig,root,rifle,clip) {
  const waist=root.getObjectByName('Waist'),head=root.getObjectByName('Head');
  const fresh=rifle.getObjectByName('AKFreshMagazine'),spent=rifle.getObjectByName('AKMagazine');
  const handle=rifle.getObjectByName('AKCarrier');
  const carry=clip.tracks.find(track=>track.name==='AKFreshMagazine.position').createInterpolant();
  const point=v(),hip=v(),gravity=v(),rifleTurn=new Quaternion();
  const basis=new Quaternion();
  function arm(side) {
    const bone=name=>root.getObjectByName(side+'_'+name);
    const upper=bone('Upperarm'),fore=bone('Forearm'),hand=bone('Hand'),index=bone('Index3');
    const initial=joint=>new Quaternion().fromArray(clip.tracks.find(tr=>tr.name===joint.name+'.quaternion').values);
    const joints=[upper,fore,hand],home=joints.map(initial),thumb=bone('Thumb3');
    const anchor=v(),tip=v(),elbow=v(),pole=v(),ray=v(),palm=v(),offset=v(),goal=v(),target=v(),axis=v();
    const turn=new Quaternion(),delta=new Quaternion(),swing=new Quaternion(),old=joints.map(()=>new Quaternion());
    const left=side==='L';
    return (t,weight)=>{
      if(!weight) return;
      upper.getWorldPosition(anchor);
      fore.getWorldPosition(elbow);
      hand.getWorldPosition(goal);
      hand.getWorldQuaternion(turn);
      index.getWorldPosition(tip);
      offset.subVectors(tip,goal);
      const a=anchor.distanceTo(elbow),b=elbow.distanceTo(goal);
      if(left) {
        const span=tip.distanceTo(thumb.getWorldPosition(point))/point.setFromMatrixScale(rifle.matrixWorld).x;
        target.set(MathUtils.clamp(.54*span-.029,-.006,.009),-.102,-.064)
          .applyQuaternion(fresh.quaternion).add(fresh.position);
        // One path down from the handguard, then back after seating.
        const hold=ease(t,.045,.41)*(1-ease(t,1.714,1.94));
        point.set(.031,.089,-.337).lerp(target,hold).applyMatrix4(rifle.matrixWorld);
        tip.lerp(point,ease(t,.03,.15)*(1-ease(t,2.31,clip.duration)));
      } else {
        const rack=ease(t,1.77,2.014)*(1-ease(t,2.15,2.39));
        target.set(.052,.124,-.085).add(handle.position);
        point.set(-.014,.03,-.105).lerp(target,rack);
        point.x+=.047*(hump(t,1.77,1.89,2.014)+hump(t,2.15,2.27,2.39));
        tip.lerp(point.applyMatrix4(rifle.matrixWorld),ease(t,1.73,1.84)*(1-ease(t,2.35,2.43)));
      }
      // Estimate the elbow using the full reach up to the knuckle.
      pole.set(left?-.53:.62,left?-1:-1.4,1.14).applyQuaternion(basis);
      ray.subVectors(tip,anchor);
      const dist=Math.max(.001,ray.length()),reach=b+offset.length()*.94;
      ray.normalize();
      const along=(dist*dist+a*a-reach*reach)/(2*dist);
      elbow.copy(pole).addScaledVector(ray,-ray.dot(pole)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(ray,along).add(anchor);
      palm.set(0,1,0).applyQuaternion(turn);
      axis.subVectors(tip,elbow).normalize();
      delta.identity().slerp(swing.setFromUnitVectors(palm,axis),.72);
      turn.premultiply(delta);
      goal.copy(tip).sub(offset.applyQuaternion(delta));
      // Start from one consistent reference instead of following the
      // elbow roll of the original reload while targeting a new grip.
      for(let i=0;i<3;i++) {
        old[i].copy(joints[i].quaternion);
        joints[i].quaternion.copy(home[i]);
      }
      reachArm(upper,fore,hand,goal,pole,turn,1);
      for(let i=0;i<3;i++) joints[i].quaternion.slerp(old[i],1-weight);
    };
  }
  const left=arm('L'),right=arm('R');

  function posture(t,rotate) {
    const look=ease(t,.04,.46)*(1-ease(t,1.58,2.01));
    rotate(head,-.08*look,0,0);
  }

  function place(t) {
    rifle.updateWorldMatrix(true,false);
    if(t>=.045 && t<contact) {
      // Go directly from the belt to the start of the knock.
      rig.worldToLocal(waist.getWorldPosition(hip));
      hip.x-=.115;
      hip.y+=.02;
      hip.z-=.142;
      rifle.worldToLocal(rig.localToWorld(hip));
      point.fromArray(carry.evaluate(Math.max(t,.95)));
      fresh.position.copy(hip).lerp(point,ease(t,.405,.98));
    }
    if(t>release && t<dropEnd) {
      // Falling in rifle space alone sends the empty magazine sideways
      // when the player aims up. Apply gravity along the world vertical.
      const dt=(t-release)/actionRate('AKReload','ak');
      const scale=point.setFromMatrixScale(rifle.matrixWorld).x;
      rifle.getWorldQuaternion(rifleTurn);
      gravity.set(0,-4.905*dt*dt/scale,0).applyQuaternion(rifleTurn.invert());
      spent.position.set(.13*dt,.067-.32*dt,-.126-.71*dt).add(gravity);
    }
    rig.getWorldQuaternion(basis);
    left(t,ease(t,.03,.22)*(1-ease(t,2.31,clip.duration)));
    right(t,ease(t,1.72,1.86)*(1-ease(t,2.32,clip.duration)));
  }
  return {posture,place};
}
