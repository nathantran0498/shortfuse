import {chargeGem,chargeValue,diamond} from './vitra-optics.js';
import {alloyTime} from './bastion-motion.js';
import {Group,MathUtils,Mesh,MeshBasicMaterial,OctahedronGeometry,Vector3} from './vendor/three.module.min.js';
import {palm,handOverlay} from './hand-poses.js?v=rose1';
import {duration} from './status-effects.js?v=vitra78';

// Free the ungloved fingertips on release. The dorsal gems stay on the
// palm bone and follow the wrist without flexing with the knuckles.
const zero=[0,0,0];
const utility={opposition:zero,thumb01:zero,thumb02:zero,thumb03:zero,
  index01:zero,index02:zero,middle02:zero,ring02:zero,little02:zero};
export const vitraGrip={
  name:'VitraGlove',
  R:{flexion:.89,gun:{
    opposition:[-1,-21,4],thumb01:[-4,18,14],thumb02:[5,0,4],thumb03:[8,0,-4],
    index01:[0,0,2],index02:[0,0,-6],middle02:[0,0,5],ring02:[0,0,6],little02:[0,0,7]
  },rifle:{opposition:[-2,-25,6],thumb01:[-5,22,16]},
    knife:{index01:[4,0,5],index02:[0,0,5],thumb01:[-3,0,17]},utility},
  L:{flexion:.86,gun:{
    thumb01:[-3,0,18],thumb02:[4,0,6],index02:[0,0,-5],ring02:[0,0,-6],little02:[0,0,-9]
  },knife:{thumb01:[1,0,-10],index02:[0,0,8],middle02:[0,0,4],little02:[0,0,-11]},
    rifle:{thumb01:[0,0,-11],index02:[0,0,-8]},utility}
};
const ease=MathUtils.smoothstep,v=(...a)=>new Vector3(...a);
const digits=['index','middle','ring','little'];
function shape(arm,side,curl,fan,point=false) {
  for(const [i,f] of digits.entries()) {
    const bend=point && i<2?.085:curl*(.76+.14*i);
    arm.bend(f+'01',[-.13,.025,.22,.46][i]+(i-1.5)*fan,side*(.04+.6*bend));
    arm.bend(f+'02',0,side*bend);
    arm.bend(f+'03',0,side*bend*.66);
  }
  arm.bend('thumb01',.47+.23*curl,-side*(.21-.18*curl));
  arm.bend('thumb02',.03,side*(.12+.32*curl));
  arm.bend('thumb03',-.28,side*(.11+.19*curl));
}

const facet=new OctahedronGeometry(1);
const light=new MeshBasicMaterial({color:0x86ffdc});
const gold=new MeshBasicMaterial({color:0xffcb71});
export const lightTimes={reflect:alloyTime,anchor:.62};

