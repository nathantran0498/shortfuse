import * as T from '../../../vendor/three.module.min.js';
import {duration} from '../../effects/status-effects.js';

const tau=Math.PI*2,ease=T.MathUtils.smoothstep;
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
const quad=new T.PlaneGeometry(1,1),cut=new T.OctahedronGeometry(1);
const mint=new T.MeshBasicMaterial({color:0x8bffda,...additive});
const gold=new T.MeshBasicMaterial({color:0xffca69,...additive});
const white=new T.MeshBasicMaterial({color:0xfaffec,...additive});
function part(parent,geo,mat) {
  const m=new T.Mesh(geo,mat);
  parent.add(m);
  return m;
}

// Construct the diamond directly in the camera plane. The centre still uses
// the actor's world depth, so the outline cannot reveal her through a wall.
export function diamond(size,shield=false) {
  const m=new T.Mesh(quad,new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{power:{value:1},time:{value:0},width:{value:size},guard:{value:Number(shield)}},
    vertexShader:`
      varying vec2 p;
      uniform float width;
      void main(){
        p=position.xy*2.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy*vec2(.77,1.)*width;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float power,time,guard;
      void main(){
        vec2 v=abs(p);
        float d=v.x+v.y;
        float edge=abs(d-.832);
        float line=1.-smoothstep(.009,.024,edge);
        float shine=exp(-edge*21.);
        float bevel=1.-smoothstep(.008,.02,abs(d-.745));
        float flicker=.5+.5*cos(8.*p.y-5.*time);
        float facet=step(p.x,0.)*.08+step(p.y,0.)*.06;
        float plate=guard*step(d,.83)*(.09+facet+.046*flicker);
        float accent=bevel*smoothstep(.18,.53,max(v.x,v.y));
        float spark=pow(max(0.,1.-abs(v.y-.83)*6.-v.x*2.),3.);
        vec3 rgb=mix(vec3(.01,.79,.53),vec3(.73,1.,.93),line*.89+spark);
        rgb=mix(rgb,vec3(1.,.69,.23),accent);
        gl_FragColor=vec4(rgb,power*clamp(plate+line+.46*shine+.88*accent+spark,0.,1.));
        #include <colorspace_fragment>
      }`
  }));
  m.name='ReflectDiamond';
  m.frustumCulled=false;m.renderOrder=3;
  m.userData.sample=(t,opacity=1)=>{
    m.material.uniforms.time.value=t;m.material.uniforms.power.value=opacity;
  };
  m.userData.dispose=()=>m.material.dispose();
  return m;
}

export function shieldPose(m,age,left,duck=0) {
  m.visible=left>0;
  if(!m.visible) return;
  m.position.y=1.08-.33*duck;
  m.material.uniforms.width.value=(1.83-.35*duck)*(.18+.82*ease(age,.04,.21)+.045*Math.sin(4*age));
  m.userData.sample(age,ease(age,0,.09)*ease(left,0,.18));
}

const orbit=new T.TorusGeometry(1,.012,5,56);
export function chargeValue(state) {
  return T.MathUtils.clamp(state.windTime/duration.channel,0,1);
}

