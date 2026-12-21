import {Euler,MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';
import {bindArm} from './case-motion.js?v=speare1';

const smooth=MathUtils.smoothstep;
const vec=(...args)=>new Vector3(...args);
const rot=(...args)=>new Quaternion().setFromEuler(new Euler(...args,'YXZ'));
const fingers=['index','middle','ring','little'];

export const isSandTool=kind=>['sandwall','quicksand','sandorb','sandstorm'].includes(kind);

// Wrist positions are in Presentation space. Palm normals point inward at
// zero roll. The elbow solver distributes twist between forearm and wrist.
export function duneRig(rig,holder) {
  const full=!!rig.getObjectByName('WeaponMount');
  const left=bindArm(rig,'L'),right=bindArm(rig,'R');
  const gun=rig.getObjectByName('USP');
  const base=rot(-Math.PI/2,0,0);
  function palm(side,position,yaw,roll,tilt,curl,fan,open) {
    const arm=side>0?right:left;
    const q=rot(tilt,yaw,-side*roll).multiply(base);
    arm.aim(position,q);
    for(let i=0;i<4;i++) {
      const finger=fingers[i],bend=curl*(.76+i*.16);
      arm.bend(finger+'01',[-.12,.09,.34,.58][i]+(1.5-i)*fan,side*(.13+.43*bend));
      arm.bend(finger+'02',-.025,side*bend);
      arm.bend(finger+'03',0,side*bend*.62);
    }
    arm.bend('thumb01',.68-.28*open,-side*(.12+.24*open));
    arm.bend('thumb02',-.11,side*(.36-.25*open));
    arm.bend('thumb03',-.31,side*(.23-.14*open));
  }
  function update(kind,state) {
    const {age,raise,charge,pull,push,open,drop,burst,follow=0}=state;
    const size=kind==='quicksand'?(state.spent?0:1-state.fold):state.size;
    const down=1-raise,breath=Math.sin(age*3.7);
    const y=.004*breath-(full?.103:0)-(full?.20:.27)*Math.max(down,drop);
    const z=(full?-.035:0)+.083*down+.07*drop;
    const sweep=Math.sin(raise*Math.PI);
    const curl=.36+.39*down+.24*pull-.28*open+.022*breath;
    const model=holder.children[0];
    holder.visible=true;
    gun.visible=false;
    holder.rotation.set(0,0,0);
    if(kind==='quicksand') {
      // A weighted underarm toss. Keep the pouch seated in the grip until
      // the knuckles uncurl, then let the wrist follow the arc.
      holder.position.set(.166+.05*pull-.095*push+.031*down-.032*follow,
        y-.137-.054*pull+.097*push-.058*follow,z-.386+.087*pull-.143*push);
      holder.rotation.set(.13-.46*pull+.39*push-.38*follow,.36-.28*push,.08+.23*pull-.32*push-.15*follow);
      model.position.y=.033;
      right.carry(holder,full,true,open);
      left.carry(holder,full,true);
    } else if(kind==='sandstorm') {
      // Opposing palms compress the vortex, then spread apart.
      const spread=.203+.089*down-.038*pull+.138*push;
      for(const side of [-1,1]) {
        const delay=side<0?.032*sweep:0;
        palm(side,vec(side*spread,y-.157-delay-.035*pull+.044*push,z-.386+.056*pull-.091*push+delay),
          side*(.66+.22*pull-.38*push),.69+.26*charge-.59*push,.12-.18*pull+.27*push,curl,.11,open);
      }
      holder.position.set(0,y-.073+.008*breath-.03*pull+.058*push,z-.478+.058*pull-.12*push);
    } else {
      const wall=kind==='sandwall';
      const x=(wall?.254:.223)+.039*down+.029*pull-.096*push-.031*sweep-.035*follow;
      const h=y-(wall?.145:.165)+.032*sweep-.025*pull+.064*push-.034*follow;
      const depth=z-.35+.065*pull-.134*push;
      // Q sweeps the palm upright. E rolls palm-up to loft the sphere.
      palm(1,vec(x,h,depth),.68-.37*push+.21*pull,
        (wall?.35:1.18)*charge+.18*down-.24*push-.22*follow,
        (wall?.33:.055)+.12*raise+(wall?.53:.27)*push,
        wall?curl*.61:curl,.105+.05*open,open);
      holder.position.set(x-(wall?.176:.097),h+(wall?.083:.088)+.005*breath,depth-.098-.015*push);
      holder.rotation.set(.12*pull,.26*Math.sin(age*1.7),wall?.24*down:age*.53);
      if(wall) {
        palm(-1,vec(-.236+.105*sweep-.058*push,y-.248-.17*charge+.115*sweep,
          z-.344-.053*push),-.72,.6,.08,curl*.85,.08,open);
      } else left.carry(holder,full,false);
    }
    const growth=kind==='quicksand'?smooth(raise,.34,.64):.04+.96*charge;
    model.scale.setScalar(growth*size*(1+.16*pull+.025*breath));
    model.visible=size>0;
    holder.children[1].userData.update(kind,age,charge,pull,burst,size);
  }
  function hide(){
    holder.visible=false;
    gun.visible=true;
    left.restore();right.restore();
  }
  return {hide,update};
}
