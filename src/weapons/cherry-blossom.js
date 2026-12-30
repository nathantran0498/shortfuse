import * as T from '../../vendor/three.module.min.js';
import {inspectEffects,inspectMount} from './rewind-inspect.js';

// Clip seconds. Start as the pistol rises or the old magazine clears.
// End before the draw settles / the chamber unlocks.
const draw=[.395,.76],reload=[.35,1.77];
// The player turns the pistol at 1.55 s. Let one gust finish at the
// suppressor, then catch the light on the opposite face on the return.
const showLeft=[.31,1.91],showRight=[1.98,3.56];
const vertexShader=`
  uniform float age,side;
  attribute vec4 seed;
  attribute vec3 patchCoord;
  varying vec2 uvPetal;
  varying float kind,fade,light;
  mat2 rotate2(float a){
    float c=cos(a), s=sin(a);
    return mat2(c,s,-s,c);
  }
  // The origin is the bore at the nose of the suppressor. Both streams
  // travel from the rear sight towards it, in the weapon's own frame.
  vec3 breeze(float t,float phase,float radius){
    float a=phase+.46*sin(5.2*t+phase*.36)+.32*t;
    float r=radius+.006*sin(8.*t+phase);
    return vec3(side*r*cos(a),r*sin(a),.38*(1.-t));
  }
  void main(){
    kind=patchCoord.z;
    uvPetal=patchCoord.xy;
    vec3 p;
    light=seed.x;
    if(kind<.5) {
      // A pair of tapered, translucent air streams. The narrow highlight
      // glides along the curved leading edge, leaving the sightline clear.
      float head=1.86*age+seed.w;
      float t=mix(clamp(head-.86,0.,1.),clamp(head,0.,1.),patchCoord.x);
      vec3 pos=breeze(t,seed.x,seed.y);
      p=(modelViewMatrix*vec4(pos,1.)).xyz;
      vec3 delta=mat3(modelViewMatrix)*(breeze(t+.002,seed.x,seed.y)-pos);
      vec2 tangent=delta.xy*p.z-p.xy*delta.z;
      float tips=sin(patchCoord.x*3.141593);
      p.xy+=normalize(vec2(-tangent.y,tangent.x)+vec2(.0000001))*patchCoord.y*seed.z*tips;
      fade=smoothstep(.01,.21,age)*(1.-smoothstep(.70,.97,age))*tips;
    } else {
      float t=clamp((age-seed.y)/.54,0.,1.);
      float a=seed.x;
      vec3 pos=breeze(t,a,seed.w);
      p=(modelViewMatrix*vec4(pos,1.)).xyz;
      fade=smoothstep(.0,.13,t)*(1.-smoothstep(.70,1.,t));
      if(kind<1.5) {
        // Cupped lamina, split apex and a twisting midrib. Roll is
        // independent of the camera's position on either side of the gun.
        float u=patchCoord.x, v=patchCoord.y;
        float h=.70*pow(max(.0,sin(3.141593*pow(v,1.36))),.55);
        vec3 petal=vec3(u*h,1.54*(v-.5)-.20*exp(-abs(u)*5.)*pow(v,5.),.34*u*u*h+.19*v*v);
        petal.yz=rotate2(.79*sin(a+t*6.)+u*.2)*petal.yz;
        petal.xz=rotate2(1.22*cos(a*.7+t*5.))*petal.xz;
        petal.xy=rotate2(a+t*(2.3+2.*sin(a)))*petal.xy;
        p+=petal*seed.z*1.15*(.78+.22*fade);
        light=.5+.5*cos(a*.9+t*7.);
      } else {
        p.xy+=patchCoord.xy*seed.z;
        fade*=.68+.32*sin(a+t*19.);
      }
    }
    gl_Position=projectionMatrix*vec4(p,1.);
  }
`;
const fragmentShader=`
  varying vec2 uvPetal;
  varying float kind,fade,light;
  void main(){
    vec2 uv=uvPetal;
    vec3 colour;
    float alpha=fade;
    if(kind<.5) {
      float d=abs(uv.y),k=exp(-d*d*14.);
      float rim=exp(-abs(uv.y-.32)*14.);
      colour=mix(vec3(1.,.59,.69),vec3(1.,.89,.61),rim);
      alpha*=.34*k+.88*rim+.112*(1.-smoothstep(.0,1.,d));
    } else if(kind<1.5) {
      float u=abs(uv.x),v=uv.y;
      float sheen=clamp(.91*v+.21*u+.21*light,0.,1.);
      colour=mix(vec3(.98,.16,.36),vec3(1.,.65,.76),smoothstep(.07,.71,sheen));
      colour=mix(colour,vec3(1.,.96,.88),smoothstep(.65,1.,sheen));
      colour.g-=.145*exp(-abs(u-.4*v)*31.)*(1.-smoothstep(.24,.7,v));
      colour=mix(colour,vec3(1.,.85,.51),.6*smoothstep(.87,1.,u));
      alpha*=.96;
    } else {
      float r=length(uv);
      if(r>1.) discard;
      float star=pow(max(0.,1.-min(abs(uv.x),abs(uv.y))*8.-r),2.);
      colour=vec3(1.,.85,.49);
      alpha*=star+exp(-r*r*25.)+.25*(1.-r);
    }
    gl_FragColor=vec4(colour,clamp(alpha,0.,1.));
  }
`;

