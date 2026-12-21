import {Euler,MathUtils,Quaternion,Vector3} from './vendor/three.module.min.js';
import {bindArm} from './case-motion.js?v=dune1';

const smooth=MathUtils.smoothstep;
const vec=(...args)=>new Vector3(...args);
const rot=(...args)=>new Quaternion().setFromEuler(new Euler(...args,'YXZ'));
const fingers=['index','middle','ring','little'];

// Seconds from equip to ready, commitment to release, and follow-through.
// Players, full-body bots and spectating hands sample the same clock.
const moves={
  sandwall: {ready:.38,wind:.14,recover:.32},
  quicksand:{ready:.33,wind:.16,recover:.31},
  sandorb:  {ready:.40,wind:.14,recover:.33},
  sandstorm:{ready:.53,wind:.23,recover:.43}
};
export const isSandTool=kind=>Object.hasOwn(moves,kind);
// The body stays in view while the first-person hands travel below the lens.
// Blend from the live grip into IK, then into frame zero of the actual draw.
export function sandTransitions(scene,clips) {
  const bones=[];
  for(const side of ['L','R']) for(const arm of ['UpperArm','forearm','wrist']) {
    const bone=scene.getObjectByName(arm+side);
    bones.push({bone,from:new Quaternion(),to:new Map()});
  }
  for(const [slot,name] of [[1,'AKDraw'],[2,'Draw'],[3,'KnifeDraw']]) {
    const clip=clips.find(c=>c.name===name);
    for(const {bone,to} of bones) {
      const track=clip?.tracks.find(t=>t.name===bone.name+'.quaternion');
      if(track) to.set(slot,new Quaternion().fromArray(track.values));
    }
  }
  return slot=>{
    for(const {bone,from} of bones) from.copy(bone.quaternion);
    return (raise,drop)=>{
      const enter=1-smooth(raise,0,.59),exit=smooth(drop,.04,1);
      if(!enter && !exit) return;
      for(const {bone,from,to} of bones) {
        bone.quaternion.slerp(from,enter);
        if(exit && to.has(slot)) bone.quaternion.slerp(to.get(slot),exit);
      }
    };
  };
}
export function sandAction(kind,actor) {
  const blend=actor?.sandTransitions?.(actor.motion.slot);
  const {ready,wind,recover}=moves[kind];
  const lower=.105;
  let age=0,start=Infinity,abort=Infinity,spent=false;
  return {
    get lowering(){return age<lower;},
    get dip(){return smooth(age,0,lower);},
    commit(){if(!spent && abort===Infinity) start=Math.min(start,Math.max(age,ready));},
    retract(){if(!spent && abort===Infinity) abort=age;},
    advance(dt,cast){
      age+=dt;
      if(abort!==Infinity) return age-abort<.17;
      if(!spent && age+1e-8>=start+wind) {
        spent=true;
        if(!cast()) return false;
      }
      return age<start+wind+recover;
    },
    sample(){
      const t=Math.min(age,abort),after=t-start-wind;
      const fold=smooth(age-abort,0,.17);
      return {
        age:t,blend,raise:smooth(t,lower,ready),charge:smooth(t,lower+.045,ready),
        pull:smooth(t-start,0,wind*.46)*(1-smooth(t-start,wind*.46,wind)),
        push:smooth(t-start,wind*.36,wind+.055)*(1-smooth(after,.055,recover)),
        open:smooth(after,-wind*.34,.045),
        drop:Math.max(fold,smooth(after,.055,recover)),
        burst:smooth(after,-.035,.015)*(1-smooth(after,.015,recover*.78)),
        size:(1-fold)*(1-smooth(after,-.025,.025))
      };
    }
  };
}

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
    const {age,raise,charge,pull,push,open,drop,size,burst}=state;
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
      holder.position.set(.166+.05*pull-.095*push+.031*down,
        y-.137-.054*pull+.097*push,z-.386+.087*pull-.143*push);
      holder.rotation.set(.13-.46*pull+.39*push,.36-.28*push,.08+.23*pull-.32*push);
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
      const x=(wall?.254:.223)+.039*down+.029*pull-.096*push-.031*sweep;
      const h=y-(wall?.145:.165)+.032*sweep-.025*pull+.064*push;
      const depth=z-.35+.065*pull-.134*push;
      // Q sweeps the palm upright. E rolls palm-up to loft the sphere.
      palm(1,vec(x,h,depth),.68-.37*push+.21*pull,
        (wall?.35:1.18)*charge+.18*down-.24*push,
        (wall?.33:.055)+.12*raise+(wall?.53:.27)*push,
        wall?curl*.61:curl,.105+.05*open,open);
      holder.position.set(x-(wall?.176:.097),h+(wall?.083:.088)+.005*breath,depth-.098-.015*push);
      holder.rotation.set(.12*pull,.26*Math.sin(age*1.7),wall?.24*down:age*.53);
      if(wall) {
        palm(-1,vec(-.236+.105*sweep-.058*push,y-.248-.17*charge+.115*sweep,
          z-.344-.053*push),-.72,.6,.08,curl*.85,.08,open);
      } else left.carry(holder,full,false);
    }
    if(full) state.blend?.(raise,drop);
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
