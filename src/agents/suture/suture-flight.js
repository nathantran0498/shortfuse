import * as T from '../../../vendor/three.module.min.js';
import {warpOrb} from './suture-light.js';

// Six tapered ribbons share one mesh. Each point along the helix is keyed
// to distance down the original aim ray, so a turn cannot drag the tail.
const strands=6,steps=44;
const ribbon=new T.BufferGeometry(),params=[],indices=[];
for(let i=0;i<strands;i++) for(let n=0;n<=steps;n++) {
  const k=params.length/3,t=n/steps;
  params.push(t,-1,i,t,1,i);
  if(n) indices.push(k-2,k-1,k,k-1,k+1,k);
}
ribbon.setAttribute('position',new T.Float32BufferAttribute(params,3));
ribbon.setIndex(indices);

function trailMaterial(){
  return new T.ShaderMaterial({
    uniforms:{head:{value:0},span:{value:0},fade:{value:1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float head,span;
      varying vec3 strand;
      void main(){
        float u=position.x,i=position.z;
        float d=head-u*span;
        float angle=i*1.0472+d*1.85+sin(i*3.+d)*.28;
        float width=(.045+.035*sin(u*3.14))*(1.-.68*u);
        float radius=.075+.37*sin(u*2.35)+.055*sin(i+d*3.);
        vec2 dir=vec2(cos(angle),sin(angle));
        vec3 p=vec3(dir*radius,-d);
        vec3 tangent=vec3(vec2(-dir.y,dir.x)*radius*1.85,-1.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        vec3 side=cross(mat3(modelViewMatrix)*tangent,-view.xyz);
        view.xyz+=side/max(length(side),.0001)*width*position.y;
        strand=vec3(position.y,u,i);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform float head,fade;
      varying vec3 strand;
      void main(){
        float x=abs(strand.x),u=strand.y,i=strand.z;
        float filament=exp(-x*x*58.);
        float glow=pow(max(0.,1.-x),2.);
        float spark=pow(max(0.,cos(32.*u+head*2.+i*5.)),20.);
        vec3 hue=mix(vec3(.44,.08,1.),vec3(.29,.63,1.),mod(i,2.)*.74);
        vec3 col=mix(hue,vec3(.99,.85,1.),filament*.72);
        float opacity=(.68*filament+.58*glow+spark*glow)*(1.-smoothstep(.14,1.,u));
        gl_FragColor=vec4(col,opacity*fade);
      }`
  });
}

const arc=new T.TorusGeometry(1,.009,5,40,1.94);
const edge=new T.MeshBasicMaterial({color:0xac83ff,transparent:true,opacity:.53,depthWrite:false});
const tick=new T.BoxGeometry(.15,.009,.009);
const streak=new T.OctahedronGeometry(1);
const star=new T.MeshBasicMaterial({color:0xe1cfff,transparent:true,depthWrite:false,blending:T.AdditiveBlending});

// Local -Z is fixed at release. Only the rim expands to the hit width.
// The small luminous core keeps moving away even as the rim opens.
export function warpFlight(o) {
  const g=new T.Group(),shell=new T.Group(),core=warpOrb(true);
  g.name='WarpFlight';shell.name='WarpRim';core.name='WarpCore';
  g.position.copy(o.start);g.rotation.set(o.pitch,o.yaw,0,'YXZ');
  const tail=new T.Mesh(ribbon,trailMaterial());
  tail.name='WarpTrail';tail.frustumCulled=false;
  const front=new T.Group();
  g.add(shell,core,tail);
  for(const x of [-1,1]) for(const y of [-1,1]){
    const h=new T.Mesh(tick,edge),v=new T.Mesh(tick,edge);
    h.position.set(.925*x,y,0);v.position.set(x,.925*y,0);
    v.rotation.z=Math.PI/2;front.add(h,v);
  }
  for(let i=0;i<3;i++){
    const rim=new T.Mesh(arc,edge);
    rim.position.z=-1;rim.rotation.z=i*2*Math.PI/3;
    shell.add(rim);
  }
  const sparks=new T.InstancedMesh(streak,star,26),dot=new T.Object3D();
  sparks.frustumCulled=false;g.add(sparks,front);
  const u=tail.material.uniforms;
  const r=o.radius;
  function sample(elapsed=0){
    const fade=1-T.MathUtils.smoothstep(elapsed,0,.18);
    const d=o.traveled,t=d/o.length;
    const width=r*T.MathUtils.smoothstep(d,0,2.8*r);
    const head=d+.67*Math.exp(-d*1.25)*(1-t);
    core.visible=elapsed===0;
    const launch=1-T.MathUtils.smoothstep(d,.28,2.05);
    core.position.set(.166*launch,-.195*launch,-head);
    core.scale.setScalar(.061+.17*t);
    core.userData.sample(o.age*3);
    shell.position.z=-d+width;
    shell.scale.setScalar(width);shell.rotation.z=d*1.25;
    shell.visible=d>1.45 && !elapsed;
    front.position.z=-d;front.scale.setScalar(r);
    front.visible=d>1.45 && !elapsed;
    const span=Math.min(4.6,Math.max(0,head-1.05))*fade;
    tail.visible=sparks.visible=span>.01;
    u.head.value=head;u.span.value=span;
    u.fade.value=fade*T.MathUtils.smoothstep(d,1.1,2.7);
    for(let i=0;i<sparks.count;i++){
      const w=(i*.618+d*.093)%1,a=2.4*i+w*.83;
      const radius=(.12+w*.79)*Math.min(1,span);
      dot.position.set(Math.cos(a)*radius,Math.sin(a)*radius,-head+span*w);
      dot.scale.set(.016,.016,.085+.09*(i%3)).multiplyScalar(Math.sin(w*Math.PI)*u.fade.value);
      dot.rotation.set(.13*Math.cos(a),.15*Math.sin(a),a);
      dot.updateMatrix();sparks.setMatrixAt(i,dot.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
  }
  g.userData.animate=()=>sample();
  g.userData.sample=sample;
  g.userData.duration=.18;
  g.userData.dispose=()=>{tail.material.dispose();sparks.dispose();};
  sample();
  return g;
}
