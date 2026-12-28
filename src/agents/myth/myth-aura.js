import {InstancedBufferGeometry,InstancedBufferAttribute,PlaneGeometry,ShaderMaterial,Mesh,MathUtils} from '../../../vendor/three.module.min.js';

// Each set of wisps is a single draw. Seed, lifetime, orbit and lift are
// evaluated on the GPU so casting and switching views never spawn particles.
function cloud(count){
  const plane=new PlaneGeometry(1,1);
  const geometry=new InstancedBufferGeometry();
  geometry.index=plane.index;
  geometry.setAttribute('position',plane.attributes.position);
  geometry.setAttribute('uv',plane.attributes.uv);
  geometry.setAttribute('phase',new InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i/count),1));
  geometry.instanceCount=count;
  return geometry;
}
const body=cloud(34),wrist=cloud(14);
const cache=new WeakMap();
const vertexShader=`
  attribute float phase;
  uniform float time, strength;
  varying vec2 coord;
  varying float alpha,seed;
  void main(){
    seed=fract(phase*87.31);
    float t=fract(time*(.61+.32*seed)+phase);
    float a=phase*85.53+time*.64+1.8*t;
    vec3 p;
    #ifdef WRIST
      float r=.042+.019*t;
      p=vec3(cos(a)*r,-.135+.105*seed,sin(a)*r);
      vec2 size=vec2(.088,.135)*(.69+.47*seed);
    #else
      float r=.235+.092*sin(3.14*t)+.046*seed;
      p=vec3(cos(a)*r,.025+1.22*seed,sin(a)*r*.72);
      vec2 size=vec2(.43,.76)*(.7+.54*seed);
    #endif
    vec4 center=modelViewMatrix*vec4(p,1.);
    float scale=length(modelMatrix[0].xyz);
    center.xy+=scale*(size*position.xy+vec2(.13*sin(a+4.*t)*size.x,size.y*.76*t));
    gl_Position=projectionMatrix*center;
    coord=uv;
    alpha=strength*sin(3.14159*t);
    #ifdef WRIST
      alpha*=.75*smoothstep(.135,.42,length(gl_Position.xy/max(.001,gl_Position.w)));
    #endif
  }
`;
const fragmentShader=`
  uniform float time;
  varying vec2 coord;
  varying float alpha,seed;
  float hash(vec2 p){
    vec3 x=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    x+=dot(x,x.yzx+33.33);
    return fract((x.x+x.y)*x.z);
  }
  float noise(vec2 p){
    vec2 a=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),
      mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
  }
  void main(){
    vec2 p=coord*2.-1.;
    vec2 st=p*vec2(2.4,1.65)+vec2(37.*seed,seed*13.-time*.94);
    float curl=noise(st*.82+time*.2);
    st.x+=1.26*curl;
    float density=.56*noise(st)+.31*noise(st*2.4-time*.18)+.13*noise(st*5.2);
    p.x+=.43*(curl-.5)*(1.-p.x*p.x);
    float edge=1.-smoothstep(.06,1.,dot(p,p));
    float opacity=edge*alpha*smoothstep(.24,.78,density);
    vec3 color=mix(vec3(1.,.40,.034),vec3(1.,.87,.23),density);
    gl_FragColor=vec4(color,.195*opacity);
    #include <colorspace_fragment>
  }
`;
export function attachMythAura(parent,first,key=parent){
  let fog=cache.get(key);
  if(!fog){
    const uniforms={time:{value:0},strength:{value:0}};
    const material=new ShaderMaterial({vertexShader,fragmentShader,defines:first?{WRIST:1}:{},
      uniforms,transparent:true,depthWrite:false,toneMapped:false});
    fog=new Mesh(first?wrist:body,material);
    fog.name=first?'OverdriveMist':'OverdriveAura';
    fog.frustumCulled=false;
    fog.raycast=()=>{};
    cache.set(key,fog);
  }
  fog.visible=false;
  parent.add(fog);
  return fog;
}
export function updateMythAura(fog,active,age,dt){
  const u=fog.material.uniforms;
  fog.visible=active && age>.11;
  if(!fog.visible){u.time.value=0;return;}
  u.time.value+=dt;
  u.strength.value=MathUtils.smoothstep(age,.11,.56);
}
