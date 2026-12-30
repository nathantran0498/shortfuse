import * as T from 'three';
import {cloneRig} from '../../agents/scout.js';
import {armRig,palm} from '../../agents/hand-poses.js';
import {localTravel} from '../../agents/locomotion.js';
import {adaptSkinning} from '../../core/game-assets.js';
import {performer,contactShadow,releaseSet} from './campaign-film.js';
import {vault,shaftZ} from './greenhouse-vault.js';
import {core} from './scenario-core.js';
import {hiveSkin} from './scenario-hive-view.js';
import {stages} from './scenario-stages.js';

const V=(...v)=>new T.Vector3(...v);
const {smoothstep:S,lerp,clamp}=T.MathUtils;
const pi=Math.PI;
export const descentCues=[
  [.07,'stationLatch'],[.33,'liftBrake'],[.65,'liftMotor'],[1.13,'liftMotor'],[1.53,'stationRelay'],
  [1.62,'liftMotor'],[2.11,'liftMotor'],[2.6,'liftMotor'],[2.72,'stationRelay'],[3.09,'liftMotor'],
  [3.53,'liftMotor'],[3.92,'liftBrake'],[4.14,'hiveImpact'],[4.56,'stationLatch'],
  [4.86,'step'],[5.19,'step'],[5.45,'step'],[5.89,'step'],[6.13,'step'],[6.5,'step'],
  [6.93,'step'],[7.4,'step'],[7.81,'step'],[8.31,'step'],[9.16,'catch'],[9.47,'breakerPull'],
  [10.02,'stationLatch'],[10.32,'beep'],[10.66,'liftBrake'],[10.89,'vaultMotor'],[11.39,'vaultMotor'],
  [11.89,'vaultMotor'],[12.38,'vaultMotor'],[12.88,'vaultMotor'],[13.38,'vaultMotor'],
  [13.93,'liftBrake'],[14.29,'hiveImpact'],[15.03,'leapRise'],[16.2,'hivePulse'],
  [17.29,'uvScan'],[18.96,'stationRelay'],[19.64,'zShriek'],[20.68,'hivePulse'],
  [21.45,'hivePulse'],[22.06,'hiveCall'],[22.85,'hiveDown']
];

// Walk from the deck to distinct clear lanes. The front pair watch the gate,
// one covers the right wall and the last turns back to cover the shaft.
const routes=[
  [-.89,-.81,-4.59,25.79,.47,4.31,8.54],
  [.91,-.88,2.76,26.88,-.51,4.47,8.18],
  [-.93,.87,-1.36,28.42,.89,4.93,8.69],
  [.85,.9,2.87,29.51,-2.64,5.13,8.65]
];
function patrol(scene,actor,index,shadow){
  const [x,z,dx,dz,look,go,stop]=routes[index];
  const {root,motion,chest,model}=actor;
  const body=root.userData.deform.root;
  const head=body.getObjectByName('Head');
  const arm=index===0?armRig(body,'L'):null,forearm=arm&&body.getObjectByName('L_Forearm');
  const shade=shadow.clone();scene.add(shade);
  const identity=new T.Quaternion();
  const heading=Math.atan2(x-dx,shaftZ+z-dz);
  const start=V(x,0,shaftZ+z),walk=V(dx,0,dz).sub(start);
  const prev=start.clone();
  return (t,dt,height,handle)=>{
    const u=clamp((t-go)/(stop-go),0,1);
    // Ease only at the first and last stride so the middle steps stay measured.
    const f=.71*u+.29*S(u,0,1);
    const moving=S(u,0,.12)*(1-S(u,.86,1));
    const back=index?0:S(t,10.57,11.93);
    const safety=S(t,8.45,9.13)*(1-S(t,10.32,10.88));
    const watch=.15*Math.sin(2.03*t+index*2.41)+.072*Math.sin(4.13*t+index);
    const turn=S(t,stop-.69,stop+.18);
    const yaw=lerp(look*.68,heading,S(t,go-.74,go+.28))+
      (look-heading)*turn+watch*(1-safety);
    root.rotation.y=index?yaw:lerp(yaw,0,S(t,7.9,8.54))-.62*back;
    root.position.copy(start).addScaledVector(walk,f);
    root.position.y=height;
    root.position.x+=back*1.49;
    root.position.z+=back*1.71;
    const velocity=moving*walk.length()*(.71+1.74*u*(1-u))/(stop-go)+back*(1-back)*9.89;
    const travel=localTravel(root.position.x-prev.x,root.position.z-prev.z,root.rotation.y);
    prev.copy(root.position);
    const jolt=Math.exp(-((t-4.14)**2)/.015);
    const duck=.07+.11*moving+.21*jolt+(index===1?.65*turn:index===2?.21*(1-moving):0);
    model.update(dt,velocity,duck,false,travel);
    chest.rotation.x=-.12-.12*moving-.04*Math.sin(t*2.9+index)-(index?0:.29*safety+.18*back);
    root.userData.deform.pose(dt,motion,duck);
    // Rotate the native head around a world vertical, keeping the gun steady.
    const parent=head.parent.getWorldQuaternion(new T.Quaternion());
    const axis=V(0,1,0).applyQuaternion(parent.invert());
    head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,watch*.83*(1-safety)));
    if(arm&&safety>0){
      const curl=S(t,9.06,9.38)*(1-S(t,10.15,10.49));
      // The handle follows the switch pivot. Fit the wrist to each hero's
      // middle metacarpal instead of assuming a uniform hand length.
      const length=arm.digits[1][0].position.length()*arm.hand.getWorldScale(V()).y;
      const pitch=.34-.39*S(t,9.48,10.07);
      const fingers=V(0,Math.sin(pitch),-Math.cos(pitch));
      const target=handle.clone().add(V(0,.026+.057*(1-curl),-.013)).addScaledVector(fingers,-length);
      // Shorter rigs lean in. Longer arms can step back a little, avoiding
      // a sharp wrist bend when the lever is nearest the shoulder.
      const shoulder=arm.shoulder.getWorldPosition(V()),elbow=forearm.getWorldPosition(V());
      const reach=elbow.distanceTo(shoulder)+elbow.distanceTo(arm.hand.getWorldPosition(V()));
      const depth=Math.sqrt(Math.max(.01,(reach*.92)**2-(target.x-shoulder.x)**2-(target.y-shoulder.y)**2));
      const stance=Math.min(target.z+depth+.024,25.215+length+.876*reach);
      root.position.z+=(stance-shoulder.z)*safety;
      arm.move(target,palm(fingers,V(1,0,0)),.15+.82*curl,identity,safety,V(-.64,-1,.2));
    }
    shade.position.copy(root.position);shade.position.y+=.027;
    shade.rotation.y=root.rotation.y;
    return head.getWorldPosition(V());
  };
}

