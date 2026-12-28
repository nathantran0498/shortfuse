import * as T from '../../vendor/three.module.min.js';

// The live grenade clock drives both layers. No delayed callbacks can survive
// recall, a round reset, or the end of the damage window.
const noise=`
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }`;

export function grenadeField(o,ground) {
  const group=new T.Group();
  group.position.set(o.x,o.y,o.z);
  const age={value:0};
  const uniforms={age};
  const onFloor=o.y-ground(o.x,o.z)<.2;
  const surface=(x,z)=>onFloor?ground(o.x+x,o.z+z)-o.y+.045:0;

  // Sample the local floor once so the warning follows steps and ramps.
  const disk=new T.RingGeometry(0,o.radius,96,20);
  disk.rotateX(-Math.PI/2);
  const vertices=disk.attributes.position;
  for(let i=0;i<vertices.count;i++) vertices.setY(i,surface(vertices.getX(i),vertices.getZ(i)));
  const field=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=2.*uv-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float age;
      varying vec2 coord;
      ${noise}
      void main(){
        vec2 p=coord;
        float r=length(p),a=atan(p.y,p.x);
        float rim=smoothstep(.98,.991,r);
        float ticks=step(.73,fract(a*7.6394))*smoothstep(.94,.946,r);
        float t=max(age,0.);
        float n=noise(p*9.+.52*t)+.5*noise(p*21.-1.4*t);
        float wave=1.-smoothstep(.0,.083,abs(fract(2.*t)-r+.04*n));
        float heat=smoothstep(.58,1.25,n+.2*sin(21.*r-8.*t+n*3.));
        float hot=exp(-3.8*r)*(.6+.4*cos(12.566*t));
        float flash=exp(-t*8.)*(1.-smoothstep(.1,.88,r));
        vec3 color=mix(vec3(.16,.025,.34),vec3(.99,.21,.025),heat);
        color+=wave*vec3(.32,.13,.44)+hot*vec3(.8,.26,.09)+flash;
        color=mix(color,vec3(1.,.69,.16),max(rim,ticks));
        float alpha=.28+.32*heat+hot+wave*.36+flash+rim+.68*ticks;
        if(age<0.) {color=vec3(.68,.42,1.);alpha=.35*rim+.3*ticks;}
        gl_FragColor=vec4(color,clamp(alpha,0.,1.)*(1.-smoothstep(4.86,5.,t)));
        #include <colorspace_fragment>
      }`
  });
  field.forceSinglePass=true;
  group.add(new T.Mesh(disk,field));

  // One batch of camera-facing flame plumes and ballistic spark streaks.
  // Each half-second wave has a central charge and four staggered sub-bursts.
  const quad=new T.PlaneGeometry(),batch=new T.InstancedBufferGeometry();
  batch.index=quad.index;
  batch.setAttribute('position',quad.attributes.position);
  const sources=[],jets=[];
  const rand=i=>T.MathUtils.euclideanModulo(Math.sin(12.73*i+8.57)*4394.51,1);
  for(let i=0;i<50;i++) {
    const center=i%5===0;
    const angle=i*2.39996,r=center?0:o.radius*(.26+.54*rand(i));
    const x=r*Math.cos(angle),z=r*Math.sin(angle),y=surface(x,z);
    const scale=i===0?1.75:center?1.08:.68+.24*rand(i+131);
    for(let j=0;j<=14;j++) {
      sources.push(x,y+.035,z,.1*i);
      const seed=i*15+j,theta=j*2.4+i,speed=1+2.8*rand(seed);
      jets.push(Math.cos(theta)*speed,2+4*rand(seed+347),Math.sin(theta)*speed,j===0?-scale:scale);
    }
  }
  batch.setAttribute('source',new T.InstancedBufferAttribute(new Float32Array(sources),4));
  batch.setAttribute('jet',new T.InstancedBufferAttribute(new Float32Array(jets),4));
  batch.instanceCount=jets.length/4;
  const blast=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 source,jet;
      uniform float age;
      varying vec2 coord;
      varying vec3 state;
      void main(){
        float t=age-source.w;
        bool flame=jet.w<0.;
        float size=abs(jet.w);
        float life=flame?.44:jet.y/10.;
        if(t<0. || t>=life){gl_Position=vec4(2.,2.,2.,1.);return;}
        float u=t/life;
        coord=position.xy*2.;
        state=vec3(u,jet.w,source.w);
        vec3 p=source.xyz;
        vec2 spread;
        if(flame){
          p.y+=size*(.10+.58*u);
          spread=coord*vec2(1.,1.02)*size*(.36+.64*(1.-exp(-15.*u)));
        }else{
          vec3 velocity=jet.xyz;
          p+=velocity*t;
          p.y-=10.*t*t;
          velocity.y-=20.*t;
          vec2 axis=normalize((mat3(modelViewMatrix)*velocity).xy+vec2(.0001));
          spread=(axis*coord.y*(.04+.12*(1.-u))+vec2(axis.y,-axis.x)*coord.x*.021)*size;
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=spread;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float age;
      varying vec2 coord;
      varying vec3 state;
      ${noise}
      void main(){
        float u=state.x;
        float fade=1.-smoothstep(4.85,5.,age);
        float d=length(coord);
        vec3 color;
        float alpha;
        if(state.y<0.){
          vec2 q=coord*3.6+vec2(state.z*41.,-u*3.);
          float n=noise(q)+.5*noise(q*2.3);
          float heat=1.-d+.48*(n-.8)-u*.52;
          color=mix(vec3(.48,.07,1.),vec3(1.,.19,.012),smoothstep(.18,.44,heat));
          color=mix(color,vec3(1.,.9,.53),smoothstep(.5,.82,heat));
          alpha=(smoothstep(.08,.66,heat)+.23*exp(-4.*d))*(1.-u*u);
        }else{
          color=vec3(1.,.81-.59*u,.31);
          alpha=(1.-smoothstep(.15,1.,d))*(1.-u*u);
        }
        gl_FragColor=vec4(color,alpha*fade);
        #include <colorspace_fragment>
      }`
  });
  const flashes=new T.Mesh(batch,blast);
  flashes.frustumCulled=false;
  flashes.renderOrder=1;
  group.add(flashes);
  group.userData.animate=()=>{
    age.value=o.reserved?-1:o.age;
    flashes.visible=!o.reserved;
  };
  group.userData.dispose=()=>{
    disk.dispose();field.dispose();batch.dispose();blast.dispose();
  };
  return group;
}
