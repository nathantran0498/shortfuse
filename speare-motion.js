import {Vector3,Quaternion,MathUtils} from './vendor/three.module.min.js';
import {palm,armRig} from './hand-poses.js?v=sutureWeave1';
import {energyModel} from './speare-energy.js';
import {surge} from './speare.js';

const v=(...args)=>new Vector3(...args),q=()=>new Quaternion(),ease=MathUtils.smoothstep;
// Convert the locked world-space dash to the direction in the current view.
// The wrists lag behind acceleration, then catch up during braking.
export function dashLag(dash,yaw) {
  const {x,z,elapsed}=dash;
  const side=x*Math.cos(yaw)-z*Math.sin(yaw),depth=x*Math.sin(yaw)+z*Math.cos(yaw);
  const t=Math.min(1,elapsed/.22);
  const phase=ease(t,0,.32)*(1-ease(t,.58,1));
  return {side,x:-side*phase,z:-depth*phase,phase};
}

export function speareMotion(rig,fpArms) {
  const fp=!!fpArms;
  const arms=['L','R'].map((s,i)=>armRig(rig,s,fpArms?.[i]));
  const world=b=>b.getWorldPosition(v());
  const models={};
  if(!fp) for(const [key,kind] of Object.entries({Q:'shockorb',C:'scrambler',X:'surge'})) {
    const prop=rig.getObjectByName('Speare_'+key);
    prop.clear().add(energyModel(kind));
    models[key]=prop;
  }
  return (key,state,holder,lag,pitch=0)=>{
    const t=state.age,w=state.windTime;
    const ult=key==='X',dash=key==='E';
    const grow=ult?ease(w,0,surge.delay):0;
    const pop=ult?ease(w,surge.delay-.08,surge.delay):0;
    const lower=Math.max(1-state.raise,state.drop);
    const weight=dash?1:Math.max(0,1-lower);
    const basis=fp?q():rig.getWorldQuaternion(q()).multiply(q().setFromAxisAngle(v(1,0,0),pitch));
    const center=fp?v():world(arms[0].shoulder).lerp(world(arms[1].shoulder),.5);
    const span=.164+.093*grow+.048*pop;
    const bob=.005*Math.sin(5*t);
    const pull=state.pull||0,push=state.push||0,follow=state.follow||0;
    const release=ease(w,0,.208),wind=pull*(1-push);
    const down=fp?.31*lower:0;
    const positions=[];
    for(const [i,arm] of arms.entries()) {
      const s=i?1:-1;
      let target,pose,curl=.12,pole=v(s*.83,-1,.38);
      if(dash) {
        target=fp?v(s*.205+lag.x*.138,-.32+.19*lag.phase,-.39+.142*lag.z):
          v(s*.245+lag.x*.209,-.294,-.095+.303*lag.z);
        pose=palm(v(.68*lag.x,-.25,-1+.57*lag.z),v(0,1,.12));
        curl=.28;
      } else if(ult) {
        target=v(s*span,(fp?-.132:-.085)+bob+.04*grow-down,(fp?-.351:-.265)-.055*grow-.078*pop);
        pose=palm(v(-s*(.095+.14*grow),.11,-1),v(0,1,0));
        curl=.088+.171*grow-.21*pop;
      } else if(!i) {
        target=fp?v(-.37,-.54,-.16):v(-.24,-.384+.109*pull,-.111-.14*pull);
        pose=palm(v(-.07,-1,-.38),v(0,.2,-1));
        curl=.29;
      } else if(key==='Q') {
        // Fold the forearm across the chest. Open over the hovering sphere.
        target=v((fp?.22:.137)-.037*release,-.019+bob-down-.043*follow,
          (fp?-.37:-.254)-.186*release+.035*follow);
        pose=palm(v(-1+.76*release,-.08-.12*follow,-.39-.68*release),v(-.29-release,.34,1-release*.77));
        curl=.41*(1-ease(t,.12,.49))+.165-.095*release;
        pole=v(1,-.69,.87);
      } else {
        target=fp?v(.152+.077*wind-.062*push,-.185+.107*wind+.114*push-.06*follow-down,-.345+.049*wind-.21*push):
          v(.209+.212*wind+.122*Math.sin(wind*Math.PI)-.094*push,-.156+.311*wind+.217*push-.14*follow,-.29+.446*wind-.16*push);
        pose=palm(v(-.33+.24*push,.18+.8*wind,-1+1.14*wind),v(1-.7*wind,.26+.85*push,.38));
        curl=.25-.21*push+.17*wind;
        pole=v(1,-.75,.23+wind);
      }
      if(!fp) target.applyQuaternion(basis).add(center);
      arm.move(target,pose,curl,basis,weight,pole);
      positions.push(fp?target:world(arm.hand));
    }
    if(dash) return;
    const prop=fp?holder:models[key];
    const point=positions[1];
    if(ult) point.lerp(positions[0],.5).add(v(0,.012,-.109).applyQuaternion(basis));
    else if(key==='Q') point.add(v(-.103+.079*release,-.097+bob,-.044-.107*release).applyQuaternion(basis));
    else point.add(v(-.036-(fp?.087:.041)*wind,.118+bob-.05*push+.024*wind,-.091-.03*push+(fp?-.019:.103)*wind).applyQuaternion(basis));
    if(!fp) {
      prop.position.copy(rig.worldToLocal(point));
      prop.quaternion.setFromAxisAngle(v(1,0,0),pitch);
    } else { prop.position.copy(point);prop.quaternion.identity(); }
    const visible=weight>0 && (ult || !state.spent);
    if(fp) prop.children[0].visible=visible;
    else prop.visible=visible;
    prop.scale.setScalar(weight);
    prop.children[0].userData.sample(t,w,span);
  };
}