// The queen is a borrowed mesh. It never enters the encounter roster and
// cannot affect kills, rewards or the first wave of the next stage.
function queen(scene,asset,legacy){
  const body=cloneRig(asset.scene),nodes={};
  body.traverse(o=>{
    if(legacy)adaptSkinning(o);
    if(o.isBone)nodes[o.name]=o;
  });
  const original=new Set();
  body.traverse(o=>original.add(o));
  const flash=hiveSkin(body,nodes);
  const mixer=new T.AnimationMixer(body);
  const idle=mixer.clipAction(asset.animations.find(c=>c.name==='Idle')).play();
  const call=mixer.clipAction(asset.animations.find(c=>c.name==='HiveCall')).play();
  scene.add(body);body.position.set(0,0,-21.68);body.name='The Hive • prologue';
  return {
    update(t){
      body.visible=t>=20.58;
      if(!body.visible)return;
      const age=Math.max(0,t-21.43);
      call.weight=S(age,0,.35);idle.weight=1-call.weight;
      idle.time=t-20.58;call.time=age;mixer.update(0);
      flash({life:t,hp:1,coreOpen:age>.71,action:{name:'HiveCall',age,impact:1.18}});
    },
    dispose(){
      body.removeFromParent();mixer.stopAllAction();mixer.uncacheRoot(body);
      body.traverse(o=>{
        if(o.skeleton)o.skeleton.dispose();
        if(!original.has(o)){
          if(!o.isSprite)o.geometry?.dispose();
          o.material?.map?.dispose();o.material?.dispose();
        }else if(legacy&&o.isSkinnedMesh)o.material.dispose();
      });
    }
  };
}