function geometry() {
  const coords=[],seeds=[],indices=[];
  function patch(kind,cols,rows,seed) {
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const n=coords.length/3,x=i/cols,y=j/rows;
      coords.push(kind?x*2-1:x,kind===1?y:y*2-1,kind);
      seeds.push(...seed);
      if(i && j) indices.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
    }
  }
  patch(0,48,1,[2.6,.048,.014,.03]);
  patch(0,48,1,[.47,.049,.011,-.018]);
  patch(0,48,1,[2.55,.055,.003,-.008]);
  for(let i=0;i<19;i++) {
    patch(2,1,1,[i*2.4,(i*7%19)*.025,i%5?.003:.007,.046+Math.cos(i*2.13)*.009]);
  }
  for(const seed of [
    [2.8,0,.017,.053],[.45,.065,.015,.046],[1.68,.15,.018,.059],
    [3.41,.215,.015,.052],[5.95,.28,.014,.055],[2.23,.37,.018,.046],[.87,.46,.016,.053]
  ]) patch(1,10,12,seed);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(coords.length),3));
  g.setAttribute('patchCoord',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
  g.setIndex(indices);
  return g;
}

export function blossomEffects(rig) {
  if(!inspectMount(rig)) return null;
  const body=rig.getObjectByName('USP').getObjectByName('uspBody');
  const age={value:0},side={value:1};
  const material=new T.ShaderMaterial({uniforms:{age,side},vertexShader,fragmentShader,
    transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  material.forceSinglePass=true;
  const drift=new T.Mesh(geometry(),material);
  drift.name='BlossomDrift';
  drift.visible=false;
  drift.frustumCulled=false;
  // The artist's 6° yaw is baked into the USP vertices. Follow the fixed
  // frame, not the reciprocating slide or the camera.
  drift.rotation.y=Math.PI/30;
  drift.position.set(.18,-.078,-.825).applyQuaternion(drift.quaternion);
  body.add(drift);
  function sweep(span,t) {
    drift.visible=!!span && t>span[0] && t<span[1];
    if(!drift.visible) return;
    age.value=(t-span[0])/(span[1]-span[0]);
    side.value=span===showRight?-1:1;
  }
  inspectEffects.set(body,t=>sweep(t<showRight[0]?showLeft:showRight,t));
  return {
    sample(clip,t) {
      sweep(clip==='Draw'?draw:clip==='Reload'?reload:null,t);
    },
    dispose() {
      inspectEffects.delete(body);
      drift.removeFromParent();
      drift.geometry.dispose();
      material.dispose();
    }
  };
}
