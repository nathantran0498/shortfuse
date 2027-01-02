import {campaignName} from '../../core/game-labels.js';
import * as T from '../../../vendor/three.module.min.js';
import {tumble} from '../../agents/throw-motion.js';
import {demolitionModel} from './scenario-grenade.js';
import {droneView} from './support-drone-view.js';
import {demolition} from './scenario-ammo.js';

// One instanced draw for the rolling fireballs, smoke plumes and burning targets.
function plumes(root){
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      varying vec3 state;
      void main(){
        vec4 anchor=modelViewMatrix*instanceMatrix[3];
        anchor.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*anchor;
        coord=uv*2.-1.;state=instanceColor;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying vec3 state;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 q=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        return mix(mix(hash(q),hash(q+vec2(1,0)),t.x),mix(hash(q+vec2(0,1)),hash(q+1.),t.x),t.y);
      }
      void main(){
        float age=state.x;
        vec2 p=coord;
        float d=length(p);
        if(d>1.)discard;
        p.y-=age*1.5;
        p*=3.1;p+=state.y*57.;
        float f=noise(p)*.53+noise(p*2.1)*.26+noise(p*4.3)*.14+noise(p*8.)*.07;
        float cloud=1.-smoothstep(.44,1.,d+.7*(f-.5));
        float heat=clamp(1.14-1.32*age-.34*d+1.8*(f-.48),0.,1.);
        vec3 col=mix(vec3(.045,.035,.049),vec3(.19,.125,.102),f);
        col=mix(col,vec3(.92,.06,.008),smoothstep(.12,.44,heat));
        col=mix(col,vec3(1.,.52,.012),smoothstep(.43,.73,heat));
        col=mix(col,vec3(1.,.96,.63),smoothstep(.69,.94,heat));
        float alpha=cloud*(1.-smoothstep(.88,1.,d))*(1.-smoothstep(.43,1.,age));
        gl_FragColor=vec4(col,alpha*state.z);
        #include <colorspace_fragment>
      }`
  }),192);
  mesh.frustumCulled=false;mesh.renderOrder=3;root.add(mesh);
  const mat=new T.Matrix4(),color=new T.Color();
  mesh.setColorAt(0,color);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.count=0;
  return {
    puff(x,y,z,w,h,t,seed,opacity){
      if(t>=1||t<0||mesh.count>=192)return;
      mesh.setMatrixAt(mesh.count,mat.makeScale(w,h,1).setPosition(x,y,z));
      mesh.setColorAt(mesh.count++,color.setRGB(t,seed,opacity));
    },
    reset(){mesh.count=0;},
    flush(){
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  };
}

// The perimeter is fixed at the damage radius from landing until the wave fades.
// Sample cover along the ground so the field stops at solid walls.
function field(){
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(3*194),3),idx=[];
  for(let i=1;i<=192;i++)idx.push(0,i,i+1);
  geo.setAttribute('position',pos);geo.setIndex(idx);
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{age:{value:0},radius:{value:demolition.radius}},
    vertexShader:`varying vec2 ground;
      void main(){ground=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 ground;
      uniform float age,radius;
      void main(){
        float r=length(ground)/radius,a=atan(ground.y,ground.x);
        float edge=smoothstep(.978,.992,r);
        float marks=step(.936,r)*step(.78,fract(a*7.6394));
        float pulse=.5+.5*cos(age*23.);
        float wave=1.-pow(1.-min(max(age,0.)*3.,1.),3.);
        float front=1.-smoothstep(.01,.085,abs(r-wave));
        float shine=age<0.?(.08+.12*pulse)*r*r:front+.62*(1.-wave);
        float power=shine+edge+.85*marks;
        vec3 c=mix(vec3(1.,.15,.018),vec3(1.,.76,.24),edge+.35*front);
        gl_FragColor=vec4(c,power*(1.-smoothstep(.28,.72,age)));
      }`
  });
  const disk=new T.Mesh(geo,material);disk.frustumCulled=false;
  disk.place=(o,s)=>{
    const radius=material.uniforms.radius.value=o.spec?.radius??demolition.radius;
    disk.position.set(o.x,o.y-.052,o.z);
    for(let i=0;i<=192;i++){
      const a=i*Math.PI/96,dx=Math.sin(a),dz=Math.cos(a);
      let r=radius,low=0,high=r;
      for(let j=0;j<9;j++){
        const q={x:o.x+dx*r,z:o.z+dz*r};
        if(s.arena.open(o,q,0,o.y,1)&&!s.skills.separated(o,q)){
          low=r;if(!j)break;
        }else high=r;
        r=(low+high)*.5;
      }
      pos.setXYZ(i+1,dx*low,0,dz*low);
    }
    pos.needsUpdate=true;
  };
  return disk;
}
const hash=n=>Math.abs(Math.sin(n*143.63+1.244)*4237)%1;
export function ordnanceView(scene,s){
  const root=new T.Group();root.name=campaignName+' · Hỏa lực';scene.add(root);
  const light=new T.PointLight(0xff8127,0,8,1.7);root.add(light);
  const drones=droneView(root,s);
  const smoke=plumes(root),pending=new Map(),idle=[],bursts=[];
  const streaks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
    color:0xffc653,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  }),512);
  root.add(streaks);streaks.frustumCulled=false;streaks.renderOrder=4;
  const spark=new T.Object3D(),direction=new T.Vector3(),up=new T.Vector3(0,1,0);
  function fireball(o,r,age,large){
    const t=age/(large?1.23:.24);
    const expand=1-Math.pow(1-Math.min(1,t*3.15),4);
    if(t<.36&&large){
      light.position.set(o.x,o.y+1,o.z);
      light.intensity=Math.max(light.intensity,115*(1-t/.36)**3);
    }
    // A low collar of flame anchors the blast. A brighter, taller core rises through it.
    if(large){
      for(let j=0;j<9;j++){
        const a=j*Math.PI*2/9,d=r*(.15+.52*expand);
        smoke.puff(o.x+Math.cos(a)*d,o.y+.16+t*.77,o.z+Math.sin(a)*d,r*.61,r*.34,t*1.6,hash(28+j),.92);
      }
      for(let j=0;j<5;j++){
        const d=r*(.12+.58*expand);
        smoke.puff(o.x+.35*Math.sin(j*8),o.y+.22+d*(.23+j*.28)+t*.6,o.z+.22*Math.cos(j),d,d*1.25,t*1.16,hash(70+j),1.);
      }
    }
    const n=large?24:4;
    for(let i=0;i<n;i++){
      const f=t-.125*hash(i)*Math.min(i,1);
      if(f<0)continue;
      const a=i*2.39996;
      const d=r*(i?.12+.52*hash(i+8):0)*expand;
      const size=r*(large?.43+.34*hash(i+12):.36)*(.29+.71*expand);
      const y=o.y+(large?.2+.42*size+f*(1.1+2.5*hash(i+4)):.25*f);
      smoke.puff(o.x+Math.cos(a)*d,y,o.z+Math.sin(a)*d,size,size*(large?1.14:1),f,hash(i+6),large?.94:.7);
    }
    for(let i=0;i<(large?138:10)&&streaks.count<512;i++){
      const u=t/(.25+.74*hash(4+i));
      if(u>=1)continue;
      const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a);
      const d=r*(.4+.56*hash(i+9)),h=r*(.2+1.08*hash(i+2));
      const dist=d*(1-(1-u)**3),y=h*4*u*(1-u);
      spark.position.set(o.x+dx*dist,o.y+y,o.z+dz*dist);
      direction.set(3*d*dx*(1-u)**2,h*(4-8*u),3*d*dz*(1-u)**2);
      spark.quaternion.setFromUnitVectors(up,direction.normalize());
      const w=(large?.027:.014)*(1-u);
      spark.scale.set(w,w*(2+13*(1-u)**3),w);spark.updateMatrix();
      streaks.setMatrixAt(streaks.count++,spark.matrix);
    }
  }
  function burst(o,r,large){
    if(bursts.length>=24)bursts.splice(bursts.findIndex(b=>!b.large),1);
    bursts.push({o,r,large,time:s.time});
    if(large){track(o);pending.get(o).end=s.time;}
  }
  function release(g,v){
    v.group.visible=false;idle.push(v);pending.delete(g);
  }
  function clear(){
    drones.clear();
    for(const [g,v] of pending)release(g,v);
    bursts.length=0;light.intensity=0;smoke.reset();smoke.flush();streaks.count=0;
  }
  function track(g){
    if(!pending.has(g)){
      let v=idle.pop();
      if(!v){
        const group=new T.Group(),model=new T.Group(),body=demolitionModel(),disk=field();
        body.position.y=-.068;body.getObjectByName('Cần gạt').visible=body.getObjectByName('Vòng chốt').visible=false;
        model.add(body);group.add(model,disk);root.add(group);v={group,model,disk};
      }
      v.group.visible=true;v.disk.visible=false;v.end=null;pending.set(g,v);
    }
  }
  function update(eye,camera){
    drones.update(eye,camera);
    smoke.reset();light.intensity=0;streaks.count=0;
    for(const g of s.grenades)track(g);
    for(const [g,v] of pending){
      if(v.end===null&&!s.grenades.includes(g)||v.end!==null&&s.time-v.end>.72){release(g,v);continue;}
      v.model.visible=v.end===null;
      v.model.position.set(g.x,g.y,g.z);
      if(g.flying)tumble(v.model,g);
      else{
        v.model.rotation.set(0,g.yaw,0);
        if(!v.disk.visible){v.disk.place(g,s);v.disk.visible=true;}
        v.disk.material.uniforms.age.value=v.end===null?-g.fuse:s.time-v.end;
      }
    }
    for(let i=bursts.length-1;i>=0;i--){
      const {o,r,large,time}=bursts[i],age=s.time-time;
      if(age>(large?1.23:.24))bursts.splice(i,1);
      else fireball(o,r,age,large);
    }
    for(const z of s.mobs)if(z.hp&&z.burns?.size){
      for(let j=0;j<6;j++){
        const a=j*2.4+z.id,t=(s.time*1.8+j/6)%1;
        smoke.puff(z.x+.28*Math.sin(a),z.height+.68+1.12*t,z.z+.28*Math.cos(a),.44,.78,t*.74,hash(j),.76*(1-t));
      }
    }
    smoke.flush();streaks.visible=streaks.count>0;streaks.instanceMatrix.needsUpdate=true;
  }
  return {update,burst,clear};
}
