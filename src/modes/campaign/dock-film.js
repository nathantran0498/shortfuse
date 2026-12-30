import * as T from 'three';
import {localTravel} from '../../agents/locomotion.js';
import {performer,extra,contactShadow,releaseSet} from './campaign-film.js';
import {harbour} from './dock-harbour.js';
import {berth,waterLevel} from './dock-water.js';
import {deckY} from './dock-launch.js';
import {nightSky} from './scenario-yard.js';
import {scenery} from './scenario-scenery.js';
import {waterEffects} from './dock-spray.js';

const {smoothstep,lerp,clamp}=T.MathUtils;
const V=(...v)=>new T.Vector3(...v),pi=Math.PI;
const edge=-28-berth.z,castOff=6.57;
// Coordinates are relative to the waterline of the moored launch. The same
// quay, rescue boat, lights and skyline are used on either side of the cut.
function port(scene){
  const quay=new T.Group();quay.position.set(-berth.x,1,-berth.z);scene.add(quay);
  const kit=scenery(quay);
  let seed=745;
  const {launch,water,lights}=harbour(quay,kit,()=>((seed=Math.imul(seed,16807)>>>0)/4294967296),true);
  scene.add(launch);nightSky(scene);
  const {box,cylinder,sign,light}=kit;
  const navy=0x142131;
  for(let i=0;i<6;i++)for(let k=0;k<7;k++){
    const x=17.5+i*3,z=-26.5+k*3;
    box(x,-.015,z,2.982,.029,2.985,(k+i)%3?0x495666:0x404e5d);
    if(k===0){
      box(x,.008,-27.78,2.96,.015,.091,0xffae38);
      box(x,-.532,-28.07,.192,1.02,.162,navy);
      box(x,-.13,-28.16,.178,.138,.06,0xffac32,0,0,true);
    }
    if(i===1||i===3)box(x+1,.008,z,.074,.015,1.764,0xb9b7a1);
  }
  for(const [x,z,w,c] of [[20,-21,3.14,0x98332b],[30.4,-17,5.16,0x076678],[19,-14,3.24,0x12627d]]){
    box(x,1.24,z,w,2.48,2.5,c);
    for(let i=0;i<w-.2;i+=.22)box(x-w/2+i+.1,1.24,z-1.265,.055,2.44,.072,c);
    for(const side of [-1,1])box(x,1.24+side*1.21,z-1.28,w,.087,.118,navy);
  }
  for(const x of [17.9,32.1]){
    cylinder(x,3.16,-23,.095,6.32,navy);
    box(x,6.29,-23,1.65,.285,.38,navy);
    box(x,6.27,-23.21,1.6,.183,.035,0xacfaff,0,0,true);
    light(x,6.24,-23.45,0x95faff,4.02);
    box(x,3.5,-23.1,2.16,1.437,.073,navy);
    sign(x,3.808,-23.16,pi,2.014,.636,'DOCK 07','#122537','#ffd995');
    box(x,3.057,-23.18,1.94,.15,.03,0xff9744,0,0,true);
  }
  kit.finish();
  return {launch,water,update(t){
    const elapsed=Math.max(0,t-castOff);
    const dist=2.48*elapsed**2/(1+elapsed*.22);
    const speed=2.48*elapsed*(2+elapsed*.22)/(1+elapsed*.22)**2;
    const turn=.36*smoothstep(elapsed,.53,2.33);
    const drift=dist*.367;
    water.update(t,launch,berth.x+dist,berth.z-drift,turn,speed,.048*Math.sin(Math.min(pi,elapsed*1.414)));
    lights(t);
  }};
}