export function vitraImpulse(rig,arm,guard) {
  const arc=new Group(),seal=diamond(.216,true);
  arc.name='VitraPulse';arc.visible=false;
  rig.getObjectByName('Presentation').add(arc);
  for(let j=0;j<9;j++) arc.add(new Mesh(facet,j%3?light:gold));
  arc.add(seal);
  const anchor=handOverlay(rig,({age,recall})=>{
    const lift=ease(age,0,.123)*(1-ease(age,.36,.62));
    const snap=ease(age,.14,.19),relax=ease(age,.21,.39);
    const flick=snap-.6*relax;
    const target=recall?v(-.17-.036*flick,-.121+.063*flick,-.335-.067*flick):
      v(-.19+.074*snap,-.099-.063*snap,-.269-.129*snap);
    const frame=recall?palm(v(.22,.95,-.28-.51*flick),v(1,-.08,.12)):
      palm(v(.29,-.04-.58*snap,-1),v(1,.1,.32));
    arm.aim(target,frame,.95);
    shape(arm,-1,.85,.045,!recall);
    if(recall) {
      const pinch=1-snap;
      arm.bend('index01',-.12,-.17);
      arm.bend('index02',0,-.32);
      arm.bend('index03',0,-.23);
      arm.bend('middle01',.05,-.3-.74*snap);
      arm.bend('middle02',0,-.72-.49*snap);
      arm.bend('middle03',0,-.65);
      arm.bend('thumb01',.38+.53*pinch,.17);
      arm.bend('thumb02',.05,-.09-.35*pinch);
      arm.bend('thumb03',-.09,-.36*pinch);
    }
    arc.position.copy(target).add(recall?v(.044,.084,-.052):v(.035,-.057,-.17));
    return lift;
  },true);
  return (kind,age,recall)=>{
    const previous=rig.userData.offHandGrip;
    const shield=kind==='reflect';
    const restore=shield?guard(age):anchor({age,recall});
    if(!shield && age>.1 && age<.5) rig.userData.offHandGrip='utility';
    if(shield) arc.position.set(.12,-.067,-.302);
    const t=shield?age/alloyTime:age/.52;
    const flare=ease(t,.15,.38)*(1-ease(t,.66,1));
    arc.visible=flare>0;seal.visible=shield;
    seal.userData.sample(age,flare);
    for(let i=0;i<9;i++){
      const m=arc.children[i],a=i*Math.PI*2/9+t*.83;
      const r=.025+.087*ease(t,.24,.92);
      m.position.set(.82*r*Math.sin(a),r*Math.cos(a),0);
      m.rotation.set(0,t*6,-a);
      m.scale.set(.003,.011,.003).multiplyScalar(flare);
    }
    return ()=>{arc.visible=false;rig.userData.offHandGrip=previous;restore();};
  };
}

export function projectLight(arms,model,kind,state) {
  const {age,raise,fold,windTime,open,drop,follow}=state;
  const gem=model.children[0],bob=.006*Math.sin(4.8*age);
  model.rotation.set(0,0,0);
  if(kind==='prism') {
    const down=Math.max(1-raise,drop);
    const wind=ease(windTime,0,.226)*(1-ease(windTime,.23,.40));
    const push=ease(windTime,.235,.414)*(1-ease(windTime,.43,.73));
    const hand=v(.21+.035*wind-.113*push-.041*follow,
      -.163-.324*down+.067*wind+.116*push-.065*follow,
      -.332+.075*down+.049*wind-.194*push+.018*follow);
    const frame=palm(v(-.46+.33*push,.09+.81*wind-.31*follow,-1),v(1,.16-.84*push,.31));
    arms[1].aim(hand,frame,.96);
    shape(arms[1],1,.26+.27*wind-.18*open,.035+.04*open);
    arms[0].carry(model,false,false);
    model.position.copy(hand).add(v(-.112+bob,.095,0).applyQuaternion(frame));
    gem.visible=!state.spent;
    gem.rotation.set(.09*Math.sin(age*3),age*3.8+wind*1.58,-.09+.47*wind-.58*push);
    model.scale.setScalar(.67*(1-fold));
    return;
  }
  const t=chargeValue(state);
  const load=ease(t,0,.94),burst=ease(t,.94,1);
  const lower=Math.max(1-raise,fold,ease(windTime,duration.channel+.02,duration.channel+.22));
  const width=.201-.011*load+.088*burst;
  model.position.set(0,-.163+.015*load-.33*lower+bob,-.498-.127*burst);
  model.scale.setScalar((.56+.12*load)*(1-.46*burst)*(1-fold));
  chargeGem(gem,state,true);
  for(const [i,arm] of arms.entries()) {
    const side=i?1:-1;
    arm.aim(v(side*width,-.193+.043*load-.325*lower-.037*burst+bob,
      -.347-.064*load-.112*burst),palm(v(-side*(.21-.19*burst),.29,-1),v(side*.04,1,.19)),1);
    shape(arm,side,.39+.22*load-.55*burst,.04+.06*burst);
  }
}
