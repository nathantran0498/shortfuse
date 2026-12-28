import * as T from '../../../vendor/three.module.min.js';
import {wardenView} from '../../agents/warden/warden-view.js';
import {wardenDevice,wardenSpec} from '../../agents/warden/warden-devices.js';
import {wardenRig,intercepts,recast,crossing} from '../../agents/warden/warden-motion.js';
import {metre} from '../../effects/sand.js';

const v=(...a)=>new T.Vector3(...a),q=()=>new T.Quaternion(),S=T.MathUtils.smoothstep;
const span=3.25;
const hits=[v(-.89,.85,-.49),v(.98,1.24,-.6),v(-.28,1.49,-1.07)].map((to,i)=>({to,at:intercepts[i]}));
function add(parent,g,material,x,y,z){
  const mesh=new T.Mesh(g,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function box(parent,w,h,d,x,y,z,c,lit=false){
  return add(parent,new T.BoxGeometry(w,h,d),lit?new T.MeshBasicMaterial({color:c}):
    new T.MeshStandardMaterial({color:c,roughness:.52,metalness:.31}),x,y,z);
}
function target(root){
  const dummy=new T.Group();root.add(dummy);
  const shell=new T.MeshStandardMaterial({color:0x303247,metalness:.3,roughness:.54});
  const glow=new T.MeshBasicMaterial();
  add(dummy,new T.CylinderGeometry(.23,.15,.6,6),shell,0,1.12,0);
  add(dummy,new T.IcosahedronGeometry(.163,1),shell,0,1.64,0);
  add(dummy,new T.BoxGeometry(.29,.051,.18),glow,0,1.64,.082);
  add(dummy,new T.BoxGeometry(.108,.108,.11),glow,0,1.22,.169).rotation.z=.785;
  for(const s of [-1,1]){
    add(dummy,new T.CylinderGeometry(.096,.075,.79,6),shell,s*.114,.43,0);
    add(dummy,new T.BoxGeometry(.135,.45,.185),shell,s*.26,1.185,0).rotation.z=.22*s;
  }
  return (x,z,hit,t)=>{
    dummy.position.set(x,0,z);
    glow.color.setHex(hit?0xf0e3ff:0xff9366);
    shell.emissive.setHex(hit?0x8222c9:0x230c19);shell.emissiveIntensity=hit?.83+.22*Math.cos(14*t):1;
  };
}
function floor(parent){
  const g=new T.PlaneGeometry(100,100);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:
    'varying vec2 pt; void main(){pt=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec2 pt;
    float grid(vec2 p){
      vec2 d=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
      return (1.-min(1.,min(d.x,d.y)))*(1.-smoothstep(.2,.6,length(fwidth(p))));
    }
    void main(){
      float r=length(pt-vec2(0.,3.));
      vec3 c=mix(vec3(.215,.238,.35),vec3(.054,.063,.14),smoothstep(0.,17.,r));
      c+=vec3(.075,.072,.13)*(grid(pt)+.36*grid(pt*4.));
      c+=vec3(.14,.054,.19)*exp(-.6*length(pt-vec2(-2.,5.)));
      c*=1.-.56*exp(-length(pt)*3.);
      gl_FragColor=vec4(c,1.-smoothstep(13.,32.,r));
    }`});
  const m=add(parent,g,mat,0,-.013,0);m.rotation.x=-Math.PI/2;m.renderOrder=-2;
}
function pillar(root,x,z,w,h,d){
  box(root,w,h,d,x,h/2,z,0x373d56);
  box(root,w+.015,.044,d+.015,x,h-.075,z,0xb2adff,true);
  for(const s of [-1,1])box(root,.022,h-.23,.019,x+s*(w/2-.041),h/2,z+d/2,0x9878f4,true);
  box(root,w+.055,.12,d+.055,x,.06,z,0x171827);
}
export function wardenStage(scene,body,hands,first,action){
  const {key}=action,gate=key==='E',ult=key==='X',snare=key==='C',dock=key==='Q';
  const root=new T.Group(),arena=new T.Group(),view=wardenView(key),held=wardenDevice(key);
  const pose=wardenRig(first?hands:body,first);
  scene.add(root,held.root);root.add(arena,view.root);floor(root);
  const center=gate?v(0,1.06,-3.3):ult?v(0,1.47,-5.7):v(0,0,dock?-2.52:-5.18);
  const end=center.clone();
  if(gate){
    end.x=-span*metre/2;
    for(const s of [-1,1])pillar(arena,s*(span*metre/2+.185),center.z,.37,2.23,1.04);
    view.root.rotation.x=Math.PI/2;
  }
  if(ult){
    pillar(arena,0,center.z-.18,1.17,2.06,.36);
    view.root.rotation.x=Math.PI/2;
  }
  const dummies=Array.from({length:gate?1:snare?2:ult?4:0},()=>target(arena));
  const incoming=dock?hits.map(()=>add(arena,new T.IcosahedronGeometry(.064,1),
    new T.MeshBasicMaterial({color:0xff9c55}),0,0,0)):[];
  const endQ=gate?q().setFromAxisAngle(v(0,0,1),-Math.PI/2):view.root.quaternion.clone();
  view.root.position.copy(center);
  const launch=v(),turn=q(),targets=[v(),v()];
  let launched=false;
  function update(dt){
    const {time:t,age,landed:a,flight}=action;
    const native=body.userData.deform;
    if(!first){
      native.travel(dt,0,0);
      native.pose(dt,{slot:2,weaponId:'usp'});
    }
    const tilt=ult?.063:gate?.182:dock?.477:.288;
    if(first){
      root.rotation.x=tilt*(.43+.57*S(t,-.08,.52));
      root.position.set(0,-1.65,0).applyQuaternion(root.quaternion);
    }
    arena.visible=action.perform;
    view.root.visible=a>=0;
    held.root.visible=a<0;
    if(t>=0&&!launched){
      // Sample the precise release point even if a slow frame skipped contact.
      pose.sample({key,age:action.release,time:-1e-7,landed:-flight},held.root);
      launch.copy(root.worldToLocal(held.root.position.clone()));
      turn.copy(root.quaternion).invert().multiply(held.root.quaternion);
      launched=true;
    }
    pose.sample(action,held.root);
    if(t>=0&&a<0){
      const u=t/flight;
      const p=launch.clone().lerp(end,u);
      p.y+=(gate?.056:snare?.65:ult?.24:.195)*4*u*(1-u);
      held.root.position.copy(root.localToWorld(p));
      held.root.quaternion.copy(root.quaternion).multiply(turn.clone().slerp(endQ,u));
      if(snare||ult)held.root.rotateX(-Math.PI*2*u);
    }
    if(dock){
      view.update({age:a,activateAt:recast,hits});
      incoming.forEach((m,i)=>{
        const {to,at}=hits[i],left=at-a;
        m.visible=left>0&&left<.58;
        if(m.visible)m.position.copy(center).addScaledVector(to,metre).addScaledVector(v(to.x*.92,.74,-3),left);
      });
    }else if(snare){
      for(const [i,s] of [-1,1].entries()){
        const x=s*(1.22+.53*S(a,0,1.66)),z=s*.64+.25*Math.sin(3*age+i);
        targets[i].set(x,.41,z);dummies[i](x*metre,center.z+z*metre,a>=0&&a<wardenSpec.C.duration,age);
      }
      view.update({age:a,targets});
    }else if(gate){
      const state=view.update({age:a,span,triggerAt:crossing});
      const z=a<crossing?-2.85*(1-S(a,.15,crossing)):.89*S(a,crossing,crossing+1.8);
      dummies[0](.32,center.z+z,state.revealed,age);
    }else{
      const state=view.update({age:a});
      [[-1.8,1.2],[2.8,-1.5],[-7,-4],[8,5.5]].forEach(([x,z],i)=>
        dummies[i](x*metre,center.z+z*metre,state.radius>=Math.hypot(x,z),age));
    }
  }
  // Keep orbit controls around Warden until release, then follow the shot.
  function follow(camera,focus){
    if(first)return;
    const a=action.landed,wide=Math.max(1,1.42/camera.aspect);
    const p=S(action.time,-.08,action.flight+.4),sweep=ult?S(a,.7,2.8):0;
    const aim=center.clone();
    aim.y=snare?.49:dock?.61:ult?1.44:1.09;
    const pos=snare?v(4.66,5.4,4.73):gate?v(.09,1.21,3.89):dock?v(2.57,1.53,2.48):
      v(.93-1.49*S(a,.28,5.36),.46-.32*S(a,.31,4.67),2.34-1.09*S(a,.4,5.31)).lerp(v(18,23,32).multiplyScalar(1+.21*S(a,5.7,7.1)),sweep);
    if(ult)aim.y+=sweep*2.9;
    camera.position.lerp(pos.multiplyScalar(wide).add(aim),p);
    camera.position.x+=Math.sin(p*Math.PI)*2.15;
    const goal=focus.clone().lerp(aim,p);
    if(dock){
      const tap=S(a,.46,.95)*(1-S(a,1.29,1.69));
      camera.position.lerp(v(2.36,1.82,-1.88),tap);
      goal.lerp(v(0,1.16,-.52),tap);
    }
    camera.lookAt(goal);
  }
  function dispose(){
    pose.restore();held.root.removeFromParent();held.dispose();view.dispose();root.removeFromParent();
    const resources=new Set();
    root.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}});
    for(const r of resources)r.dispose();
  }
  return {update,dispose,follow};
}
