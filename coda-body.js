import {Euler,MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';
import {armRig,palm} from './hand-poses.js';
import {heldCoda} from './coda-devices.js?v=sonic2';
import {brace} from './coda-motion.js?v=sonic2';

const v=(...args)=>new Vector3(...args),world=joint=>joint.getWorldPosition(v());
const ease=MathUtils.smoothstep;
// Cylinder grip measured from Coda's knuckles, with independent thumb opposition.
const canisterCurl=[.57215,.57925,.54091,.48709,.92722];
const thumbAngles=[[.557,-.95056],[-.06542,.10719],[.02511,.06564]];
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
      const {push}=state;
      const hand=arms[1],frame=palm(v(-.43+.36*push,.17-.46*follow,-1),v(.08,1,.13));
      const fingers=canisterCurl.map((curl,i)=>MathUtils.lerp(curl,.1+.025*i,open));
      const lift=ease(raise,0,.55),pinch=lift*(1-drop);
      hand.move(at(.234-.12*push,-.16+bob+.16*push-.075*follow-.16*(1-raise),-.34-.16*push+.108*(1-raise)),
        frame,fingers,basis,pinch,v(1,-1,.31));
      for(const [j,[x,z]] of thumbAngles.entries()){
        const weight=pinch*(1-open);
        hand.digits[4][j].quaternion.premultiply(new Quaternion().setFromEuler(new Euler(x*weight,0,z*weight)));
      }
      const base=world(hand.digits[0][0]).lerp(world(hand.digits[3][0]),.5);
      place(base.add(v(-.071,-.0077,-.01545).applyQuaternion(frame).applyQuaternion(basis)),
        frame.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),Math.PI/2)));
      if(lift<.97)m.visible=false;
      return;
    }
    const disc=key==='Q',ult=key==='X';
    const {load,strike,beat,shake}=ult?brace(state):{load:0,strike:0,beat:0,shake:0};
    const push=ult?strike:disc?state.push:ease(t,0,.15)*(1-ease(t,.16,.39));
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
