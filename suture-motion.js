import {Vector3,Quaternion,Euler,MathUtils} from './vendor/three.module.min.js';
import {bindArm} from './case-motion.js?v=suture1';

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
  let age=0;
  function show(on) {
    holder.visible=on;pistol.visible=!on;age=0;
    if(!on) for(const arm of arms) arm.restore();
  }
  function update(kind,dt,release=0) {
    age+=dt;
    const draw=1-ease(age,0,.36),pulse=Math.sin(age*3.4);
    const cast=ease(release,0,.58),fall=ease(release,.58,1);
    const lift=.003*pulse-.22*draw-.18*fall-(full?.104:0);
    const depth=full?-.044:0;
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
      const grip=.34+.42*draw+.035*pulse-.27*cast;
      const x=.242-.057*cast+.035*draw,y=-.159+.07*cast,z=-.365-.095*cast;
      palm(1,x,y,z,.72,.79+.26*(1-draw)-.35*cast,.08+.2*cast,
        [grip*.77,grip,grip*1.13,grip*1.45],.145,.45);
      device(x-.092,y+.09+.006*pulse,z-.085,0,0,0);
      rest();
    } else if(kind==='rift') {
      const y=-.124+.063*Math.sin(Math.PI*cast)-.11*cast;
      palm(1,.228,y,-.36-.08*cast,.64,.34,.1+.39*cast,[.14,.21,1.1,1.17],.065,.57);
      device(.123,y+.053,-.509-.08*cast,0,.6,.14-.38*cast);
      rest();
    } else {
      const thread=kind==='tether';
      const reach=ease(age,.09,.53);
      const x=thread?-.122:-.008;
      const y=thread?-.125:-.118-.086*cast;
      const z=thread?-.464:-.479-.058*cast;
      device(x,y,z,.12+(thread?0:.48*cast),thread?-.23:-.21,-.06);
      // Wrap the left fingers around the far side of a 54 mm grip.
      // Anchor the wrist in device coordinates so tilting it cannot break contact.
      const local=(x,y,z)=>v(x,y,z).applyQuaternion(holder.quaternion).add(holder.position);
      const releaseGrip=ease(release,.31,.88);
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
        const yaw=.73+.24*reach;
        palm(1,.142+.117*reach,-.14-.022*reach,-.332-.11*cast,yaw,.3,.12,
          [.23,.56,.79,.91],.035,.4);
        joint(arms[1],'index',[.07,.44,-.17,1.09,.25,.92]);
        joint(arms[1],'thumb',[.20,-.36,-.10,.40,-.10,.28]);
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
    const size=held?1-ease(release,.42,.92):(1-.65*draw)*(1-ease(release,.03,.51));
    holder.scale.setScalar(size);
    if(kind==='tether' && size>.01) {
      // Keep the animated filament on the pad of the index finger.
      const thread=holder.children[0].userData.thread;
      const pinch=tip.localToWorld(v(0,.022,0)).lerp(thumb.localToWorld(v(0,.023,0)),.5);
      const end=holder.worldToLocal(pinch);
      thread.position.copy(end).multiplyScalar(.5);
      thread.scale.y=end.length();
      thread.quaternion.setFromUnitVectors(v(0,1,0),end.normalize());
    }
  }
  return {show,update};
}
