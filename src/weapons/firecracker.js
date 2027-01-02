import {inspectEffects,inspectMount} from './rewind-inspect.js';
import {firecrackerBand} from './firecracker-band.js';
import * as T from '../../vendor/three.module.min.js';

// Follow the fuse, magazine and stock as each rotates into view. Only one
// small burst is active at a time. Positions are local to acrBody.
const bursts=[
  {at:1.15,z:-.266,y:.15},
  {at:1.54,z:-.147,y:.16},
  {at:2.97,z:.135,y:.123}
];
const lifetime=.26;
const vertexShader=`
  uniform float age,spin;
  attribute vec4 seed;
  attribute vec3 strip;
  varying vec2 v;
  varying vec3 tint;
  varying float fade,kind;
  vec3 trajectory(vec3 vel,float t,float drag) {
    return vel*(1.-exp(-drag*t))/drag - vec3(0.,1.25*t*t,0.);
  }
  void main() {
    kind=strip.z;
    float a=seed.x+spin, speed=seed.y, life=seed.z;
    float t=max(0.,age-.008*seed.w);
    float u=clamp(t/life,0.,1.);
    float red=step(.54,seed.w);
    // Fan out above the visible side of the rifle.
    vec3 vel=vec3(-.18-.14*seed.w,.48+sin(a),cos(a))*speed;
    float drag=6.+seed.w*3.;
    fade=(1.-smoothstep(.58,1.,u))*smoothstep(0.,.004,t);
    tint=mix(vec3(1.,.64,.064),vec3(1.,.032,.012),red);
    tint.g*=1.-u*.56;
    v=strip.xy;
    vec3 p;
    if(kind<.5) {
      float tail=min(t,.028+.044*(1.-u));
      float tau=t-tail*(1.-strip.x);
      vec3 pos=trajectory(vel,tau,drag);
      p=(modelViewMatrix*vec4(pos,1.)).xyz;
      vec3 dir=mat3(modelViewMatrix)*(vel*exp(-drag*tau)-vec3(0.,2.5*tau,0.));
      vec2 tangent=dir.xy*p.z-p.xy*dir.z;
      vec2 side=normalize(vec2(-tangent.y,tangent.x)+vec2(.000001));
      p.xy+=side*strip.y*(.0012+.0008*seed.w)*(.16+.84*strip.x)*(1.22-.56*u);
    } else {
      p=(modelViewMatrix*vec4(trajectory(vel,t,drag),1.)).xyz;
      p.xy+=strip.xy*(.005+.003*seed.w)*(1.-.55*u);
      fade*=.79+.21*cos(116.*t+a*7.);
    }
    gl_Position=projectionMatrix*vec4(p,1.);
  }
`;
const fragmentShader=`
  varying vec2 v;
  varying vec3 tint;
  varying float fade,kind;
  void main() {
    vec3 colour=tint;
    float alpha=fade;
    if(kind<.5) {
      float core=1.-smoothstep(.18,.77,abs(v.y));
      colour+=vec3(.25,.36,.17)*core*v.x*step(.14,tint.g);
      alpha*=mix(.14,1.,core)*smoothstep(.0,.55,v.x);
    } else {
      float r=length(v);
      if(r>1.)discard;
      vec2 q=abs(v);
      float crossRay=pow(max(0.,1.-min(q.x,q.y)*18.-max(q.x,q.y)),3.);
      float point=1.-smoothstep(.07,.18,r);
      colour+=vec3(.27,.38,.26)*point;
      alpha*=point+.72*exp(-4.3*r)+.74*crossRay;
    }
    gl_FragColor=vec4(colour,clamp(alpha,0.,1.));
  }
`;

function sparkGeometry() {
  const geometry=new T.BufferGeometry(),corners=[],seeds=[],indices=[];
  let state=2027;
  const rand=()=>((state=state*16807%2147483647)/2147483647);
  // Tapered trails and screen-facing tips share one draw.
  function ribbon(kind,seed,steps=1) {
    for(let k=0;k<=steps;k++) {
      const i=corners.length/3,x=kind?k*2-1:k/steps;
      corners.push(x,-1,kind,x,1,kind);seeds.push(...seed,...seed);
      if(k) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  for(let i=0;i<8;i++) {
    const seed=[i*Math.PI/4+rand()*.23,.32+.24*rand(),.19+.06*rand(),rand()];
    ribbon(0,seed,4);
    ribbon(1,seed);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(corners.length),3));
  geometry.setAttribute('strip',new T.Float32BufferAttribute(corners,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
  geometry.setIndex(indices);
  return geometry;
}

export function firecrackerEffects(rig) {
  if(!inspectMount(rig)) return null;
  const gun=rig.getObjectByName('AK47');
  const uniforms={age:{value:0},spin:{value:0}};
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,toneMapped:false});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(sparkGeometry(),material);
  mesh.name='FirecrackerSparks';
  mesh.frustumCulled=false;
  mesh.visible=false;
  const body=gun.getObjectByName('acrBody');
  body.add(mesh);
  const band=firecrackerBand(body);
  inspectEffects.set(body,t=>{
    band.sample('Inspect',t);
    mesh.visible=false;
    for(const burst of bursts) {
      const age=t-burst.at;
      if(age<0 || age>=lifetime)continue;
      mesh.position.set(-.045,burst.y,burst.z);
      uniforms.spin.value=burst.at*2.4;
      uniforms.age.value=age;
      mesh.visible=true;
      break;
    }
  });
  return {
    sample(clip,t) {
      // Inspect is a temporary render pose over Hold. All clips, including
      // automatic fire, use the normal suppressed ACR muzzle.
      mesh.visible=false;
      band.sample(clip==='Inspect'?null:clip,t);
    },
    dispose() {
      inspectEffects.delete(body);
      band.dispose();
      mesh.removeFromParent();
      mesh.geometry.dispose();material.dispose();
    }
  };
}
