import {lightTimes,vitraImpulse,projectLight} from '../../agents/vitra/vitra-grip.js';
import {holdCoda} from '../../agents/coda/coda-grip.js';
import {snapPads} from '../../agents/myth/myth-grip.js';
import {palm} from '../../agents/hand-poses.js';
import {usesArmRig} from '../../agents/arm-retarget.js';
import {speareMotion} from '../../agents/speare/speare-motion.js';
import {mythHands} from '../../agents/myth/myth-motion.js';
import {alloyHands,barrageHand} from '../../agents/bastion/bastion-motion.js';
import {Vector3,Quaternion,Euler,MathUtils} from '../../../vendor/three.module.min.js';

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
  // Finger bindings stay on the driver skeleton through outfit changes.
  const joints=new Map();
  function find(name){
    if(!joints.has(name))joints.set(name,rig.getObjectByName(name+side));
    return joints.get(name);
  }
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
  function aim(target,q,maxBend) {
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
      const bend=turn(relaxed,target.clone().sub(goal));
      // A free elbow can move around the edge of the frame to spare the wrist.
      if(maxBend) {
        const angle=bend.angleTo(new Quaternion());
        if(angle>maxBend) bend.slerp(new Quaternion(),1-maxBend/angle);
      }
      fore.quaternion.copy(bend).multiply(roll);
      fore.position.copy(target).sub(hand.p.clone().applyQuaternion(fore.quaternion));
      wrist.quaternion.copy(fore.quaternion).invert().multiply(q);
    }
  }
  function bend(bone,x,z,weight=1) {
    const joint=find(bone);
    joint.quaternion.copy(rest.get(joint).q).slerp(rot(x,0,z),weight);
  }
  function pose(model,reach,press,key,release=0,panel=null,inset=0) {
    // Hold the two side rails with the pads of the thumbs above the rim.
    const right=sign===1;
    const grip=v(sign*((right?.165:.157)-inset),.061,.096);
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
        // Anchor the tap to the moving watch. Convert through the mount
        // rather than the scaled case mesh, as the rig uses metres.
        if(panel) {
          const screen=panel.localToWorld(v((key-3)*.005,0,.008));
          model.parent.worldToLocal(screen).sub(model.position).applyQuaternion(model.quaternion.clone().invert());
          screen.y+=.038*(1-press);
          contact.lerp(screen,.74+.26*press);
        }
        grip.lerp(contact.sub(tip.applyQuaternion(tapQ)),reach);
        grip.y+=.056*Math.sin(Math.PI*reach);
        grip.x+=.033*Math.sin(Math.PI*reach);
        q.slerp(tapQ,reach);
      }
    }
    if(release) {
      grip.x+=sign*.078*release;
      grip.z+=.03*release;
      for(const f of ['index','middle','ring','little']) {
        bend(f+'01',0,sign*.15,release);
        bend(f+'02',0,sign*.19,release);
        bend(f+'03',0,sign*.12,release);
      }
      bend('thumb01',.35,-sign*.42,release);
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
      const unfurl=ease(release,.04*i,1);
      bend(f+'01',[-.11,.02,.22,.42][i]*(1-.36*unfurl),(.25+.053*i)*(1-.67*unfurl));
      bend(f+'02',-.04,(1.04+curl+.045*i)*(1-.91*unfurl));
      bend(f+'03',0,(.89+curl+.054*i)*(1-.9*unfurl));
    }
  }
  function restore() {
    for(const [bone,{p,q}] of rest) {
      bone.position.copy(p);
      bone.quaternion.copy(q);
    }
  }
  function present(target,frame) {
    fore.quaternion.copy(frame);
    wrist.quaternion.identity();
    fore.position.copy(target).sub(hand.p.clone().applyQuaternion(frame));
  }
  function meet(glove,target,weight) {
    const current=glove.localToWorld(v(0,.018,0));
    fore.position.addScaledVector(fore.parent.worldToLocal(target).sub(fore.parent.worldToLocal(current)),weight);
  }
  return {pose,carry,restore,aim,bend,present,meet};
}

const opticalOverlays=new WeakMap();
export function showVitraHands(rig,kind,age,recall=false) {
  if(!(age>=0 && age<lightTimes[kind]) || !usesArmRig(rig,'Vitra')) return;
  if(!opticalOverlays.has(rig)) opticalOverlays.set(rig,vitraImpulse(rig,bindArm(rig,'L'),age=>showAlloyHands(rig,age)));
  const restore=opticalOverlays.get(rig)(kind,age,recall);
  if(kind==='anchor' && recall) snapPads(rig,age*1.48,'Vitra','L');
  return restore;
}

