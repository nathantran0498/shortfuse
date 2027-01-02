import {setDeviceContact} from '../device-contact.js';
import {Vector3,Quaternion,Euler,MathUtils} from '../../../vendor/three.module.min.js';
import {armRig,palm} from '../hand-poses.js';
import {bindArm} from '../../modes/pvp/case-motion.js';
import {wardenSpec} from './warden-devices.js';

const v=(...a)=>new Vector3(...a),q=()=>new Quaternion();
const {smoothstep:S,lerp}=MathUtils;
export const wardenSkills={
  Q:{name:'Thiết Bị Đánh Chặn',text:'Gắn lên mặt phẳng trên sàn, tường hoặc trần trong 7 m. Sau 0,75 giây, nhấn Q để đánh chặn tối đa 3 mục tiêu trong 8 giây.'},
  C:{name:'Bom Từ Trường',text:'Ném bom xuống sàn để trói đối thủ trong bán kính 3 m trong 2,25 giây.'},
  E:{name:'Cổng Từ',text:`Gắn đầu phát lên tường trong 12 m. Cổng nối sang tường đối diện cách tối đa ${wardenSpec.E.span} m và đánh dấu kẻ địch đầu tiên đi qua.`},
  X:{name:'Tước Khí Giới',text:'Ném bom '+wardenSpec.X.hp+' HP bám bề mặt. Sau 6 giây, sóng quét 12,5 m làm lộ diện đối thủ và khóa súng chính trong 8 giây.'}
};

// Rehearsal events are measured from release and first surface contact.
// The recast and gate crossing are demonstration inputs, not automatic in play.
export const recast=1.24,intercepts=[1.7,2.59,3.47],crossing=1.45;
export function wardenTake(key,perform) {
  const release=({Q:1.48,C:1.31,E:1.38,X:1.61})[key];
  const flight=({Q:.48,C:.7,E:.29,X:.61})[key];
  const spec=wardenSpec[key];
  const span={Q:recast+spec.duration,C:spec.duration,E:crossing+spec.delay+spec.reveal,X:spec.fuse+spec.sweep}[key];
  return {kind:'warden',key,perform,release,flight,contact:release+flight,duration:release+flight+span+.68,
    age:0,get time(){return perform?this.age-release:-Infinity;},
    get landed(){return this.time-flight;},
    advance(dt){this.age+=dt;return perform&&this.age>this.duration;}};
}