function lens(camera,t,aspect,h,face){
  function frame(pos,at,fov){
    camera.position.copy(pos);camera.lookAt(at);
    camera.fov=Math.min(103,fov*Math.max(1,1.43/aspect));camera.aspect=aspect;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  const shake=.048*Math.sin(45*t)*Math.exp(-((t-4.17)**2)/.06);
  if(t<2.48){
    const a=.58*t-.58;
    frame(V(Math.sin(a)*2.32,h+6.49-t*.48,shaftZ+2.18*Math.cos(a)),V(0,h+.54,shaftZ-.15),57);
  }else if(t<4.6){
    const f=S(t,2.48,4.6);
    frame(V(-1.96+2.41*f,h+.72+f*.37+shake,shaftZ-3.09),V(-.12,h+1.12,shaftZ),62);
  }else if(t<7.14){
    const u=(t-4.6)/2.54;
    frame(V(-1.23+1.65*u,1.65+.61*u,36.18-u*4.44),V(-.32,2.25,24),57+3*u);
  }else if(t<8.62){
    const u=t-7.14;
    frame(V(-2.11-u*.41,1.46,25.45+.37*u),V(-4.33,1.13,27.48-u*.95),55);
  }else if(t<10.43){
    const u=(t-8.62)/1.81;
    frame(V(-5.47+.06*u,1.76-u*.31,25.86),V(-4.78,1.485-.175*u,25.168),42);
  }else if(t<11.8){
    const u=t-10.43;
    frame(V(-1.32+.77*u,2.36-.87*u,28+.58*u),V(0,3.17,24),46+8*u);
  }else if(t<17.12){
    // Orbit from the operator's face to their shoulder, then crane forward
    // through the open gate. Keep the camera clear of the two cover lanes.
    const turn=S(t,12.83,14.85),rise=S(t,14.31,17.12);
    const r=.76+.4*S(t,11.8,13.16)+2.24*turn;
    const a=.81+2.12*turn;
    const focus=face.clone().add(V(0,.036,-.047));
    const eye=focus.clone().add(V(Math.sin(a)*r,.035+.64*turn,-Math.cos(a)*r));
    const pos=eye.lerp(V(0,8.57,13.84),rise);
    const pan=a+.46*S(t,13.31,15.08);
    const at=eye.clone().add(V(-Math.sin(pan)*r,-.035-.38*turn,Math.cos(pan)*r))
      .lerp(V(.45,2.56,17),S(t,14.52,15.36)).lerp(V(0,2.87,-8),rise);
    frame(pos,at,27+25*turn+13*rise);
  }else if(t<18.97){
    const f=(t-17.12)/1.85;
    frame(V(6.31+3.72*f,3.56-1.61*f,7.74-1.92*f),V(9,.25+.53*f,1.89),53);
  }else if(t<20.58){
    const f=(t-18.97)/1.61;
    frame(V(-18.18-f*1.5,1.12+.88*f,-2.9-2.59*f),V(-23.94,2.57,-9),56);
  }else{
    const f=S(t,20.58,23.54);
    frame(V(1.19-f*1.34,1.19+f*.93,-9.54-7.68*f),V(0,3.36-.91*f,-21.64),53-15*f);
  }
}

export function descent(assets,library,survivors,legacy=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.024,108);
  const animate=core(scene,stages[3],true);
  const lights=scene.children.filter(o=>o.isLight).map(o=>[o,o.intensity]);
  const chamber=new T.Group();
  chamber.add(...scene.children.filter(o=>!o.isLight));scene.add(chamber);
  const entry=new T.Group();scene.add(entry);
  const elevator=vault(entry);
  const boss=queen(scene,assets.hive,legacy);
  const shade=contactShadow(),cast=survivors.map((p,i)=>performer(scene,p,assets,library,i!==0));
  const squad=cast.map((a,i)=>patrol(entry,a,i,shade));
  scene.fog=new T.FogExp2(0x182538,.028);
  function render(renderer,t,dt,aspect){
    const h=10.74*(1-S(t,.36,4.13))+.055*Math.sin(t*28)*Math.exp(-((t-4.13)**2)/.04);
    const grip=elevator(t,h);
    const glow=.35+.43*S(t,10.29,16.8)-.42*S(t,19.5,21.63);
    for(const [lamp,power] of lights)lamp.intensity=power*glow;
    let face;
    for(let i=0;i<squad.length;i++){
      const member=cast[i];
      member.root.visible=t<15.96&&(i===0||t<8.62||t>=10.43);
      if(member.root.visible){
        const head=squad[i](t,dt,h,grip);
        if(!i)face=head;
      }
    }
    chamber.visible=t>=10.72;entry.visible=t<17.12;
    boss.update(t);
    animate(t,null,t>17.1?{index:1,active:0,cooldown:0,progress:0}:null,
      t>21.5?{hp:1,action:{name:'HiveCall'}}:null);
    lens(camera,t,aspect,h,face??V(-3.1,1.55,27.4));
    renderer.clear();renderer.render(scene,camera);
  }
  return {render,cues:descentCues,dispose:()=>releaseSet(scene,[...cast,boss])};
}
