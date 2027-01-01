import {MathUtils,Vector3,Euler,Quaternion,BufferGeometry,Float32BufferAttribute,Points,ShaderMaterial,AdditiveBlending} from '../../vendor/three.module.min.js';
import {viewFanGrips,bodyFanGrips} from './war-fan-grips.js';
import {sampleGrip,meleeImpact} from './hatchet-motion.js';

export const fanInspectTime=3.6;
const deg=Math.PI/180,smooth=MathUtils.smoothstep;
// Time, camera-space pivot in metres, third-person reach relative to the
// shoulders, then YXZ angles. The right outer rib rotates with the palm about the pivot.
const ready=[.209,-.127,-.503, .45,-.308,-.748, .075,-.619,.14];
const draw=[
 [0,.127,-.69,-.27, -.44,-.78,-.24, .37,-.423,.46],
 [.14,.148,-.526,-.36, -.276,-.54,-.49, .235,-.164,.324],
 [.237,.184,-.29,-.436, .059,-.25,-.72, .032,-.166,.228],
 [.351,.177,-.13,-.493, .42,-.27,-.80, .014,-.578,.107],
 [.431,.243,-.16,-.476, .546,-.36,-.74, -.03,-.745,.024],
 [.515,.215,-.129,-.493, .454,-.318,-.73, .084,-.596,.149],
 [.59,...ready]
];
const left=[
 [0,...ready],
 [.073,.31,-.044,-.416, .8,.11,-.65, -.029,-.46,-.138],
 [.101,.258,-.064,-.505, .513,.144,-.872, .12,-.643,-.025],
 [meleeImpact.Slash,.103,-.217,-.552,.123,-.229,-1.036, .287,-.835,.112],
 [.207,-.167,-.31,-.478,-.395,-.539,-.75, .554,-1.096,.297],
 [.255,-.171,-.312,-.415,-.432,-.57,-.646, .684,-1.101,.315],
 [.349,.146,-.215,-.46,.26,-.45,-.75, .191,-.816,.061],
 [.421,.222,-.132,-.49,.48,-.326,-.76, .052,-.593,.122],
 [.45,...ready]
];
const right=[
 [0,...ready],
 [.073,-.145,-.044,-.416,-.29,.11,-.65,.335,-.608,.32],
 [.101,-.193,-.064,-.505,-.411,.144,-.872,.396,-.711,.243],
 [meleeImpact.Slash,.009,-.235,-.552,-.023,-.264,-1.036,.332,-.746,-.201],
 [.207,.221,-.31,-.478,.416,-.539,-.75,.021,-.952,-.31],
 [.255,.246,-.312,-.415,.532,-.575,-.646,-.043,-.937,-.28],
 [.349,.173,-.215,-.46,.36,-.45,-.75,.117,-.807,.074],
 [.421,.222,-.132,-.49,.48,-.326,-.76,.052,-.593,.122],
 [.45,...ready]
];
const heavy=[
 [0,...ready],
 [.105,.121,-.165,-.321,.31,-.344,-.47,.155,-.415,.083],
 [.192,.079,-.125,-.281,.218,-.29,-.346,.213,-.302,-.331],
 [.225,.093,-.089,-.313,.28,-.215,-.396,.21,-.339,-.427],
 [meleeImpact.Stab,-.068,-.275,-.61,-.055,-.327,-1.058,.075,-.517,-.246],
 [.366,-.166,-.348,-.554,-.235,-.542,-.969,.198,-.792,-.251],
 [.448,-.19,-.357,-.439,-.32,-.644,-.619,.282,-.933,-.149],
 [.518,-.065,-.27,-.381,-.162,-.62,-.557,.305,-.738,-.169],
 [.688,.158,-.177,-.43,.32,-.444,-.68,.108,-.667,.038],
 [.816,.237,-.157,-.467,.505,-.348,-.784,.038,-.46,-.088],
 [.9,...ready]
];
const inspect=[
 [0,...ready],
 [.28,.18,-.207,-.392,.36,-.463,-.595,-.053,-.492,-.336],
 [.49,.148,-.164,-.427,.312,-.324,-.639,.042,-.258,.036],
 [.86,.058,-.134,-.511,.19,-.189,-.784,.086,-.255,.154],
 [1.13,.05,-.149,-.492,.177,-.228,-.715,.052,-.383,.13],
 [2.98,.053,-.149,-.492,.177,-.228,-.715,.052,-.383,.13],
 [3.27,.113,-.142,-.47,.255,-.25,-.739,.185,-.432,.292],
 [fanInspectTime,...ready]
];
const clips={KnifeDraw:draw,Stab:heavy,KnifeInspect:inspect};
const euler=new Euler(),tilt=new Quaternion();
export function fanPose(action,t,side,first,pos,q){
 if(!first && action==='KnifeInspect')action='KnifeHold';
 const frames=action==='Slash'?(side>0?left:right):clips[action];
 sampleGrip(ready,frames,t,first,pos,q);
 // Keep the real pivot and finger contacts. Carry the open fan low on
 // the right, then release the offset before each authored contact.
 if(first){
   const carry=action==='Slash'?1-smooth(t,0,.101)+smooth(t,.255,.434):
     action==='Stab'?1-smooth(t,0,.18)+smooth(t,.525,.856):
     action==='KnifeInspect'?1-smooth(t,0,.48)+smooth(t,3.16,fanInspectTime):1;
   pos.x+=.169*carry;
   pos.y-=.119*carry;
   pos.z-=.112+.04*carry;
   q.premultiply(tilt.setFromEuler(euler.set(-.27*carry,.325*carry,-.1*carry,'YXZ')));
 }
 if(action==='KnifeInspect'){
   const w=smooth(t,.79,1.25)*(1-smooth(t,2.94,3.33)),u=(t-1.13)*Math.PI*3;
   const beat=Math.sin(u)*w;
   pos.y+=beat*.022;
   pos.z-=Math.sin(u+.7)*w*.021;
   q.multiply(tilt.setFromEuler(euler.set(.294*Math.sin(u-.51)*w,.061*beat,.039*beat)));
 }
}
export function fanOpen(action,t){
 switch(action){
   case 'Fold':return 0;
   case 'KnifeDraw':return smooth(t,.196,.458);
   case 'Stab':return 1-smooth(t,.006,.183)+smooth(t,.458,.878);
   case 'KnifeInspect':return 1-smooth(t,.009,.281)+smooth(t,.354,.85);
   default:return 1;
 }
}
const half=6.5*deg, width=Math.acos(Math.cos(half)*Math.cos(1.42*deg));
const number=i=>String(i+1).padStart(2,'0');
export function fanJoints(root){
 const find=name=>root.getObjectByName(name);
 const ribs=Array.from({length:12},(_,i)=>{
   const n=number(i);
   return {hinge:find('Rib_'+n),rail:find('Rail_'+n),outer:find('Horn_'+n),
     pleats:[find('Pleat_'+n+'L'),find('Pleat_'+n+'R')]};
 });
 return {ribs,bail:find('Bail'),knot:find('Silk_Knot'),coin:find('Coin_DinhMui')};
}
// Each leaf is hinged twice. The fold angle is solved from its physical
// half-width. At the last few degrees the ribs nest in a parallel stack.
export function spreadFan(joints,f){
 const tuck=1-smooth(f,0,.22),seat=1-smooth(f,0,.095);
 const roll=Math.acos(Math.tan(f*half)/Math.tan(width)+.012*seat);
 for(let i=0;i<12;i++){
   const {hinge,rail,outer,pleats}=joints.ribs[i];
   hinge.rotation.z=(11-2*i)*half*f;
   hinge.position.x=(i-5.5)*.0011*seat;
   rail.scale.x=1-.89*tuck;
   if(outer){
     const s=i===0?-1:1;
     outer.rotation.y=-s*1.485*smooth(1-f,.69,1);
     outer.position.x=s*.0025*tuck;
   }
   for(let k=0;k<2;k++){
     const p=pleats[k];if(!p)continue;
     const s=k?1:-1;
     p.rotation.y=-s*roll;
     p.position.x=s*.00029*seat;
     p.scale.z=1-.92*tuck;
   }
 }
}
const link=new Vector3();
export function tassel(joints,action,t,s){
 const kick=action==='Slash'?s*Math.sin(2*Math.PI*(t-.073)/.378)*smooth(t,0,.148)*(1-smooth(t,.25,.45)):
   action==='Stab'?Math.sin(2*Math.PI*(t-.22)/.61)*smooth(t,.11,.32)*(1-smooth(t,.45,.90)):
   action==='KnifeDraw'?Math.sin(2*Math.PI*(t-.11)/.52)*smooth(t,0,.16)*(1-smooth(t,.33,.59)):
   action==='KnifeInspect'?.3*Math.sin((t-1)*Math.PI*3)*smooth(t,.7,1)*(1-smooth(t,3,3.48)):0;
 const {coin,knot,bail}=joints;
 // Keep the red cord threaded through its moving ring, clear of the palm.
 const held=action!=='Fold';
 const angle=held?-11*half*fanOpen(action,t)-.31:0;
 bail.rotation.z=angle;
 knot.rotation.set(held?-.33+.087*kick:0,.09*kick,.54*angle+.15*kick,'ZXY');
 knot.position.set(0,-.025,0).applyQuaternion(bail.quaternion)
   .sub(link.set(0,-.025,0).applyQuaternion(knot.quaternion));
 coin.rotation.set(.065*kick,-.16+.31*kick,.18*kick);
}