// Body grips are in tool-local metres. The support gloves sit below the
// foot plates, while the canister is held around its narrower centre.
const contact={
  QR:{wrist:[0.103,-0.0347,0.1075],curl:[-0.0188,-0.0204,0.0723,0.0],thumb:[0.0591,-0.0206]},
  CR:{wrist:[0.1038,0.0091,0.063],curl:[-0.1343,-0.0202,0.081,0.0939],thumb:[-0.3195,-0.6125]},
  ER:{wrist:[0.0759,-0.0437,0.1022],curl:[-0.1,-0.0866,0.066,0.0],thumb:[0.1081,-0.0344]},
  XR:{wrist:[0.1426,-0.0355,0.116],curl:[-0.0579,-0.02,0.0791,-0.0],thumb:[-0.1167,-0.1006]},
  XL:{wrist:[0.14,-0.0436,0.1199],curl:[-0.0208,0.0456,0.1323,0.0],thumb:[0.1937,-0.1433]},
};
const grips={
  Q:{curl:.10,pitch:.15},
  C:{curl:.50,pitch:.12},
  E:{curl:.20,pitch:.48},
  X:{curl:.095,pitch:.36}
};
function bodyCast(arms,action,tool,basis,origin){
  const {key,age,time:t,landed}=action;
  const dock=key==='Q',can=key==='C',gate=key==='E',disc=key==='X',single=dock||can||gate;
  const grip=grips[key],lift=S(age,0,disc?.64:.52),low=1-lift;
  const wind=S(t,disc?-.54:-.42,-.206)*(1-S(t,-.206,.014));
  const push=S(t,-.207,.074),open=S(t,-.018,.15),recover=S(t,.095,.64);
  const tap=dock?S(landed,recast-.58,recast-.08)*(1-S(landed,recast+.105,recast+.57)):0;
  const press=S(landed,recast-.14,recast)*(1-S(landed,recast,recast+.19));
  const settle=.014*(S(age,.23,.47)-S(age,.47,.83));
  const tilt=q().setFromEuler(new Euler(
    grip.pitch-.26*low-(can?.29:.16)*wind-(gate?.41:.15)*push,
    (gate?.23:0)-.22*wind+(gate?-.64:.07)*push,
    can?-.17-.21*wind:gate?-.22:-.075*wind,'YXZ'));
  const seat=v(dock?.105:single?.161:0,-.098+(can?.044:0),-.377);
  seat.x+=(can?.081:gate?.027:disc?.041:0)*wind-(gate?.157:can?.072:0)*push;
  seat.y+=-.217*low+settle+.004*Math.sin(3.3*age)+(can?.125:disc?-.047:.006)*wind+
    (dock?-.059:disc?.096:.058)*push;
  seat.z+=.127*low+(can?.112:.075)*wind-(gate?.094:can?.123:.135)*push;
  const world=p=>p.applyQuaternion(basis).add(origin);
  if(t<0){
    tool.position.copy(world(seat.clone()));
    tool.quaternion.copy(basis).multiply(tilt);
  }
  for(const [i,s] of [-1,1].entries()){
    const pad=contact[key+(i?'R':'L')];
    const free=single&&!i;
    const wrist=pad?v(...pad.wrist):v();
    let bend=grip.curl;
    wrist.x*=s;
    const frame=can?palm(v(-.27,.38,-1),v(-.2,1,-.1)):
      palm(v(-s*(gate?.34:dock?.23:.41),.04,-1),v(s*.91,gate?.58:.42,-.2));
    wrist.applyQuaternion(tilt).add(seat);
    frame.premultiply(tilt);
    if(free){
      // Q, C and E leave the other hand relaxed beside the hip.
      wrist.set(-.27-.024*wind,-.465+.017*wind,-.125-.04*wind+.032*push);
      frame.copy(palm(v(.08,-.93,-.38),v(-.16,.34,-.85)));bend=.30;
    }else{
      wrist.x+=s*(single?.018:.053)*open;
      wrist.y-=.033*open;
      frame.slerp(palm(v(gate?-.59:-s*.19,can?-.24:.04,-1),v(s*.73,.6,-.18)),open);
      bend*=1-.74*open;
    }
    // Let the elbows trail the throw, with room to bend at full reach.
    wrist.lerp(v(s*.239,-.408,-.153),recover);
    frame.slerp(palm(v(-s*.17,-.85,-.5),v(s*.12,.53,-.86)),recover);
    bend=lerp(bend,.33,recover);
    if(tap){
      wrist.lerp(i?v(.069,-.077-.037*press,-.339):v(-.077,-.169,-.356),tap);
      frame.slerp(i?palm(v(-1,-.43,-.33),v(0,.26,1)):palm(v(.84,.25,-1),v(-1,.28,-.49)),tap);
    }
    const curl=[bend,bend+.024,bend+.042,bend+.068,.33];
    if(!free)for(let j=0;j<4;j++)curl[j]+=pad.curl[j]*(1-open);
    if(i&&tap)for(const [j,target] of [.035,.49,.53,.55,.34].entries())curl[j]=lerp(curl[j],target,tap);
    arms[i].move(world(wrist),frame,curl,basis,1,v(s*.77,-1,.48));
    if(!free){
      const thumb=arms[i].digits[4][0];
      thumb.quaternion.premultiply(q().setFromEuler(new Euler(pad.thumb[0]*(1-open),0,s*pad.thumb[1]*(1-open))));
    }
  }
}