const mythOverlays=new WeakMap();
export function showMythHands(rig,action) {
  if(!mythOverlays.has(rig)) mythOverlays.set(rig,mythHands(rig,bindArm));
  const restore=mythOverlays.get(rig)(action);
  if(action.kind==='haste') snapPads(rig,action.age);
  return restore;
}

const overlays=new WeakMap();
export function showAlloyHands(rig,age) {
  if(!overlays.has(rig)) overlays.set(rig,alloyHands(rig,bindArm));
  return overlays.get(rig)(age);
}

export function bindCase(rig,model) {
  const full=!!rig.getObjectByName('WeaponMount');
  const arms=['L','R'].map(side=>bindArm(rig,side));
  const pistol=rig.getObjectByName('USP');
  rig.getObjectByName('Presentation').add(model);
  model.scale.set(.62,.44,.59);
  model.visible=false;
  let age=0,reach=0,hammer,speare,showing=false;
  function show(active) {
    if(showing===active) return;
    showing=model.visible=active;
    pistol.visible=!active;
    age=reach=0;
    if(!active) for(const arm of arms) arm.restore();
    else update(0,0);
  }
  function device(kind,state,tool) {
    const coda=tool && !full && usesArmRig(rig,'Coda');
    const {age,raise,pull,push,open,drop,burst,follow=0}=state;
    const down=Math.max(1-raise,drop),arc=Math.sin(raise*Math.PI);
    const bob=.003*Math.sin(age*3.2),item=model.children[0];
    const laser=kind==='laser';
    const scout=!full && usesArmRig(rig,'Scout');
    if(kind==='shockorb'||kind==='scrambler'||kind==='surge') {
      speare??=speareMotion(rig,arms);
      speare(kind==='surge'?'X':kind==='shockorb'?'Q':'C',state,model);
      return;
    }
    if(item) {
      const visible=laser?1-drop:state.spent?0:1-state.fold;
      item.visible=visible>0;
      item.scale.copy(item.userData.gripScale).multiplyScalar(visible);
    }
    if(kind==='satchel'||kind==='grenade'||kind==='flash') {
      model.position.set((full?.15:.166)-.094*push-.036*follow,
        (full?-.255:-.155)-.32*down+.105*push-.072*follow+bob,
        (full?-.42:-.386)-.177*push+.032*follow);
      model.rotation.set(.13-.47*down+.32*push-.22*follow,.31-.12*push,.08-.37*push);
      if(coda) return holdCoda(arms,model,tool,state);
      if(scout && kind==='satchel') {
        model.position.y+=.017;
        model.rotation.z+=.11*raise+.13*follow;
        model.rotation.y-=.17*push;
      }
      for(const arm of arms) arm.carry(model,full,kind==='satchel',open);
      return;
    }
    if(kind==='smoke'||kind==='barrage') {
      // Bring the display into view before the opposite index finger taps.
      model.position.set(full?.227:.094,(full?-.217:-.122)-.31*down+bob-.009*push,
        (full?-.596:-.49)+.065*down+.02*pull);
      model.rotation.set(.62-.24*down,-.18,-.33+.26*down-.04*push);
      const panel=rig.getObjectByName('WristProjector');
      if(!full && panel && usesArmRig(rig,'Bastion')) {
        // Present the back of the real left glove. Keep the dial level through
        // the press so the map and the striking hand share one moving target.
        const left=arms[0],right=arms[1],strike=kind==='barrage';
        const forward=v(.88,.24+.15*down,-.34-.24*down).normalize();
        const thumb=v(0,-.88,.52);
        const frame=palm(forward,thumb);
        left.present(v(-.078-.13*down,-.143-.39*down+bob-.012*push,-.421+.086*down),frame);
        for(const [i,f] of ['index','middle','ring','little'].entries()) {
          left.bend(f+'01',.03,-.29-.085*i);
          left.bend(f+'02',0,-.61-.13*i);
          left.bend(f+'03',0,-.39-.1*i);
        }
        left.bend('thumb01',.41,-.32);left.bend('thumb02',0,-.29);
        if(strike) {
          right.restore();
          hammer??=barrageHand(rig,right);
          hammer(panel,state);
        } else {
          const reach=ease(raise,.18,1)*(1-drop);
          right.pose(model,reach,push,1,0,panel);
          const tip=rig.getObjectByName('BastionGloveR').skeleton.getBoneByName('Glove_index03R');
          const tap=ease(state.windTime,.01,.12)*(1-ease(state.windTime,.147,.26));
          const glass=panel.localToWorld(v(-.003,.048*(1-tap),.004+.03*(1-tap)));
          right.meet(tip,glass,reach);
        }
        return;
      }
      if(!full && panel && kind==='barrage') {
        model.position.add(v(.042,-.077-.013*burst,-.066));
        arms[0].pose(model,0,0,0);
        arms[1].restore();
        hammer??=barrageHand(rig,arms[1]);
        hammer(panel,state);
        return;
      }
      arms[0].pose(model,0,0,0);
      arms[1].pose(model,ease(raise,.18,1)*(1-drop),push,kind==='smoke'?1:5,0,rig.getObjectByName('WristProjector'));
      return;
    }
    const wall=kind==='wall'||kind==='camera'||kind==='atomizer',throwing=kind==='trap';
    const lift=laser?.039:throwing?.09:wall?.048:kind==='lock'?-.14:-.082;
    const extend=laser?.035:throwing?.147:wall?.108:.076;
    model.position.set((full?.105:.062)+.024*down-.033*push,
      (full?-.288:laser?-.16:-.212)-.29*down+bob+.017*arc-.025*pull+lift*push-.04*follow,
      (full?-.46:-.496)+.096*down+.055*pull-extend*push+(laser?.058*burst:0));
    model.rotation.set((laser?.76:.58)-.29*down-.22*pull+(laser?.16*burst:(wall?.31:-.26)*push),
      -.09+.08*push-.11*follow,-.063+.104*pull-.053*arc-.13*follow);
    if(coda) return holdCoda(arms,model,tool,state);
    if(!full && usesArmRig(rig,'Amore') && ['atomizer','perfume','wild'].includes(kind)) {
      // The backplate, bottle and diffuser each have a different grip width.
      const seat=ease(raise,.12,.93);
      const inset=kind==='atomizer'?.035:kind==='perfume'?.031:.007;
      model.position.y+=seat*(kind==='wild'?.032:.052);
      model.position.z-=.032*seat;
      model.rotation.x-=seat*(kind==='atomizer'?.16:.32);
      if(kind==='atomizer'){
        // Tilt the flower around its hub, independently of the wrist pose.
        item.rotation.x=-.7*seat;
        item.position.set(0,.02*seat,.089*seat);
      }
      for(const [i,arm] of arms.entries())
        arm.pose(model,0,0,0,ease(open,i?.14:.08,1),null,inset+(i?.006:0));
      return;
    }
    if(scout && (kind==='drone'||throwing)) {
      const drone=kind==='drone';
      // Maintain contact with the wheels / rails until the simulation
      // hands off the prop. Lead the release with the supporting thumb.
      const seat=ease(raise,.15,.98);
      model.position.y+=seat*(drone?.042:.031)+.024*pull;
      model.position.z-=.032*seat;
      model.rotation.x+=.11*pull-(drone?.17:.09)*follow;
      model.rotation.z+=.056*arc-.074*pull;
      for(const [i,arm] of arms.entries()) {
        const spread=ease(open,i?.21:.12,.96);
        arm.pose(model,0,0,0,spread,null,drone?-.013:.018);
      }
      return;
    }
    const inset=kind==='drone'?-.012:kind==='wall'||laser?0:.013;
    for(const arm of arms) arm.pose(model,0,0,0,laser?0:open,null,inset);
  }
  function update(dt,t) {
    if(!model.visible) return;
    age+=dt;
    const draw=1-ease(age,0,.39);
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
    model.position.y+=.002*Math.sin(age*3)-.003*press;
    for(const arm of arms) arm.pose(model,reach,press,key);
  }
  function optical(kind,state) {
    if(full || !usesArmRig(rig,'Vitra')) return false;
    projectLight(arms,model,kind,state);
    return true;
  }
  function defuse(terminal,elapsed,progress) {
    model.visible=false;
    if(terminal.root.parent!==model.parent) model.parent.add(terminal.root);
    terminal.pose(full,arms,elapsed,progress);
  }
  return {show,update,device,optical,defuse};
}
