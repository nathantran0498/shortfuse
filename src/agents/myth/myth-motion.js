import {Vector3,Quaternion,MathUtils,TorusGeometry,MeshBasicMaterial,Mesh,AdditiveBlending} from '../../../vendor/three.module.min.js';
import {updateMythAura} from './myth-aura.js';
import {handOverlay,palm,reachArm} from '../hand-poses.js';
import {mythTimes} from '../hand-actions.js';

const v=(...a)=>new Vector3(...a),q=()=>new Quaternion(),ease=MathUtils.smoothstep;
const axes=['Index','Mid','Ring','Pinky','Thumb'],digits=['index','middle','ring','little','thumb'];

function direct(bone,dir,weight) {
  const local=dir.applyQuaternion(bone.parent.getWorldQuaternion(q()).invert()).normalize();
  const delta=q().setFromUnitVectors(v(0,1,0).applyQuaternion(bone.quaternion),local);
  bone.quaternion.premultiply(q().slerp(delta,weight));
}

// Match the pads of the two fingers before letting the middle finger slip
// past the thumb. Segment lengths come from each rig, including its scale.
function pinch(chain,pad,tip,pole,weight) {
  const [base,mid,end]=chain;
  const last=mid.getWorldPosition(v()).distanceTo(end.getWorldPosition(v()))*.78;
  reachArm(base,mid,end,pad.clone().addScaledVector(tip,-last),pole,null,weight);
  direct(end,tip,weight);
}

function mythArm(rig,side,fp) {
  const sign=side==='R'?1:-1;
  const find=name=>rig.getObjectByName(side+'_'+name);
  const hand=fp?rig.getObjectByName('wrist'+side):find('Hand');
  const chain=fp?null:[find('Upperarm'),find('Forearm'),hand];
  const joints=axes.map((name,i)=>[1,2,3].map(n=>fp?rig.getObjectByName(digits[i]+'0'+n+side):find(name+n)));
  // The scan's two wrists have different bind rolls. Derive the thumb axis
  // from the knuckles rather than mirroring either wrist's Euler angles.
  const thumb=joints[0][0].position.clone().sub(joints[3][0].position);
  const frame=fp?q():palm(v(0,1,0),thumb);
  const correction=frame.clone().invert();

  return ({kind,age:t},lift)=>{
    let forward,up,target;
    const snap=kind==='haste' && sign>0;
    const flick=ease(t,.21,.262),settle=ease(t,.263,.357);
    const sweep=ease(t,.154,.36),swing=Math.sin(sweep*Math.PI);
    const extend=ease(t,.06,.365),lock=ease(t,.5,.61);
    if(kind==='jump') {
      // Outward sweep, then press down through takeoff. Palms face the floor.
      forward=v(sign*(.24+.52*sweep),.035-.19*swing,-1);
      up=v(-sign,0,-.24-.52*sweep);
      target=fp?v(sign*(.105+.194*sweep),-.072-.117*sweep,-.381+.034*sweep):
        v(sign*(-.013+.243*sweep),-.104-.213*sweep,-.275+.173*sweep);
    } else if(snap) {
      const whip=flick-.55*settle;
      forward=v(-.37-.41*whip,.88-.37*whip,-.37);
      up=v(-.5,.1,.93);
      target=fp?v(.124-.037*whip,-.119-.043*whip,-.36-.047*whip):
        v(.012-.06*whip,.015-.047*whip,-.314-.05*whip);
    } else if(sign>0) {
      forward=v(-.35,.57-.36*extend+.12*lock,-1);
      up=v(-1,.12+.29*extend,.36);
      target=fp?v(.181-.057*extend,-.17+.078*extend-.027*lock,-.267-.181*extend+.039*lock):
        v(.097-.078*extend,-.107+.143*extend-.033*lock,-.268-.196*extend+.029*lock);
    } else {
      forward=v(-.1,-.94,-.38);up=v(0,.1,-1);
      target=fp?v(-.31,-.43,-.24):v(-.082,-.38,-.14);
    }
    const grip=palm(forward,up).multiply(correction);
    if(fp) fp.aim(target,grip);
    else {
      const basis=rig.getWorldQuaternion(q());
      const goal=target.applyQuaternion(basis).add(chain[0].getWorldPosition(v()));
      reachArm(...chain,goal,v(sign*.71,-.9,.55).applyQuaternion(basis),basis.multiply(grip),lift);
    }
    const orient=hand.getWorldQuaternion(q()).multiply(frame);
    const dir=(x,y,z)=>v(x,y,z).normalize().applyQuaternion(orient);
    const weight=fp?1:lift;
    for(const [i,finger] of joints.entries()) {
      let curl=.18+.047*i;
      if(snap) curl=[.15+.16*flick,.32+.68*flick,.82,.91][i];
      else if(kind==='jump') curl=.055+.07*swing;
      else if(sign>0) curl=.26-.21*extend+.49*lock;
      for(const [j,bone] of finger.entries()) {
        const angle=[1.24,2.56,3.42][j]*curl;
        const direction=i===4?dir(-sign*.53,.86,snap?.15+.65*flick:.59):
          dir(-sign*Math.sin(angle),Math.cos(angle),(.16-.106*i)*(1-curl));
        direct(bone,direction,weight);
      }
    }
    if(snap) {
      const touch=weight*ease(t,.068,.166)*(1-ease(t,.21,.253));
      if(touch>0) {
        const pad=joints[4][0].getWorldPosition(v()).add(v(-.016,.065,-.012).applyQuaternion(orient));
        pinch(joints[1],pad,dir(-.76,-.65,0),dir(0,1,0),touch);
        pinch(joints[4],pad,dir(.49,.87,0),dir(-1,0,0),touch);
      }
    }
  };
}
function animate(rig,bindArm) {
  const arms=['R','L'].map(s=>mythArm(rig,s,bindArm?.(rig,s)));
  return action=>{
    const {kind,age:t}=action,end=mythTimes[kind];
    const lift=ease(t,0,kind==='boost'?.18:.121)*(1-ease(t,end-(kind==='boost'?.145:.111),end));
    for(const arm of arms) arm(action,lift);
    return lift;
  };
}
export const mythBody=rig=>animate(rig);
export const mythHands=(rig,bindArm)=>handOverlay(rig,animate(rig,bindArm));