// Local light, counter-rotating caustics and inward-moving slivers are shared
// between the hand model and the authored character prop. Never scale a bone.
function chargeParts(gem,first) {
  const fx=new T.Group();fx.name='OpticCharge';gem.add(fx);
  const heart=part(fx,cut,white);
  const hoops=[part(fx,orbit,mint),part(fx,orbit,gold)];
  const rays=new T.InstancedMesh(cut,mint,32),dummy=new T.Object3D();
  rays.frustumCulled=false;fx.add(rays);
  // The view model is rendered separately from the arena. Give it a short
  // radial release at the gem before the world wave expands past the camera.
  const flare=new T.Mesh(quad,new T.ShaderMaterial({
    ...additive,uniforms:{intensity:{value:0},burst:{value:0},phase:{value:0}},
    vertexShader:`
      varying vec2 xy;
      uniform float burst;
      void main(){
        xy=position.xy*2.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy*(.37+burst*1.48);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 xy;
      uniform float intensity,burst,phase;
      void main(){
        float r=length(xy);
        float a=atan(xy.y,xy.x+.00001);
        float streak=pow(abs(sin(a*12.+phase)),42.);
        float halo=exp(-4.6*r);
        float spike=exp(-abs(xy.y)*75.)*exp(-abs(xy.x)*3.);
        float shock=exp(-abs(r-.73)*78.)*step(.001,burst);
        float strength=(.83*halo+.36*spike+.45*streak*halo+shock)*(1.-smoothstep(.78,1.,r));
        gl_FragColor=vec4(mix(vec3(.04,1.,.69),vec3(1.,.81,.37),streak),strength*intensity);
        #include <colorspace_fragment>
      }`
  }));
  gem.parent.add(flare);
  fx.userData.dispose=()=>{rays.dispose();flare.removeFromParent();flare.material.dispose();};
  return (age,p,after)=>{
    const burst=first?ease(after,0,.21):0;
    flare.visible=p<1 || (first && burst<1);
    flare.material.uniforms.burst.value=burst;
    flare.material.uniforms.intensity.value=(.28+1.12*p*p)*(1-burst);
    flare.material.uniforms.phase.value=age*1.83;
    if(p>=1) return;
    const strength=p*p;
    const beat=age*3.5+p*p*p*23;
    const jitter=.013*strength*(.8+.2*Math.sin(beat));
    gem.rotation.set(.1*Math.sin(beat),age*2.4+strength*14,.07*Math.cos(beat));
    gem.position.set(jitter*Math.sin(age*143),jitter*Math.cos(age*118),jitter*Math.sin(age*109));
    heart.scale.set(.055,.106,.052).multiplyScalar(.19+1.02*strength);
    hoops.forEach((h,i)=>{
      h.rotation.set(beat*(i?-.53:.48),.75+i*.77,beat*.17);
      h.scale.setScalar(.107+.016*i+.009*Math.sin(beat+i*2));
    });
    for(let i=0;i<rays.count;i++) {
      const t=(age*.67+strength*3+i*.618)%1;
      const a=i*2.4+beat*.35,r=(.067+.095*(1-t))*(1-.25*strength);
      dummy.position.set(r*Math.cos(a),r*Math.sin(a),r*.52*Math.sin(a*3+i));
      dummy.rotation.z=a-Math.PI/2;
      dummy.scale.set(.0018,.005+.019*p,.0018).multiplyScalar(Math.sin(Math.PI*t)*(.36+p));
      dummy.updateMatrix();rays.setMatrixAt(i,dummy.matrix);
    }
    rays.instanceMatrix.needsUpdate=true;
  };
}
const chargers=new WeakMap();
export function chargeGem(gem,state,first=false) {
  const t=chargeValue(state);
  gem.visible=t<1;
  if(!chargers.has(gem)) chargers.set(gem,chargeParts(gem,first));
  chargers.get(gem)(state.age,t,state.windTime-duration.channel);
}