export function wardenRig(rig,first) {
  const bindings=first?['L','R'].map(s=>bindArm(rig,s)):[];
  const arms=['L','R'].map((s,i)=>armRig(rig,s,bindings[i]));
  const weapon=rig.getObjectByName('WeaponMount')||rig.getObjectByName('USP');
  const visible=weapon.visible;
  // The world prop starts flying immediately. Finish opening the fingers
  // against the hand's own follow-through, never against the projectile.
  const gripFrame={position:v(),quaternion:q(),visible:true};
  function sample(action,tool){
    const {age,key,time:t,landed}=action;
    const disc=key==='X',wall=key==='E',can=key==='C',dock=key==='Q',one=wall||can;
    const basis=first?q():rig.getWorldQuaternion(q());
    const origin=first?v():arms[0].shoulder.getWorldPosition(v()).lerp(arms[1].shoulder.getWorldPosition(v()),.5);
    weapon.visible=false;
    if(!first)return bodyCast(arms,action,tool,basis,origin);
    const raise=S(age,0,disc?.62:.48),lock=S(age,.27,.55)-S(age,.55,.77);
    const wind=S(t,-(disc?.44:.29),-.135)*(1-S(t,-.135,0));
    const drive=S(t,-.14,.074)*(1-S(t,.097,.4));
    const open=S(t,-.032,.083),fall=S(t,.102,.51);
    const tap=dock?S(landed,recast-.51,recast-.08)*(1-S(landed,recast+.1,recast+.44)):0;
    const press=S(landed,recast-.09,recast)*(1-S(landed,recast,recast+.14));
    // Keep the fitted grip at full scale. Hold Q farther from the lens
    // and to the right, clear of the crosshair.
    const y=(dock?-.125:one?-.121:-.064)-.49*(1-raise)+.005*Math.sin(3.4*age)+.022*lock;
    const center=v((dock?.15:one?.171:0)+(can?.108:disc?.084:wall?.04:0)*wind-(wall?.23:can?.095:0)*drive,
      y+(can?.065:wall?.031:0)+wind*(can?.144:disc?-.045:.045)+drive*(dock?-.103:disc?.11:.054),
      (dock?-.57:-.43)+wind*.109-.193*drive);
    const tilt=q().setFromEuler(new Euler((wall?.96:disc?.48:can?.14:.185)-.41*(1-raise)+.125*lock-.35*wind-.22*drive,
      wall?.32-.84*drive:disc?-.45*wind:(can?-.34:0)+.092*Math.sin(age*2),can?-.23-.32*wind:wall?-.35:disc?-.26*wind:0,'YXZ'));
    const offset={Q:.057,C:.071,E:.032,X:.036}[key];
    gripFrame.position.set(0,-offset,0).applyQuaternion(tilt).add(center);
    gripFrame.quaternion.copy(basis).multiply(tilt);
    if(t<0){
      tool.position.copy(gripFrame.position);
      tool.quaternion.copy(gripFrame.quaternion);
    }
    setDeviceContact(rig,gripFrame,key,S(raise,0,.8)*(1-S(t,-.012,.104)));
    for(const [i,s] of [-1,1].entries()){
      const idle=(dock||one)&&i===0;
      const spread=one?.038:disc?.111:.091;
      const wrist=v(s*(spread+.069*open),one?-.059:disc?-.066:-.087,one?.092:.107);
      const forward=v(-s*(one?.28:.48),one?.43:.04,-1);
      const thumb=v(s*(one?.25:.91),one?1:.42,-.2);
      const frame=palm(forward,thumb);
      if(!wall||!i){wrist.applyQuaternion(tilt);frame.premultiply(tilt);}
      wrist.add(center);
      let bend=one?.55:disc?.22:.25;
      // Keep the unused arm below the lens, including the wind-up. The
      // normal restore path still owns both arms on cancel or weapon swap.
      const lower=idle?1:fall;
      const rest=v(s*.277,-.55,-.173);
      const down=palm(v(-s*.17,-.85,-.5),v(s*.12,.53,-.86));
      wrist.lerp(rest,lower);frame.slerp(down,lower);
      bend=lerp(bend*(1-.79*open),.36,lower);
      if(tap){
        wrist.lerp(i?v(.084,y+.044-.038*press,-.368):v(-.071,y-.039,-.398),tap);
        frame.slerp(i?palm(v(-1,-.43,-.33),v(0,.26,1)):palm(v(.84,.25,-1),v(-1,.28,-.49)),tap);
      }
      const curl=i&&tap?[lerp(bend,.04,tap),.48,.52,.53,.32]:[bend,bend+.035,bend+.06,bend+.085,.34];
      arms[i].move(wrist,frame,curl,basis,1,v(s,-.84,.55));
    }
  }
  function restore(){
    if(first)setDeviceContact(rig,null);
    weapon.visible=visible;
    for(const b of bindings)b.restore();
  }
  return {sample,restore};
}