const ring=new TorusGeometry(.063,.0028,6,40);
const light=new MeshBasicMaterial({color:0xffce68,blending:AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false});
export function assembleGlove(cuff,palmPlate,side,lining) {
  const scan=new Mesh(ring,light);
  scan.rotation.x=Math.PI/2;
  const core=cuff.children.slice(0,5),plates=cuff.children.slice(5);
  const rest=palmPlate.scale.clone();
  cuff.add(scan);
  // Store the sampler on the actual cuff. It is discarded on a sleeve change.
  cuff.userData.form=t=>{
    t-=side==='L'?.052:0;
    const grow=ease(t,.112,.438);
    for(const [i,m] of core.entries()) {
      if(i===0) {
        m.scale.y=.152*grow;
        m.position.y=-.173+.076*grow;
      }
      m.visible=i===0?grow>0:i<3?t>=.12:t>=.374;
    }
    for(const [i,m] of plates.entries()) {
      const u=ease(t,.174+.044*i,.398+.044*i);
      m.visible=u>0;
      m.scale.set(u,u,u);
      const d=.041*(1-u);
      m.position.set(d*Math.sin(m.rotation.y),.032*(1-u),d*Math.cos(m.rotation.y));
    }
    scan.visible=t>.11 && t<.65;
    scan.position.y=-.17+.17*ease(t,.11,.65);
    scan.scale.setScalar((1-.26*ease(t,.11,.65))*(1+.05*Math.sin(40*t)));
    const seal=ease(t,.395,.63);
    if(lining) {
      lining.visible=seal>0;
      lining.userData.seal.value=seal;
    }
    palmPlate.visible=seal>0;
    palmPlate.scale.copy(rest).multiplyScalar(seal);
  };
}
export function updateGloves(rig,kit,dt=0) {
  if(!rig.userData.power?.length)return;
  const cast=kit?.mythGesture;
  const time=cast?.kind==='boost'?cast.age:mythTimes.boost;
  for(const part of rig.userData.power||[]) part.visible=!!kit?.boost;
  for(const part of rig.userData.cuffs) {
    if(part.name==='OverdriveMist'||part.name==='OverdriveAura')updateMythAura(part,!!kit?.boost,time,dt);
    if(part.userData.seal && !kit?.boost)part.visible=false;
  }
  if(kit?.boost)for(const part of rig.userData.power)part.userData.form?.(time);
}