// Contact coordinates follow the outside rib. Only the hinge turns;
// no scaling of the palm, displacement of digits or extra grip geometry.
const hingeAxis=new Vector3(0,0,1);
export function makeFanGrip(hero,joints,first){
 const data=(first?viewFanGrips:bodyFanGrips)[hero];
 const decode=i=>{
   const axis=new Vector3().fromArray(data,3+3*i),angle=.001*axis.length();
   return new Quaternion().setFromAxisAngle(axis.normalize(),angle);
 };
 const offset=new Vector3().fromArray(data).multiplyScalar(.001);
 const local=decode(0),digits=joints.map((_,i)=>decode(i+1));
 const rail=new Quaternion(),wrist=new Quaternion();
 return {
   wrist,
   follow(open){
     rail.setFromAxisAngle(hingeAxis,-11*half*open);
     wrist.multiplyQuaternions(rail,local);
     return this;
   },
   target(v){return v.copy(offset).applyQuaternion(rail);},
   close(){joints.forEach((bone,i)=>bone.quaternion.copy(digits[i]));},
   reach(){return 1;}
 };
}
const caches=new WeakMap();
function glints(root){
 const count=7;
 const geo=new BufferGeometry(),positions=new Float32BufferAttribute(new Float32Array(count*3),3);
 const pulse=new Float32BufferAttribute(new Float32Array(count),1);
 geo.setAttribute('position',positions);geo.setAttribute('power',pulse);
 const shader=new ShaderMaterial({
  transparent:true,blending:AdditiveBlending,depthWrite:false,toneMapped:false,
  vertexShader:`
   attribute float power;
   varying float light;
   void main(){
     light=power;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_PointSize=clamp(38.*power*projectionMatrix[1][1]/max(.41,gl_Position.w)*.52,1.,100.);
     gl_Position.z-=.00015*gl_Position.w;
   }`,
  fragmentShader:`
   varying float light;
   void main(){
     vec2 d=abs(gl_PointCoord*2.-1.);
     float r=length(d);
     float halo=.26*exp(-r*4.1);
     float rays=1.-smoothstep(.79,1.,pow(d.x,.52)+pow(d.y*.87,.52));
     vec3 tint=mix(vec3(1.,.47,.04),vec3(1.,.94,.65),rays);
     gl_FragColor=vec4(tint,light*(halo+rays*.82)*smoothstep(0.,.16,1.-r));
   }`
 });
 const stars=new Points(geo,shader);stars.name='FestivalGlints';stars.frustumCulled=false;stars.renderOrder=5;root.add(stars);
 const p=new Vector3(),anchors=Array.from({length:count},(_,i)=>{
   const anchor=root.getObjectByName('Glint_'+i);
   anchor.visible=false;
   return anchor;
 });
 return {
   sample(action,t,open){
     for(let i=0;i<count;i++){
       const power=fanLight(i,action,t,open);
       pulse.setX(i,power);
       if(!power)continue;
       p.set(0,0,0);
       for(let o=anchors[i];o!==root;o=o.parent){
         if(o.matrixAutoUpdate)o.updateMatrix();
         p.applyMatrix4(o.matrix);
       }
       positions.setXYZ(i,p.x,p.y,p.z);
     }
     positions.needsUpdate=pulse.needsUpdate=true;
   },
   dispose(){stars.removeFromParent();geo.dispose();shader.dispose();}
 };
}
export function fanLight(i,action,t,open){
 const time=action==='KnifeDraw'?.29+i*.029:action==='Stab'?.525+i*.048:
   action==='KnifeInspect'?.49+i*.071:action==='Slash'?.051+i*.026:-1;
 const pulse=(age,w)=>1-smooth(Math.abs(age),0,w);
 let a=time<0?0:pulse(t-time,action==='Slash'?.064:.119);
 if(action==='KnifeInspect')a+=.79*pulse(t-1.34-((5*i+2)%7)*.296,.195);
 if(action==='KnifeHold')a+=.61*pulse(t-.31-((5*i+2)%7)*.195,.163);
 if(action==='Stab'&&i===5)a+=pulse(t-.298,.081);
 return a*(i===5?1:smooth(open,.16,.7));
}
export function bindFan(blade,root,baseHand){
 const prev=caches.get(blade);
 if(prev){prev.lights?.dispose();caches.delete(blade);}
 blade.userData.warFan=!!root;
 if(root)caches.set(blade,{root,baseHand,joints:fanJoints(root),lights:baseHand?glints(root):null});
}
export function animateFan(blade,action,t,side){
 const rig=caches.get(blade);
 if(!rig)return;
 const open=fanOpen(action,t);
 blade.userData.fanSpread=open;
 spreadFan(rig.joints,open);tassel(rig.joints,action,t,side);
 rig.lights?.sample(action,t,open);
}
export function viewFan(blade,action,t,side){
 if(blade.scale.x<.5)return;
 // While the agent GLB streams in, the stock hand still follows the
 // dagger clip. Seat the folded ribs in that fist, hinge below the pinky.
 const rig=caches.get(blade);
 if(!rig)return;
 if(rig.baseHand?.visible){
   rig.root.position.y=-.078;
   animateFan(blade,'Fold',0,side);
   return;
 }
 rig.root.position.y=0;
 fanPose(action,t,side,true,blade.position,blade.quaternion);
 blade.userData.support=0;
 blade.userData.withdraw=action==='Slash'?smooth(t,.005,.074)*(1-smooth(t,.276,.43)):
    action==='Stab'?smooth(t,.07,.24)*(1-smooth(t,.47,.81)):
    action==='KnifeDraw'?1-smooth(t,.18,.42):0;
 // Keep the free fingertips below the frame even on the larger gloves.
 blade.userData.withdraw=.65+.35*blade.userData.withdraw;
 animateFan(blade,action,t,side);
}
