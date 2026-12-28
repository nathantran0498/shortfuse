import * as T from '../../../vendor/three.module.min.js';

const ball=new T.SphereGeometry(1,40,28);
const spark=new T.OctahedronGeometry(1);
const hoop=new T.TorusGeometry(1,.008,5,80,Math.PI*1.34);
const pearl=new T.MeshBasicMaterial({color:0xffefff});
const violet=new T.MeshBasicMaterial({color:0xbe90ff});

// Project onto the tangent plane facing the eye. This keeps the vortex
// legible from every angle, without rotating the hands or the projectile.
const plasma=new T.ShaderMaterial({
  uniforms:{phase:{value:0},pulse:{value:0},small:{value:0},flight:{value:0}},
  transparent:true,depthWrite:false,
  vertexShader:`varying vec3 N,P;
    void main(){
      N=normalMatrix*normal;
      vec4 p=modelViewMatrix*vec4(position,1.);
      P=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`varying vec3 N,P;
    uniform float phase,pulse,small,flight;
    float glow(float d, float k){return 1./(1.+d*d*k);}
    void main(){
      vec3 n=normalize(N),view=normalize(P);
      vec3 right=normalize(cross(vec3(0.,1.,0.),view));
      vec2 p=vec2(dot(n,right),dot(n,cross(view,right)));
      float t=phase, r=length(p), a=atan(p.y,p.x+.00001);
      float rim=1.-abs(dot(n,view));
      float fold=sin(4.*a+6.*r-t)*.12+sin(7.*a-9.*r+t*2.)*.06;
      float twist=3.*a+9.*r-2.2*t+fold;
      float wave=sin(twist+sin(4.*r-t))*.5+.5;
      float cloud=sin(5.*p.x+t+3.*sin(p.y*4.-t))*.5+.5;
      float filament=glow(sin(twist+.4*cloud),145.+120.*r);
      float arc=glow(r-.64-.18*sin(2.*a+t)-.04*fold,850.);
      float edge=glow(r-.976,4900.);
      float core=glow(r,22.-11.*small-6.*pulse);
      float ring=glow(r-.22-.027*sin(3.*t+fold*6.),2400.);
      vec3 col=mix(vec3(.065,.015,.24),vec3(.43,.12,.92),.7*wave+.3*cloud);
      col+=vec3(.55,.18,.69)*(filament*(.28+.72*cloud)+arc*.58);
      col+=vec3(.26,.59,.86)*(edge+.52*rim*rim+ring*.87);
      col+=vec3(.75,.45,.96)*core+vec3(1.,.96,1.)*core*core;
      col+=vec3(.74,.68,1.)*glow(p.y,6500.)*glow(p.x,5.)*(.6+.6*pulse);
      float alpha=mix(.76+.23*core,.16+.56*core+.3*filament+.21*arc,flight);
      gl_FragColor=vec4(col,clamp(alpha+.33*rim+.3*edge,0.,1.));
    }`
});

// The shader is shared by every cast. Set its clock per mesh, including
// when both teams cast on the same frame.
function vortex(root,small,flight) {
  const m=child(root,new T.Mesh(ball,plasma),1);
  const clock=m.userData;
  m.onBeforeRender=()=>{
    const u=plasma.uniforms;
    u.phase.value=clock.time||0;u.pulse.value=clock.pulse||0;
    u.small.value=Number(small);u.flight.value=Number(flight);
    plasma.uniformsNeedUpdate=true;
  };
  return clock;
}
const spriteMap=(()=>{
  const a=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const d=Math.hypot(i%64-31.5,(i>>6)-31.5)/32;
    a.set([255,255,255,255*Math.max(0,1-d)**2],4*i);
  }
  const tex=new T.DataTexture(a,64,64);
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
})();
const aura=new T.SpriteMaterial({color:0xad68ff,map:spriteMap,blending:T.AdditiveBlending,depthWrite:false});
function child(root,m,size) {
  root.add(m);m.scale.setScalar(size);return m;
}

// All radii are relative to the same sphere, in the hand and in flight.
export function warpOrb(flying=false) {
  const g=new T.Group();
  const clock=vortex(g,false,flying);
  const glow=child(g,new T.Sprite(aura),3.8);
  glow.visible=!flying;
  const rings=[violet,pearl].map(m=>child(g,new T.Mesh(hoop,m),1));
  const motes=Array.from({length:16},(_,i)=>child(g,new T.Mesh(spark,i%2?violet:pearl),.025));
  g.userData.sample=(t,charge=0)=>{
    clock.time=t*1.6+charge*.45;
    clock.pulse=charge;
    glow.scale.setScalar(3.8+.16*Math.sin(t*6)+charge*.5);
    rings.forEach((m,i)=>{
      m.rotation.set(.84+i*.9,t*(1+i*.46),i+t*.57);
      m.scale.setScalar(flying?.99:1.09+.047*i-.085*charge);
    });
    motes.forEach((m,i)=>{
      const u=(i/16+t*.66)%1,a=2.4*i+t*2+u*1.6;
      const r=flying?.95:1+.45*(1-u)*(1-charge);
      m.position.set(Math.cos(a)*r,Math.sin(a)*r,.25*Math.sin(i+t));
      m.rotation.z=a;
      m.scale.set(.014,.047,.015).multiplyScalar(Math.sin(Math.PI*u));
    });
  };
  return g;
}

export function riftLights() {
  const g=new T.Group();
  for(const name of ['IndexLight','MiddleLight']){
    const tip=new T.Group();g.add(tip);tip.name=name;
    const clock=vortex(tip,true,false);
    child(tip,new T.Sprite(aura),5.8);
    const ring=child(tip,new T.Mesh(hoop,pearl),1.12);
    const trail=Array.from({length:6},()=>child(tip,new T.Sprite(aura),1));
    tip.userData.sample=(t,cut)=>{
      clock.time=t*3;clock.pulse=Math.sin(cut*Math.PI);
      ring.rotation.set(t*2,t*4,t);
      for(const [i,light] of trail.entries()) {
        const f=(i+1)/trail.length;
        light.visible=cut>0 && cut<1;
        light.position.set(0,f*8*clock.pulse,0);
        light.scale.setScalar(3.4-2.8*f);
      }
    };
  }
  return g;
}

export function lightTips(group,index,middle,length,age,strength,cut) {
  for(const [i,bone] of [index,middle].entries()){
    const tip=group.children[i];
    tip.position.copy(group.worldToLocal(bone.localToWorld(new T.Vector3(0,length[i],0))));
    tip.quaternion.copy(group.getWorldQuaternion(new T.Quaternion())).invert();
    tip.visible=strength>.001;
    tip.scale.setScalar(.009*strength*(1+.07*Math.sin(age*9+i)));
    tip.userData.sample(age+.5*i,cut);
  }
}

export function cordTo(thread,point) {
  const end=thread.parent.worldToLocal(point);
  thread.position.copy(end).multiplyScalar(.5);
  thread.scale.y=end.length();
  thread.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.normalize());
}