// Leave through the unrailed entry in pairs, keeping a covering shooter
// on the quay until there is a clear line of fire from the deck.
const places=[
  [-2.42,4.37,-1.49,-3.72,-.78],
  [-.91,3.448,-.521,-2.562,.354],
  [.492,4.12,-.982,-1.511,-.95],
  [1.791,5.14,-.325,-.464,.207]
];
const volleys=[
  [.31,.46,1.17,3.92,4.08,5.77,5.91,6.85,7.07],
  [.71,.85,1.57,1.72,4.86,5.02,6.39,6.52,7.38],
  [.19,1.11,1.255,2.28,2.47,3.16,5.55,5.71,6.74],
  [.58,.739,1.89,2.04,2.93,3.08,3.96,4.117,6.15,6.31,7.63]
];
function gunner(scene,launch,p,assets,library,index,count,shadow,cues){
  const agent=performer(scene,p,assets,library);
  const {root,chest,model,motion}=agent;
  const slot=count===1?3:count===2?[0,3][index]:count===3?[0,1,3][index]:index;
  const [x,z,entry,tx,tz]=places[slot];
  const path=new T.CatmullRomCurve3([V(x,0,z),V(entry,0,edge+.21),V(entry,0,1.54),V(tx,0,tz)]);
  const start=count===1?3.71:1.57+slot*.867,duration=[2.115,1.861,2.064,1.986][slot];
  const primary=!!p.guns[1],blast=root.getObjectByName(primary?'AKFlash':'Flash')||root.getObjectByName(primary?'AK47':'USP');
  const fire=volleys[slot];
  for(const t of fire)cues.push([t,primary?'rifle':'pistol']);
  const light=new T.PointLight(0xffaa38,0,2.68);
  const casing=new T.Mesh(new T.CylinderGeometry(.008,.019,.936,6).rotateX(pi/2),new T.MeshBasicMaterial({color:0xffc67b}));
  const star=new T.Mesh(new T.OctahedronGeometry(.087),new T.MeshBasicMaterial({color:0xffed96}));
  const shade=shadow.clone();scene.add(shade,light,casing,star);
  const prev=V(),pos=V(),aim=V(),tip=V();
  let next=0,last=-1;
  function pose(t,dt){
    const u=clamp((t-start)/duration,0,1);
    path.getPointAt(.66*u+.34*smoothstep(u,0,1),pos);
    const deck=1-smoothstep(pos.z,1.84,edge+.119);
    const walk=smoothstep(u,0,.084)*(1-smoothstep(u,.893,1));
    const speed=walk*path.getLength()/duration;
    const side=slot%2===0?-1:1;
    const heading=.096*Math.cos(t*2.27+index)+side*.12-.92*smoothstep(t,castOff,castOff+1.87);
    root.rotation.y=pi+heading;
    const duck=(slot===1?.85:slot===2?.22:.029)*(1-walk)+.127*smoothstep(t,6.52,6.91);
    while(fire[next]<=t){
      last=fire[next++];
      motion.play(primary?'AKFire':'Fire');
    }
    model.update(dt,speed,duck,false,localTravel(pos.x-prev.x,pos.z-prev.z,root.rotation.y));
    prev.copy(pos);
    const elapsed=t-last,kick=1-smoothstep(elapsed,0,.131);
    chest.rotation.x=-.069-.325*walk+.146*kick-.159*smoothstep(t,6.65,8.02);
    root.userData.deform.pose(dt,motion,duck);
    pos.y=deckY;
    root.position.copy(pos).applyMatrix4(launch.matrixWorld);
    root.position.y=lerp(1,root.position.y,deck);
    shade.position.copy(root.position);shade.position.y+=.012;
    light.intensity=kick*3.29;
    casing.visible=star.visible=elapsed<.092;
    if(kick>0){
      blast.getWorldPosition(tip);
      aim.set(Math.sin(heading),-.055,Math.cos(heading));
      light.position.copy(tip).addScaledVector(aim,.11);star.position.copy(light.position);
      star.scale.set(1.14*kick,.756*kick,2.17*kick);star.rotation.set(.31,t*14,.44);
      casing.position.copy(tip).addScaledVector(aim,.85+elapsed*52);
      casing.lookAt(tip);casing.scale.z=.47+kick*.45;
    }
  }
  for(let i=0;i<11;i++)pose(0,.09);
  return {pose,dispose:agent.dispose};
}