// Floating cut crystal and a pair of broken gold settings.
const setting=new T.RingGeometry(.89,1,24,1,0,Math.PI*.39);
const glass=new T.MeshStandardMaterial({color:0x159f81,emissive:0x07452d,roughness:.19,metalness:.56,flatShading:true});
export function anchorView(o) {
  const root=new T.Group(),jewel=new T.Group(),dial=new T.Group();
  root.position.copy(o);root.add(jewel,dial);dial.rotation.x=-Math.PI/2;
  const main=part(jewel,cut,glass);main.scale.set(.132,.284,.132);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    const sliver=part(jewel,cut,i%2?gold:mint);
    sliver.position.set(.113*Math.sin(a),0,.113*Math.cos(a));sliver.scale.set(.024,.191,.024);
    const arc=part(dial,setting,i%2?gold:mint);
    arc.rotation.z=a;arc.scale.setScalar(.45);
  }
  const seal=diamond(.83);root.add(seal);
  const sparks=Array.from({length:12},(_,i)=>part(root,cut,i%3?mint:gold));
  root.userData.animate=()=>{
    const t=o.age;
    jewel.position.y=seal.position.y=.73+.072*Math.sin(3.4*t);
    jewel.rotation.y=2.12*t;
    dial.position.y=.023;dial.rotation.z=-1.1*t;
    seal.userData.sample(t,.8+.17*Math.sin(4*t));
    sparks.forEach((s,i)=>{
      const f=(t*.54+i/12)%1,a=2.4*i+t*1.66;
      const r=.37-.22*f;
      s.position.set(r*Math.cos(a),.1+f*.92,r*Math.sin(a));
      s.scale.set(.008,.036,.008).multiplyScalar(Math.sin(Math.PI*f));
    });
  };
  root.userData.dispose=seal.userData.dispose;
  root.userData.animate();return root;
}

export function refraction(o,arrive) {
  const root=new T.Group(),seal=diamond(1.98,true);
  root.position.set(o.x,o.y??((o.ground||0)+o.height),o.z);
  root.add(seal);
  const strips=Array.from({length:32},(_,i)=>part(root,cut,i%3?mint:gold));
  root.userData.duration=.44;
  root.userData.sample=age=>{
    const t=Math.min(1,age/root.userData.duration),u=arrive?1-t:t;
    seal.position.y=.93;
    seal.material.uniforms.width.value=2.08*(1-.85*u);
    seal.userData.sample(age,1-ease(t,.32,1));
    strips.forEach((s,i)=>{
      const a=i*2.4+u*2,r=(.25+i%4*.061)*(1-.94*u);
      s.position.set(r*Math.sin(a),.93+(.76-1.52*(i%11)/10)*(1-u),r*Math.cos(a));
      s.scale.set(.018,.105+.29*Math.sin(t*Math.PI),.018).multiplyScalar(1-t*t);
    });
  };
  root.userData.sample(0);root.userData.dispose=seal.userData.dispose;return root;
}

// Intersect the spherical wave with the floor and scatter two rotating
// crowns of fragments at the advancing front.
export function opticalBurst(group,o) {
  const sample=group.userData.sample,dispose=group.userData.dispose;
  const crown=new T.Group(),flash=diamond(1.8,true);
  const fragments=Array.from({length:48},(_,i)=>part(crown,cut,i%3?mint:gold));
  const ring=part(crown,orbit,mint.clone());ring.rotation.x=-Math.PI/2;
  flash.position.y=.32;
  group.add(crown,flash);
  group.userData.sample=()=>{
    sample();
    const t=Math.min(1,o.age/o.sweep),fade=1-ease(o.age,o.sweep,o.duration);
    const r=o.radius*t;
    flash.material.uniforms.width.value=.25+4.2*ease(t,0,.41);
    flash.userData.sample(o.age,1-ease(t,.04,.46));
    ring.material.opacity=fade;ring.position.y=-.91;ring.visible=r>.91;
    ring.scale.setScalar(Math.sqrt(Math.max(0,r*r-.91*.91)));
    fragments.forEach((m,i)=>{
      const a=i*tau/24+t*(i<24?.31:-.31);
      const y=i<24?.14:-.048;
      m.position.set(Math.sin(a)*r*.967,y*r,Math.cos(a)*r*.967);
      m.rotation.set(Math.PI/2,a,0,'YXZ');
      m.scale.set(.015+.07*t,.11+.55*t,.04).multiplyScalar(fade);
    });
  };
  group.userData.dispose=()=>{group.remove(crown,flash);ring.material.dispose();flash.userData.dispose();dispose();};
  group.userData.sample();
}
