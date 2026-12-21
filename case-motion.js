import {Vector3,Quaternion,Euler,MathUtils} from './vendor/three.module.min.js';

const v=(x,y,z)=>new Vector3(x,y,z);
const rot=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'));
const ease=(t,a,b)=>MathUtils.smoothstep(t,a,b);
const turn=(a,b)=>new Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
export const taps=[.68,1.04,1.33,1.68,2.08,2.39,2.69,3.04];

export function plantSounds(from,to,play) {
  for(const at of taps) if(from+1e-8<at && to+1e-8>=at) play('tap');
  if(from+1e-8<3.27 && to+1e-8>=3.27) play('confirm');
}

// Both hand rigs use the same finger lengths. The full body also needs the
// elbow to stay connected to the shoulder as the chest leans forward.
export function bindArm(rig,side) {
  const find=name=>rig.getObjectByName(name+side);
  const upper=find('UpperArm'),fore=find('forearm'),wrist=find('wrist');
  const sign=side==='R'?1:-1;
  const rest=new Map();
  function remember(bone) {
    rest.set(bone,{p:bone.position.clone(),q:bone.quaternion.clone()});
  }
  if(upper) remember(upper);
  fore.traverse(remember);
  const elbow=rest.get(fore),hand=rest.get(wrist);
  const shoulder=upper && upper.position.clone().add(upper.parent.position)
    .sub(rig.getObjectByName('WeaponMount').position);
  const index=['index03','index02','index01','indexmeta'].map(find);
  function aim(target,q) {
    // Let the forearm carry the roll so the wrist skin never twists into a knot.
    const roll=q.clone().multiply(hand.q.clone().invert());
    const relaxed=hand.p.clone().applyQuaternion(roll);

    if(upper) {
      const offset=target.clone().sub(shoulder);
      const d=offset.length(),dir=offset.normalize();
      const a=elbow.p.length(),b=hand.p.length();
      const along=(d*d+a*a-b*b)/(2*d);
      const pole=v(sign*.74,-1,.53);
      const bend=pole.addScaledVector(dir,-dir.dot(pole)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(dir,along);
      upper.quaternion.copy(turn(elbow.p,bend));
      const lower=turn(relaxed,target.clone().sub(shoulder).sub(bend)).multiply(roll);
      fore.quaternion.copy(upper.quaternion).invert().multiply(lower);
      wrist.quaternion.copy(lower).invert().multiply(q);
    } else {
      const goal=v(sign*.44,-.375,-.085);
      fore.quaternion.copy(turn(relaxed,target.clone().sub(goal))).multiply(roll);
      fore.position.copy(target).sub(hand.p.clone().applyQuaternion(fore.quaternion));
      wrist.quaternion.copy(fore.quaternion).invert().multiply(q);
    }
  }
  function bend(bone,x,z,weight=1) {
    const joint=find(bone);
    joint.quaternion.copy(rest.get(joint).q).slerp(rot(x,0,z),weight);
  }
  function pose(model,reach,press,key) {
    // Hold the two side rails with the pads of the thumbs above the rim.
    const right=sign===1;
    const grip=v(sign*(right?.165:.157),.061,.096);
    const q=rot(-2.16,0,0);
    if(!right) {
      bend('thumb01',.53,-.38);
      bend('thumb02',-.03,-.43);
      bend('thumb03',-.28,-.23);
    } else {
      bend('thumb01',.96,.03);
      bend('thumb02',.14,.45);
      bend('thumb03',-.44,.19);
      bend('index01',-.14,.51);
      bend('index02',-.04,1.12);
      bend('index03',.04,.92);
      if(reach>0) {
        // Open the index finger, curl the other three and solve the wrist
        // backwards from the moving fingertip, in case-local coordinates.
        const tapQ=rot(-.21,-.50,1.61);
        const open=[rot(.11,0,.14),rot(-.04,0,.46+.18*press),rot(-.09,0,.19)];
        for(let i=0;i<3;i++) index[i].quaternion.slerp(open[i],reach);
        bend('thumb01',.14,-.38,reach);
        bend('thumb02',-.18,-.62,reach);
        bend('thumb03',-.36,-.21,reach);
        const tip=v(0,.026,0);
        for(const bone of index) tip.applyQuaternion(bone.quaternion).add(bone.position);
        const contact=v((key-3.5)*.027*model.scale.x,.16*model.scale.y+.026-.022*press,.07*model.scale.z);
        grip.lerp(contact.sub(tip.applyQuaternion(tapQ)),reach);
        grip.y+=.056*Math.sin(Math.PI*reach);
        grip.x+=.033*Math.sin(Math.PI*reach);
        q.slerp(tapQ,reach);
      }
    }
    const target=grip.applyQuaternion(model.quaternion).add(model.position);
    aim(target,model.quaternion.clone().multiply(q));
  }
  function carry(model,full,bag,release=0) {
    if(sign<0) {
      // Relax the free arm alongside the torso, below the first-person lens.
      aim(full?v(-.275,-.49,-.155):v(-.39,-.54,-.18),rot(-2.55,.18,-.16));
      for(const f of ['index','middle','ring','little']) {
        bend(f+'01',0,-.17);bend(f+'02',0,-.32);bend(f+'03',0,-.18);
      }
      return;
    }
    const q=rot(-1.46-.36*release,-.09,.015);
    const centre=v(-.032,.114,-.008).applyQuaternion(q);
    const target=v(0,bag?.034:.041,0).sub(centre).applyQuaternion(model.quaternion).add(model.position);
    aim(target,model.quaternion.clone().multiply(q));
    bend('thumb01',.71-.38*release,-.12);bend('thumb02',.13,.42-.32*release);bend('thumb03',-.36,.26-.2*release);
    for(const [i,f] of ['index','middle','ring','little'].entries()) {
      const curl=bag?.10:0;
      bend(f+'01',[-.11,.02,.22,.42][i],.25+.053*i);
      bend(f+'02',-.04,(1.04+curl+.045*i)*(1-.91*release));
      bend(f+'03',0,(.89+curl+.054*i)*(1-.9*release));
    }
  }
  function restore() {
    for(const [bone,{p,q}] of rest) {
      bone.position.copy(p);
      bone.quaternion.copy(q);
    }
  }
  return {pose,carry,restore,aim,bend};
}

export function bindCase(rig,model) {
  const full=!!rig.getObjectByName('WeaponMount');
  const arms=['L','R'].map(side=>bindArm(rig,side));
  const pistol=rig.getObjectByName('USP');
  rig.getObjectByName('Presentation').add(model);
  model.scale.set(.62,.44,.59);
  model.visible=false;
  let age=0,reach=0;
  function show(active) {
    if(model.visible===active) return;
    model.visible=active;
    pistol.visible=!active;
    age=reach=0;
    if(!active) for(const arm of arms) arm.restore();
    else update(0,0);
  }
  function update(dt,t,project=false,oneHand=null,placing=false,release=0) {
    if(!model.visible) return;
    age+=dt;
    const draw=1-ease(age,0,.39);
    if(oneHand) {
      model.position.set(full?.15:.166,(full?-.255:-.155)-.31*draw+.002*Math.sin(age*3),full?-.42:-.386);
      model.rotation.set(.13-.47*draw,.36,.08+.14*draw);
      const extend=Math.sin(release*Math.PI);
      model.position.y+=.07*extend;
      model.position.z-=.14*extend;
      model.position.x-=.045*extend;
      for(const arm of arms) arm.carry(model,full,oneHand==='satchel',ease(release,0,.48));
      return;
    }
    const lower=ease(t,3.41,3.98);
    const focus=ease(t,.06,.54)*(1-lower);
    reach=t?ease(t,.24,.59)*(1-ease(t,3.13,3.52)):Math.max(0,reach-dt*5);
    let press=0,key=0;
    for(const [i,at] of taps.entries()) {
      press+=ease(t,at-.12,at)*(1-ease(t,at+.032,at+.14));
      if(i) key+=ease(t,taps[i-1]+.04,at-.06);
    }
    if(full) {
      model.position.set(.105,-.288-.15*draw-.255*lower,-.49+.18*draw+.035*lower);
      model.rotation.set(.72+.15*focus-.32*lower,0,0);
    } else {
      model.position.set(.035-.074*focus,-.165-.29*draw+.031*focus-.28*lower,-.515+.12*draw-.065*lower);
      model.rotation.set(.84+.13*focus-.35*draw-.49*lower,-.05+.09*focus,-.047+.063*focus);
    }
    if(placing && !full) {
      model.position.set(.084,-.257-.26*draw,-.535+.08*draw);
      model.rotation.set(.56,-.13,-.06);
    }
    if(project) {
      // Raise the wrist display. The free hand points to its controls.
      model.position.set(full?.125:-.005,(full?-.254:-.145)-.31*draw,full?-.46:-.51);
      model.rotation.set(.62,-.18,-.33);
      reach=1-draw;key=0;
    }
    model.position.y+=.002*Math.sin(age*3)-.003*press;
    for(const arm of arms) arm.pose(model,reach,press,key);
  }
  return {show,update};
}
