import {Vector3,Quaternion,Matrix4,MathUtils} from '../../vendor/three.module.min.js';
import {reachArm,palm} from '../agents/hand-poses.js';
import {hatchetGrip,hatchetPose,supportingHand,withdrawHand} from './hatchet-motion.js';
import {fanPose,animateFan,makeFanGrip} from './war-fan.js';
import {kerisPose} from './keris-motion.js';
import {knifeGrips} from './knife-grips.js';

const v=(...p)=>new Vector3(...p),q=()=>new Quaternion();
const ease=(t,a,b)=>MathUtils.smoothstep(t,a,b);
function pulse(t,a,b,c) {return ease(t,a,b)*(1-ease(t,b,c));}

// Use one rigid relationship for all actions, including recovery and locomotion.
// A change in reach moves the elbow, never the fingers at the contact surface.
export function knifeBody(rig,root,mount,hero,rotate) {
  const waist=root.getObjectByName('Waist'),neck=root.getObjectByName('Head');
  const data=knifeGrips[hero],blade=mount.getObjectByName('Dagger');
  const wrist=v().fromArray(data,1).multiplyScalar(.001);
  const rotation=i=>{
    const axis=v().fromArray(data,4+i*3),radians=axis.length()*.001;
    return q().setFromAxisAngle(axis.normalize(),radians);
  };
  const grip=rotation(0),digits=[];
  for(const finger of ['Index','Mid','Ring','Pinky','Thumb']) for(let i=1;i<=3;i++)
    digits.push([root.getObjectByName('R_'+finger+i),rotation(digits.length+1)]);
  const arms=[-1,1].map(s=>{
    const bone=n=>root.getObjectByName((s>0?'R_':'L_')+n);
    const upper=bone('Upperarm'),fore=bone('Forearm'),hand=bone('Hand');
    const axis=bone('Mid1').position.clone();
    const up=bone('Index1').position.clone().sub(bone('Pinky1').position);
    const frame=s>0?palm(axis.applyQuaternion(grip),v(0,1,0)):palm(axis,up);
    const fingers=['Index','Mid','Ring','Pinky','Thumb'].flatMap(f=>[1,2,3].map(i=>bone(f+i)));
    const axe=hatchetGrip(hero,s>0?'R':'L',fingers,false);
    return {s,upper,fore,hand,inverse:frame.invert(),axe,fingers,shoulder:v(),reach:0,goal:v(),pose:q()};
  });
  const actor=q(),aim=q(),world=q(),local=q(),pitchAxis=v(1,0,0);
  const out=v(),target=v(),elbow=v(),origin=v(),along=v(),tip=v(),scale=v();
  const relative=new Matrix4(),desired=new Matrix4(),inv=new Matrix4();
  function placeBlade() {
    blade.updateWorldMatrix(true,false);
    relative.copy(blade.matrixWorld).invert().multiply(mount.matrixWorld);
    mount.matrix.copy(inv.copy(mount.parent.matrixWorld).invert()).multiply(desired).multiply(relative);
    mount.matrixWorldNeedsUpdate=true;
  }
  const center=v(),haft=v(),delta=v(),face=q();
  function swingMelee(action,t,side,factor,pump,oneHanded) {
    const grasp=oneHanded?0:supportingHand(action,t),weight=oneHanded?0:arms[0].axe.reach(grasp);
    for(const a of arms) {
      a.upper.getWorldPosition(a.shoulder);
      a.fore.getWorldPosition(elbow);
      a.reach=a.shoulder.distanceTo(elbow)+elbow.distanceTo(a.hand.getWorldPosition(target));
    }
    center.lerpVectors(arms[0].shoulder,arms[1].shoulder,.5);
    const fan=blade.userData.warFan;
    if(fan)animateFan(blade,action,t,side);
    (fan?fanPose:oneHanded?kerisPose:hatchetPose)(action,t,side,false,haft,face);
    haft.y+=pump*.085;haft.z-=pump*.095;
    haft.multiplyScalar(arms[1].reach).applyQuaternion(aim).add(center);
    face.premultiply(aim);
    scale.setScalar(factor*data[0]);
    for(const a of arms) {
      if(a.s<0 && !weight)continue;
      a.contact=fan?(a.fan??=makeFanGrip(hero,a.fingers,false)).follow(blade.userData.fanSpread):a.axe;
      a.contact.target(a.goal,a.s>0?1:grasp).multiplyScalar(scale.x).applyQuaternion(face);
      a.pose.multiplyQuaternions(face,a.contact.wrist);
    }
    // Keep the contact points within reach before solving the
    // elbows. Clamping the wrists separately would detach one of the hands.
    for(let i=0;i<3;i++) for(const a of arms) {
      if(a.s<0 && !weight) continue;
      delta.copy(haft).add(a.goal).sub(a.shoulder);
      const excess=delta.length()-a.reach*.978;
      if(excess>0) haft.addScaledVector(delta.normalize(),-excess*(a.s<0?weight:1));
    }
    for(const a of arms) {
      const {s,upper,fore,hand,shoulder,reach}=a;
      target.copy(a.goal).add(haft);
      if(s<0 && weight<1) {
        const guard=action==='Slash'?pulse(t,0,.139,.417):0;
        out.set(-.075-.15*guard,-.22-.33*guard-.105*pump,-.74+.36*guard+.11*pump);
        if(action==='Slash' && side>0) out.lerp(delta.set(-.45,-.67,-.23),withdrawHand(t));
        if(fan) {
          const clear=action==='Stab'?ease(t,.015,.125)*(1-ease(t,.51,.83)):
            action==='KnifeDraw'?1-ease(t,.19,.4):
            action==='Slash'?ease(t,0,.055)*(1-ease(t,.275,.445)):0;
          out.lerp(delta.set(-.41,-.66,-.28),clear);
        }
        out.multiplyScalar(reach).applyQuaternion(aim).add(shoulder);
        target.lerp(out,1-weight);
      }
      elbow.set(s*(.77+.36*weight),-1,.31).applyQuaternion(aim);
      reachArm(upper,fore,hand,target,elbow,null,1);
      if(s<0 && weight<1) {
        along.subVectors(hand.getWorldPosition(target),fore.getWorldPosition(elbow));
        tip.set(.31,.89,-.29).applyQuaternion(aim);
        world.copy(palm(along,tip)).multiply(a.inverse);
        if(weight)world.slerp(a.pose,weight);
      } else world.copy(a.pose);
      hand.quaternion.copy(fore.getWorldQuaternion(local).invert()).multiply(world);
      if(s>0 || weight)a.contact.close(s>0?1:grasp);
    }
    desired.compose(haft,face,scale);
    placeBlade();
  }
  return function pose(action,t,pitch,swing,low,side=1) {
    if(!blade || blade.scale.x<.001) return;
    // An older preview may still pass its local inspection to the body.
    if(action==='KnifeInspect')action='KnifeHold';
    const slash=action==='Slash',heavy=action==='Stab';
    const draw=action==='KnifeDraw'?1-ease(t,0,.42):0;
    const wind=slash?pulse(t,0,.068,.147):heavy?pulse(t,0,.142,.29):0;
    const strike=slash?pulse(t,.057,.143,.231):heavy?pulse(t,.124,.30,.59):0;
    const follow=slash?pulse(t,.11,.213,.45):heavy?pulse(t,.30,.473,.875):0;
    const cut=slash?follow:0,drive=heavy?strike:0;
    const brace=slash?pulse(t,0,.158,.43):heavy?pulse(t,0,.29,.78):0;
    const {hatchet:axe,keris,warFan}=blade.userData;
    const direction=(axe||keris||warFan)&&slash?side:1;
    const twist=axe && heavy?.035*wind:.114*swing*(1-brace)+direction*(-.23*wind+.285*strike+.234*cut);
    const bend=axe && heavy?.145*wind-.235*strike-.18*follow:-.088*strike;
    rotate(waist,bend,twist,-.047*cut*direction);
    rotate(neck,.069*strike,-twist,0);
    rig.getWorldQuaternion(actor);
    aim.setFromAxisAngle(pitchAxis,pitch).premultiply(actor);
    const factor=rig.getWorldScale(scale).x;
    if(axe||keris||warFan) return swingMelee(action,t,side,factor,swing*(1-brace)*(1-.47*low),keris||warFan);
    for(const {s,upper,fore,hand,inverse} of arms) {
      const right=s>0;
      upper.getWorldPosition(origin);fore.getWorldPosition(elbow);
      const length=origin.distanceTo(elbow)+elbow.distanceTo(hand.getWorldPosition(target));
      // Wrist heights differ by about one palm width. Oppose the stepping leg.
      const pump=s*swing*(1-brace)*(1-.47*low);
      if(right) {
        out.set(.155+.307*wind-.37*strike-.775*cut-.183*drive,
          -.326+.302*wind+.28*strike-.17*follow-.417*draw+.119*pump,
          -.722+.133*wind-.264*strike+.135*cut+.32*draw-.147*pump);
        tip.set(-.54+.47*wind-1.02*strike-.68*cut,.94-.99*cut-.63*drive,-.47-.55*strike-.26*follow);
      } else {
        out.set(-.051-.225*brace,-.172-.288*brace-.096*draw+.088*pump,-.763+.442*brace-.133*pump);
        tip.set(.31,.89,-.29);
      }
      if(out.length()>.975) out.setLength(.975);
      target.copy(out).multiplyScalar(length).applyQuaternion(aim).add(origin);
      elbow.set(s*(.57+.33*wind),-1,.28).applyQuaternion(aim);
      reachArm(upper,fore,hand,target,elbow,null,1);
      hand.getWorldPosition(target);fore.getWorldPosition(elbow);
      along.subVectors(target,elbow).normalize();
      // Permit a small downward deviation while keeping knuckles in line
      // with the forearm. Guide the edge from the shoulder through the cut.
      along.add(out.set(right?-.094-.17*strike:.145,-.159+.267*strike,-.08).applyQuaternion(aim));
      world.copy(palm(along,tip.applyQuaternion(aim))).multiply(inverse);
      hand.quaternion.copy(fore.getWorldQuaternion(local).invert()).multiply(world);
      if(!right) continue;
      hand.quaternion.multiply(grip);
      for(const [joint,rotation] of digits) joint.quaternion.copy(rotation);
      scale.setScalar(factor*data[0]);
      target.sub(out.copy(wrist).multiplyScalar(scale.x).applyQuaternion(world));
      desired.compose(target,world,scale);
      // Keep the driver and its animation tracks intact for weapon swaps.
      placeBlade();
    }
  };
}
