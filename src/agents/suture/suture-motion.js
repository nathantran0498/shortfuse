import {palm as handFrame} from '../hand-poses.js';
import {cordTo,lightTips} from './suture-light.js';
import {Vector3,Quaternion,Euler,MathUtils} from '../../../vendor/three.module.min.js';
import {bindArm} from '../../modes/pvp/case-motion.js';

const v=(x,y,z)=>new Vector3(x,y,z);
const rot=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'));
const ease=(t,a,b)=>MathUtils.smoothstep(t,a,b);
const fingers=['index','middle','ring','little'];
export const isSutureAction=kind=>['warp','rift','tether','echo'].includes(kind);

// Local +Y follows the long fingers. The palm normal is -X on the right
// and +X on the left. The solver shares bone lengths, never a grenade pose.
export function sutureRig(rig,holder) {
  const full=!!rig.getObjectByName('WeaponMount');
  const arms=[bindArm(rig,'L'),bindArm(rig,'R')];
  const tip=rig.getObjectByName('index03R');
  const thumb=rig.getObjectByName('thumb03R');
  const pistol=rig.getObjectByName('USP');
  function show(on) {
    holder.visible=on;pistol.visible=!on;
    if(!on) for(const arm of arms) arm.restore();
  }
  function update(kind,state) {
    // A spectator can switch rigs without rebuilding the ability controller.
    const skin=full?null:rig.getObjectByName('SutureGloveR');
    const fitted=skin?.parent.visible && skin.skeleton;
    const {age,raise,pull,push:cast,drop:fall,open:releaseGrip}=state;
    const draw=1-raise,pulse=Math.sin(age*3.4);
    const lift=.003*pulse-.24*Math.max(draw,fall)-.032*pull-(full?.104:0);
    const depth=(full?-.044:0)+.064*pull+.068*draw;
    function palm(side,x,y,z,yaw,roll,tilt,curls,fan,thumb) {
      const {aim,bend}=arms[side>0?1:0];
      const q=rot(tilt,yaw,-side*roll).multiply(rot(-Math.PI/2,0,0));
      aim(v(x,y+lift,z+depth),q);
      fingers.forEach((finger,i)=>{
        const c=curls[i];
        bend(finger+'01',[-.12,.09,.34,.58][i]+(1.5-i)*fan,side*(.21+c*.47));
        bend(finger+'02',0,side*c);
        bend(finger+'03',0,side*c*.61);
      });
      bend('thumb01',.47+thumb*.37,-side*(.29-thumb*.35));
      bend('thumb02',-.14,side*(.06+thumb*.42));
      bend('thumb03',-.29,side*(.08+thumb*.25));
    }
    const rest=()=>palm(-1,-.29,full?-.38:-.46,-.19,-.24,.2,-1,[.4,.5,.55,.65],0,.25);
    function device(x,y,z,rx,ry,rz) {
      holder.position.set(x,y+lift,z+depth);
      holder.rotation.set(rx,ry,rz,'YXZ');
    }
    if(kind==='warp') {
      // Keep the fingertips around the centre, with the wrists on opposite
      // sides of the sphere. The wind-up draws both hands in before extension.
      const press=Math.max(cast,state.spent?ease(state.windTime,.04,.16):0);
      const squeeze=pull*(1-press);
      const centre=v(.207-.102*press,-.165+.022*press+lift,-.545-.075*press+depth);
      holder.position.copy(centre);
      holder.quaternion.identity();
      for(const [i,arm] of arms.entries()) {
        const sign=i?1:-1;
        const spread=(i?.12:.158)+.013*press+.011*squeeze;
        const target=centre.clone().add(v(sign*(.113+(i?.052:.162)*press),-sign*spread-.045*press*(1-i),.088+.014*draw));
        const frame=handFrame(v(-sign*(.94-.68*press),sign*((i?.15:.005)-.16*press),-1),v(1,0,-sign*.94));
        arm.aim(target,frame,1.05);
        const curl=.22+.26*draw+.045*squeeze-.15*press;
        fingers.forEach((finger,j)=>{
          arm.bend(finger+'01',[-.21,.042,.278,.59][j],sign*(.08+curl*.48));
          arm.bend(finger+'02',0,sign*curl);
          arm.bend(finger+'03',0,sign*curl*.56);
        });
        arm.bend('thumb01',.56,-sign*.13);
        arm.bend('thumb02',-.08,sign*.22);
        arm.bend('thumb03',-.28,sign*.16);
      }
      holder.children[0].visible=!state.spent;
      holder.scale.setScalar(.055*(1+.025*pulse+.09*squeeze)*state.charge*(1-state.fold));
      holder.children[0].userData.sample(age,pull);
      return;
    } else if(kind==='rift') {
      const cut=ease(state.windTime,.032,.232),weight=1-fall;
      const stroke=cut*weight;
      const arm=arms[1];
      const target=v(.203-.123*stroke,-.101+.059*pull-.099*stroke+lift,-.394-.134*stroke+depth);
      const frame=handFrame(v(-.23,1-.41*stroke,-.42-.58*stroke),v(.61,.46,1));
      arm.aim(target,frame,1.1);
      fingers.forEach((f,i)=>{
        const open=i<2;
        arm.bend(f+'01',[-.105,.084,.37,.53][i],open?.082:1.44);
        arm.bend(f+'02',0,open?.036:1.52);
        arm.bend(f+'03',0,open?.022:.98);
      });
      arm.bend('thumb01',-.12,.28);
      arm.bend('thumb02',-.67,.55);
      arm.bend('thumb03',-.51,.38);
      rest();
      holder.position.set(0,0,0);holder.quaternion.identity();holder.scale.setScalar(1);
      const joint=f=>fitted?fitted.getBoneByName('Glove_'+f+'03R'):rig.getObjectByName(f+'03R');
      lightTips(holder.children[0],joint('index'),joint('middle'),fitted?[.021,.021]:[.022,.023],
        age,state.charge*(1+.21*state.burst)*(1-ease(cut,.74,1))*(1-state.fold),cut);
      return;
    } else {
      const thread=kind==='tether';
      const reach=ease(Math.max(age, .7*ease(state.windTime,0,.115)),.22,.71);
      const x=thread?-.122:-.008;
      const y=thread?-.125:-.118-.086*cast;
      const z=thread?-.464:-.479-.058*cast;
      device(x,y,z,.12+(thread?0:.48*cast),thread?-.23:-.21,-.06);
      // Wrap the left fingers around the far side of a 54 mm grip.
      // Anchor the wrist in device coordinates so tilting it cannot break contact.
      const local=(x,y,z)=>v(x,y,z).applyQuaternion(holder.quaternion).add(holder.position);
      const left=arms[0];
      left.aim(local(-.052-releaseGrip*.064,.001,.081),holder.quaternion.clone().multiply(rot(-Math.PI/2,0,0)));
      const grip=[
        [.27,-.69,-.14,-.89,.18,-.68],
        [.32,-.53,-.15,-.94,.02,-.72],
        [.49,-.37,-.14,-.95,-.08,-.75],
        [.75,-.03,-.08,-.70,-.14,-.89]
      ];
      const joint=(arm,finger,a)=>{
        for(let i=0;i<3;i++) arm.bend(finger+'0'+(i+1),a[2*i],a[2*i+1]*(1-releaseGrip*.75));
      };
      fingers.forEach((f,i)=>joint(left,f,grip[i]));
      joint(left,'thumb',[.13,-1.42,-.32,-.88,-.17,-.18]);
      if(thread) {
        const yaw=fitted?1.43:.73+.24*reach;
        palm(1,.017+.242*reach,-.118-.044*reach+.049*reach*(1-ease(state.windTime,0,.14)),-.421+.089*reach-.11*cast,yaw,fitted?-.18:.3,fitted?.31:.12,
          fitted?[.23,.89,1.04,1.16]:[.23,.56,.79,.91],.035,.4);
        joint(arms[1],'index',fitted?[.205,.376,-.121,1.424,.244,.82]:[.07,.44,-.17,1.09,.25,.92]);
        joint(arms[1],'thumb',fitted?[.324,-.277,-.273,.676,-.223,.474]:[.20,-.36,-.10,.40,-.10,.28]);
      } else {
        // Cradle the base on the right palm, then open the fingers to set it down.
        const right=arms[1];
        const q=rot(0,1.19,-1.56).multiply(rot(-Math.PI/2,0,0));
        const seat=local(.039+.089*releaseGrip,-.072,.014);
        const orientation=holder.quaternion.clone().multiply(q);
        right.aim(seat.sub(v(-.021,.072,0).applyQuaternion(orientation)),orientation);
        fingers.forEach((f,i)=>joint(right,f,[-.11+i*.17,.18+i*.02,0,.36+i*.06,0,.21+i*.05]));
        joint(right,'thumb',[.31,-.31,-.11,.49,-.23,.26]);
      }
    }
    const held=kind==='tether'||kind==='echo';
    const size=held?(state.spent?0:1-state.fold):state.size*(.08+.92*state.charge);
    holder.scale.setScalar(size);
    if(kind==='tether' && size>.01) {
      // Keep the animated filament on the pad of the index finger.
      const thread=holder.children[0].userData.thread;
      const indexPad=fitted?fitted.getBoneByName('Glove_index03R'):tip;
      const thumbPad=fitted?fitted.getBoneByName('Glove_thumb03R'):thumb;
      const pinch=indexPad.localToWorld(v(0,fitted?.019:.022,0))
        .lerp(thumbPad.localToWorld(v(0,fitted?.026:.023,0)),.5);
      cordTo(thread,pinch);
    }
  }
  return {show,update};
}
