import {inspectEffects,inspectMount} from './rewind-inspect.js';
import {firecrackerBand} from './firecracker-band.js';
import * as T from '../../vendor/three.module.min.js';

// Local space of acrBody. The end of the black muzzle lip is at z = -718 mm.
// One draw for the glow, the spark heads and all the tapering, curved trails.
const lifetime=.15;
const vertexShader=`
  uniform float age,spin,scale;
  attribute vec4 seed;
  attribute vec3 strip;
  varying vec2 v;
  varying vec3 tint;
  varying float fade,kind;
  vec3 trajectory(vec3 vel,float t,float drag) {
    return vel*(1.-exp(-drag*t))/drag - vec3(0.,4.9*t*t,0.);
  }
  void main() {
    kind=strip.z;
    float a=seed.x+spin, speed=seed.y, life=seed.z;
    float t=max(0.,age-.008*seed.w);
    float u=clamp(t/life,0.,1.);
    float hot=1.-smoothstep(.002,.048,age);
    float red=step(.54,seed.w);
    vec3 vel=vec3(cos(a),sin(a),-mix(.38,1.48,fract(speed*8.13)))*speed*scale;
    float drag=10.+seed.w*5.;
    fade=(1.-smoothstep(.58,1.,u))*smoothstep(0.,.004,t);
    tint=mix(vec3(1.,.64,.064),vec3(1.,.032,.012),red);
    tint.g*=1.-u*.56;
    v=strip.xy;
    vec3 p;
    if(kind<.5) {
      float tail=min(t,.013+.027*(1.-u));
      float tau=t-tail*(1.-strip.x);
      vec3 pos=trajectory(vel,tau,drag);
      p=(modelViewMatrix*vec4(pos,1.)).xyz;
      vec3 dir=mat3(modelViewMatrix)*(vel*exp(-drag*tau)-vec3(0.,9.8*tau,0.));
      vec2 tangent=dir.xy*p.z-p.xy*dir.z;
      vec2 side=normalize(vec2(-tangent.y,tangent.x)+vec2(.000001));
      p.xy+=side*strip.y*scale*(.004+.0048*seed.w)*(.16+.84*strip.x)*(1.22-.56*u);
    } else if(kind<1.5) {
      p=(modelViewMatrix*vec4(trajectory(vel,t,drag),1.)).xyz;
      p.xy+=strip.xy*scale*(.015+.017*seed.w)*(1.-.55*u);
      fade*=.79+.21*cos(116.*t+a*7.);
    } else {
      p=(modelViewMatrix*vec4(0.,0.,-.004-.021*hot,1.)).xyz;
      p.xy+=strip.xy*scale*(.104+.072*hot);
      fade=1.-smoothstep(.001,.079,age);
      tint=vec3(1.,.15,.008);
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
      if(kind<1.5) {
        float point=1.-smoothstep(.07,.18,r);
        colour+=vec3(.27,.38,.26)*point;
        alpha*=point+.72*exp(-4.3*r)+.74*crossRay;
      } else {
        float point=exp(-13.*r);
        colour+=vec3(0.,.91,.42)*(1.-smoothstep(.0,.32,r));
        alpha*=.78*pow(1.-r,3.)+point+crossRay;
      }
    }
    gl_FragColor=vec4(colour,clamp(alpha,0.,1.));
  }
`;

function sparkGeometry() {
  const geometry=new T.BufferGeometry(),corners=[],seeds=[],indices=[];
  let state=2027;
  const rand=()=>((state=state*16807%2147483647)/2147483647);
  // A ribbon is sampled at six points along its ballistic path. Screen-facing
  // tips stay round when the observer looks down the barrel.
  function ribbon(kind,seed,steps=1) {
    for(let k=0;k<=steps;k++) {
      const i=corners.length/3,x=kind?k*2-1:k/steps;
      corners.push(x,-1,kind,x,1,kind);seeds.push(...seed,...seed);
      if(k) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  ribbon(2,[0,0,1,0]);
  for(let i=0;i<46;i++) {
    const seed=[i*2.39996+rand()*.23,1.12+2.88*rand(),.093+.055*rand(),rand()];
    if(i<33) ribbon(0,seed,5);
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
  const uniforms={age:{value:0},spin:{value:0},scale:{value:1}};
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,toneMapped:false});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(sparkGeometry(),material);
  mesh.name='FirecrackerSparks';
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.position.set(0,.101,-.719);
  // The variant is removed with its finish. Never mount on the animated
  // AKFlash, which is scaled to zero for a suppressed rifle.
  const body=gun.getObjectByName('acrBody');
  body.add(mesh);
  const band=firecrackerBand(body);
  inspectEffects.set(body,t=>band.sample('Inspect',t));
  let previous=Infinity;
  return {
    sample(clip,t,serial) {
      // Hold can loop beneath Inspect. Only the render pose drives that pass.
      band.sample(clip==='Inspect'?null:clip,t);
      mesh.visible=clip==='AKFire' && t>=0 && t<lifetime;
      if(!mesh.visible){previous=Infinity;return;}
      if(serial!==undefined) uniforms.spin.value=serial*2.4;
      else if(t<previous) uniforms.spin.value=(uniforms.spin.value+2.4)%(Math.PI*2);
      previous=t;
      uniforms.age.value=t;
    },
    dispose() {
      inspectEffects.delete(body);
      band.dispose();
      mesh.removeFromParent();
      mesh.geometry.dispose();material.dispose();
    }
  };
}
