import * as T from '../../../vendor/three.module.min.js';
import {supportDrone} from './support-drone-model.js';
import {droneRadius,medicDuration,dronesLive} from './scenario-drones.js';

const tau=2*Math.PI;
const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
const material=color=>new T.MeshBasicMaterial({...glow,color});
const box=new T.BoxGeometry();
const vec=new T.Vector3(),forward=new T.Vector3(0,0,1);

function halo(){
  const mesh=new T.Mesh(new T.CircleGeometry(droneRadius,96),new T.ShaderMaterial({
    ...glow,side:T.DoubleSide,uniforms:{t:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform float t;
      void main(){
        float d=length(v),a=atan(v.y,v.x);
        float ripple=fract(2.*d-2.*t);
        float wave=pow(1.-ripple,6.)*(1.-smoothstep(.65,1.,d));
        float ring=smoothstep(.986,.994,d);
        float ticks=smoothstep(.72,.92,cos(a*48.))*(smoothstep(.938,.94,d)-smoothstep(.97,.975,d));
        float f=.045+.24*wave+.62*ring+.37*ticks+.09*pow(d,8.);
        gl_FragColor=vec4(.08,1.,.72,f*min(1.,(5.-t)*6.));
      }`
  }));
  mesh.rotation.x=-Math.PI/2;
  return mesh;
}
function flare(){
  const sprite=new T.Sprite(new T.SpriteMaterial({...glow,map:glowMap(),color:0xff8030}));
  return sprite;
}
let disk;
function glowMap(){
  if(disk)return disk;
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),r=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [stop,v] of [[0,1],[.11,.88],[.26,.46],[.55,.14],[1,0]])r.addColorStop(stop,'rgba(255,255,255,'+v+')');
  ctx.fillStyle=r;ctx.fillRect(0,0,64,64);
  return disk=new T.CanvasTexture(c);
}
function tracer(group){
  const fx=new T.Group(),a=new T.Vector3(),b=new T.Vector3();
  const beam=new T.Mesh(box,material(0xff6918)),core=new T.Mesh(box,material(0xffecae));
  const fire=flare(),impact=flare(),spark=new T.Object3D();
  const sparks=new T.InstancedMesh(box,material(0xffb84a),10);
  sparks.frustumCulled=false;
  fx.add(beam,core,fire,impact,sparks);group.add(fx);
  return (body,shot,age,scale)=>{
    fx.visible=age<.27;
    if(!fx.visible)return;
    a.set(62*shot.side,-37,201);body.localToWorld(a);
    b.set(shot.x,shot.y,shot.z);
    const dist=a.distanceTo(b),t=Math.min(1,age/.13);
    fire.position.copy(a);fire.scale.setScalar(.34*scale*(1-t));
    // Perspective magnifies any gap at the near barrel. Fade the owner's
    // trace in place, while distant traces recede towards the impact.
    const close=scale<1,travel=close?0:t*t;
    vec.subVectors(b,a).normalize();
    for(const mesh of [beam,core]){
      const width=(mesh===beam?.027:.009)*(close?2*scale:1);
      mesh.scale.set(width,width,dist*(1-travel));
      mesh.material.opacity=(mesh===beam?.48:1)*(1-t*t);
      mesh.quaternion.setFromUnitVectors(forward,vec);
      mesh.position.lerpVectors(a,b,.5+.5*travel);
    }
    const u=age/.27;
    impact.position.copy(b).addScaledVector(vec,-.16);
    impact.scale.setScalar(.64*(1-u));sparks.position.copy(impact.position);
    sparks.material.opacity=1-u*u;
    for(let j=0;j<sparks.count;j++){
      const angle=2.4*j+shot.at,spread=.15+.33*(j%3)/2;
      vec.set(Math.sin(angle),Math.cos(angle),Math.sin(3*angle)).normalize();
      spark.quaternion.setFromUnitVectors(forward,vec);
      spark.position.copy(vec).multiplyScalar(spread*Math.sqrt(u)+.04);spark.position.y-=.2*u*u;
      spark.scale.set(.012,.012,.12*(1-u)+.01);
      spark.updateMatrix();sparks.setMatrixAt(j,spark.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
  };
}
function healing(group,emitter=false){
  const count=emitter?3:6;
  const crosses=new T.InstancedMesh(box,material(0x51ffc5),count*2);
  crosses.frustumCulled=false;
  const piece=new T.Object3D();
  group.add(crosses);
  return (origin,t,camera,scale)=>{
    crosses.visible=t<.5;
    if(!crosses.visible)return;
    const u=t*2;
    crosses.position.copy(origin);
    if(emitter){
      crosses.quaternion.copy(camera.quaternion);
      crosses.scale.setScalar(scale);
    }
    crosses.material.opacity=1-u*u;
    for(let i=0;i<count;i++){
      if(emitter){
        piece.position.set((i-1)*(.085+.09*u),-.05-(i===1?.34:.22)*u,0);
      }else{
        const a=tau*i/6+u*.48;
        piece.position.set(.45*Math.sin(a),.33+.21*(i%3)+.95*u,.45*Math.cos(a));
        piece.rotation.y=a;
      }
      const size=.09+.055*Math.sin(u*Math.PI);
      for(let j=0;j<2;j++){
        piece.scale.set(j?.035:size,j?size:.035,.035);
        if(emitter)piece.scale.multiplyScalar(.48);
        piece.updateMatrix();crosses.setMatrixAt(i*2+j,piece.matrix);
      }
    }
    crosses.instanceMatrix.needsUpdate=true;
  };
}
function companion(parent,medic){
  const group=new T.Group();parent.add(group);
  const rig=supportDrone(medic),side=medic?-1:1;
  group.add(rig);
  const field=medic?halo():null,shoot=medic?null:tracer(group);
  if(field)group.add(field);
  let pulse;
  const lamp=flare();
  lamp.material.color.set(medic?0x24ffbf:0xff6312);
  group.add(lamp);
  return (p,y,time,camera)=>{
    group.visible=medic?p.medicCycle!=null:!!p.perk.gunner;
    if(!group.visible)return;
    const yaw=p.slot?p.yaw+Math.PI:p.lookYaw??0;
    const phase=time*3+p.slot*1.7+side;
    // The normal shoulder sockets are beside or behind the owner's eyes.
    // Frame the same rig in the upper periphery only for that first-person pass.
    let scale=1;
    if(camera){
      // Keep the visual sockets inside the character's collision radius.
      const depth=.20,halfHeight=depth/camera.projectionMatrix.elements[5];
      const halfWidth=depth/camera.projectionMatrix.elements[0];
      scale=.49*Math.min(halfHeight,halfWidth);
      const lift=.58+.032*Math.sin(phase)-.14*Math.sin(camera.rotation.x);
      const offset=Math.min(.51,.3*camera.aspect);
      rig.position.set(side*halfWidth*(offset+.012*Math.cos(phase)),halfHeight*lift,-depth);
      camera.localToWorld(rig.position);
    }else{
      const paired=p.perk.gunner&&p.medicCycle!=null;
      const x=side*.5,z=paired?0:.14;
      rig.position.set(p.x+x*Math.cos(yaw)+z*Math.sin(yaw),y+1.86-.35*p.duck+.045*Math.sin(phase),p.z-x*Math.sin(yaw)+z*Math.cos(yaw));
    }
    rig.scale.setScalar(.001*scale);
    rig.spin(time);
    const shot=p.perk.gunner?.shot,age=time-shot?.at;
    if(!medic&&age<.56)rig.lookAt(shot.x,shot.y,shot.z);
    else rig.rotation.set(.035*Math.sin(phase),yaw+Math.PI,.03*Math.cos(phase),'YXZ');
    if(field){
      field.visible=p.medicCycle<medicDuration;
      field.material.uniforms.t.value=p.medicCycle;
      field.position.set(p.x,y-p.height+.028,p.z);
    }else shoot(rig,shot,age,scale);
    lamp.position.set(0,medic?-67:0,medic?0:145);rig.localToWorld(lamp.position);
    lamp.scale.setScalar(scale*(field?.visible ? .52+.13*Math.sin(time*tau*2):.13));
    if(camera&&field?.visible)(pulse??=healing(group,true))(lamp.position,p.medicCycle%.5,camera,scale);
    else pulse?.(null,Infinity);
  };
}

// Allocate only owned companions. Keep one small set of effects per survivor.
export function droneView(root,s){
  const slots=new Map();
  function update(eye,camera){
    if(!dronesLive(s))return clear();
    for(const p of s.party){
      let slot=slots.get(p);
      if(slot)slot.group.visible=!!p.hp;
      if(!p.hp)continue;
      if(!slot){
        if(!p.perk.gunner&&p.medicCycle==null&&!p.perk.mending)continue;
        slot={group:new T.Group()};root.add(slot.group);slots.set(p,slot);
      }
      const y=s.arena.ground(p.x,p.z)+p.height;
      const firstPerson=p===eye&&!eye.remote?camera:null;
      if(slot.gun||p.perk.gunner)(slot.gun??=companion(slot.group,false))(p,y,s.time,firstPerson);
      if(slot.aid||p.medicCycle!=null)(slot.aid??=companion(slot.group,true))(p,y,s.time,firstPerson);
      if(p.perk.mending&&(p!==eye||eye.remote))(slot.heal??=healing(slot.group))(vec.set(p.x,y,p.z),s.time-p.perk.mending.at);
      else slot.heal?.(null,Infinity);
    }
  }
  function clear(){
    for(const {group} of slots.values())group.visible=false;
  }
  return {update,clear};
}