// A running start carries the two front runners off the end of the pier.
// Once airborne their feet cannot steer back onto the wharf.
export const dives=[
  {at:8.203,x:.56,vx:1.826,vz:-3.87,vy:2.02},
  {at:8.636,x:-1.47,vx:1.62,vz:-3.19,vy:1.16}
];
const gravity=9.81;
export function impact(d){
  // Intersect the descending trajectory with the moving wave surface.
  let lo=d.vy/gravity,hi=1.5;
  for(let i=0;i<14;i++){
    const t=(lo+hi)/2;
    const surface=waterLevel(berth.x+d.x+d.vx*t,berth.z+edge+d.vz*t,d.at+t);
    if(1+d.vy*t-.5*gravity*t*t>surface)lo=t;else hi=t;
  }
  return {x:d.x+d.vx*hi,z:edge+d.vz*hi,at:d.at+hi};
}
function pursuer(scene,asset,i,legacy,shadow){
  const actor=extra(scene,asset,i,legacy,shadow);
  const {body,shade,mixer,sprint,reach,stride,run}=actor;
  const jump=dives[i];
  const speed=jump?Math.hypot(jump.vx,jump.vz):actor.speed;
  const arrival=jump?.at??(7.07+(i%4)*.41+Math.floor(i/4)*.29);
  const lane=jump?.x??[-3.6,-2.77,2.87,3.84,.239,-1.1,1.33,-4.72,2.089][i-2];
  function update(t,view){
    const age=t-arrival,leap=Math.max(0,age);
    const z=jump?edge+Math.max(0,-age)*speed+jump.vz*leap:edge+1.04+Math.max(0,-age)*speed;
    const x=jump?lane+jump.vx*leap+.32*Math.min(0,age):lane*(1-.56*smoothstep(z,4,7))+.18*Math.sin(i+t*3);
    const y=jump?1+jump.vy*leap-.5*gravity*leap*leap:1;
    body.position.set(x,Math.max(-3,y),z);
    body.visible=y> -2.05&&view(body.position);
    shade.visible=body.visible&&(!jump||age<0);
    if(!body.visible)return;
    shade.position.set(x,1.017,z);
    const reaching=smoothstep(age,-.43,.094);
    body.rotation.set(jump?.42*leap+2.031*leap*leap:0,pi-(jump?.38:1.194)*reaching,0,'YXZ');
    const grab=jump?.88*reaching:reaching;
    sprint.setEffectiveWeight(1-grab);reach.setEffectiveWeight(grab);
    sprint.time=run.duration*((age*speed/stride+50+i*.23)%1);
    reach.time=(age+12*reach.getClip().duration+.36)%reach.getClip().duration;
    mixer.update(0);
  }
  return {update,dispose:actor.dispose};
}
export function dockDeparture(assets,library,party,legacy=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.042,128);
  const {launch,water,update}=port(scene);
  scene.background=new T.Color(0x112840);scene.fog=new T.FogExp2(0x132c45,.027);
  const moon=new T.DirectionalLight(0x94dafa,2.38);moon.position.set(2,7,-4);
  const fill=new T.DirectionalLight(0xffe6c7,2.06);fill.position.set(-3,4,6);
  const deck=new T.PointLight(0xffc98b,7.1,6.83);deck.position.set(.54,2.986,0);launch.add(deck);
  scene.add(moon,fill,new T.HemisphereLight(0xbae3ff,0x898490,1.4));
  update(0);
  const hits=dives.map(impact);
  for(const h of hits)water.disturb(berth.x+h.x,berth.z+h.z,h.at,1.26);
  const spray=waterEffects(scene,launch,hits);
  const cues=[[.05,'harbourIdle'],[1.22,'zRoar'],[1.86,'harbourIdle'],[2.77,'step'],[3.43,'step'],[3.89,'zShriek'],[4.68,'step'],
    [5.42,'harbourIdle'],[5.91,'zRoar'],[6.24,'boatStart'],[7.39,'zShriek'],[8.32,'zRoar'],...hits.map(h=>[h.at,'plunge'])];
  for(let i=0;i<8;i++)cues.push([6.84+i*.626,'boatDrive']);
  const shadow=contactShadow(),crew=party.map((p,i)=>gunner(scene,launch,p,assets,library,i,party.length,shadow,cues));
  const pack=Array.from({length:11},(_,i)=>pursuer(scene,assets[i%5===4?'walker':'runner'],i,legacy,shadow));
  cues.sort((a,b)=>a[0]-b[0]);
  const volume=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere(V(),1.66);
  const inView=pos=>{sphere.center.copy(pos);sphere.center.y+=.97;return volume.intersectsSphere(sphere);};
  function render(renderer,t,dt,aspect){
    update(t);
    spray(t,t-castOff);
    const set=(pos,at,fov)=>{
      camera.position.set(...pos);camera.lookAt(...at);
      camera.aspect=aspect;camera.fov=Math.min(101,fov*Math.max(1,1.48/aspect));camera.updateProjectionMatrix();
    };
    const {x,z}=launch.position;
    if(t<2.02){
      const f=t/2.02;
      set([3.27-4.12*f,2.159+.21*f,8.77-.45*f],[crew.length===1?1.74:-.16,2.189,4.05],crew.length===1?39:51);
    }else if(t<4.41){
      const f=(t-2.02)/2.39;
      set([-7.89+f*1.02,4.97+f,3.35-f*4.11],[-.37,1.9,2.34],54);
    }else if(t<6.72){
      const f=(t-4.41)/2.31;
      set([-.36-.76*f,2.57+.27*f,-2.738],[-1.24,2.24,1.95],62);
    }else if(t<8.18){
      const f=(t-6.72)/1.46;
      set([-6.763,2.961+.42*f,-5.348],[x-.33,1.64,1.13],55);
    }else if(t<9.891){
      const f=(t-8.18)/1.711;
      set([-4.29+2.38*f,2.48-f*.661,-3.28],[.69,1.82-1.38*f,.354],51);
    }else{
      const f=(t-9.891)/3.12;
      set([x-12.87-4.12*f,3.51+5.84*f,z-6.913-6.34*f],[x-.874,1.413,z],45);
    }
    camera.updateMatrixWorld();
    volume.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const member of crew)member.pose(t,dt);
    for(const zombie of pack)zombie.update(t,inView);
    renderer.clear();renderer.render(scene,camera);
  }
  return {render,cues,dispose:()=>releaseSet(scene,[...crew,...pack])};
}
