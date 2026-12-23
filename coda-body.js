import {MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';
import {armRig,palm} from './hand-poses.js';
import {heldCoda} from './coda-devices.js?v=sonic2';
import {brace} from './coda-motion.js?v=sonic2';

const v=(...args)=>new Vector3(...args),world=joint=>joint.getWorldPosition(v());
const ease=MathUtils.smoothstep;
const devices={Q:'footdisc',C:'interrupter',E:'sensor',X:'aftershock'};

// The weapon driver has a different arm span. Attach the electronics to
// the native hands, keeping all shoulder, elbow and finger lengths intact.
export function codaBody(rig,mount) {
  const arms=['L','R'].map(side=>armRig(rig,side)),models=new Map();
  let active;
  function pose(key,state,pitch) {
    if(active) active.visible=false;
    mount.visible=!state;
    if(!state) return;
    if(!models.has(key)) {
      const m=heldCoda(devices[key]);
      m.name='Coda_'+key;
      models.set(key,m);rig.add(m);
    }
    const m=active=models.get(key);
    const {raise,drop,age,windTime:t,spent,open,follow}=state;
    const grip=raise*(1-drop),bob=.006*Math.sin(age*4);
    const basis=rig.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),pitch));
    const origin=world(arms[0].shoulder).lerp(world(arms[1].shoulder),.5);
    const at=(x,y,z)=>v(x,y,z).applyQuaternion(basis).add(origin);
    const place=(p,q)=>{
      m.position.copy(rig.worldToLocal(p));
      m.quaternion.copy(rig.getWorldQuaternion(new Quaternion()).invert()).multiply(basis).multiply(q);
      m.visible=grip>.12 && (!spent||key==='X');
    };
    if(key==='C') {
      const wind=ease(t,0,.23)*(1-ease(t,.23,.4)),push=ease(t,.24,.41)*(1-ease(t,.43,.72));
      const hand=arms[1],frame=palm(v(-.43+.36*push,.17+1.21*wind-.48*follow,-1),v(.08,1,.13));
      hand.move(at(.234+.14*wind-.12*push,-.16+bob+.34*wind+.185*push,-.34+.47*wind-.18*push),
        frame,.84-.74*open,basis,grip,v(1,-1+.96*wind,.31));
      const base=world(hand.digits[0][0]).lerp(world(hand.digits[3][0]),.5);
      place(base.add(v(-.043,.018,0).applyQuaternion(frame).applyQuaternion(basis)),
        frame.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),Math.PI/2)));
      return;
    }
    const disc=key==='Q',ult=key==='X';
    const {load,strike,beat,shake}=ult?brace(state):{load:0,strike:0,beat:0,shake:0};
    const push=ult?strike:ease(t,0,disc?.14:.15)*(1-ease(t,.16,.39));
    const center=v(shake,-.173+bob+(ult?.045+.072*load-.07*strike:disc?-.173*push:.095*push),
      -.403-.116*push+.058*load+.028*beat);
    const tilt=new Quaternion().setFromAxisAngle(v(1,0,0),.32+.17*load-.34*push);
    place(at(center.x,center.y,center.z),tilt);
    m.userData.charge?.(state);
    for(const [i,hand] of arms.entries()) {
      const sign=i?1:-1,release=ult?0:open;
      const offset=v(sign*(.142+.075*release),.029,.088+.048*release).applyQuaternion(tilt).add(center);
      const frame=palm(v(-sign*.57,-.21-.28*release,-1),v(-sign*.26,1,.15));
      hand.move(at(offset.x,offset.y,offset.z),tilt.clone().multiply(frame),
        [.39,.52,.61,.67,.28].map(c=>c*(1-.87*release)),basis,grip,v(sign,-1,.24));
    }
  }
  pose.dispose=()=>{
    mount.visible=true;
    for(const m of models.values()){m.removeFromParent();m.userData.dispose();}
  };
  return pose;
}
