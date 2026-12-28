import {seamPoint} from '../maps/mount-surface.js';
import * as T from '../../vendor/three.module.min.js';
import {sensor} from '../agents/coda/coda-motion.js';

const colors={optic:0x66ffbe,satchel:0x7acfff,shockorb:0xffac38,interrupter:0x39ffe2};
const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};

// The simulation owns both the wavefront and the fade clock, including sub-frame fuses.
export function sphericalBlast(o) {
  const group=new T.Group(),color=colors[o.kind];
  group.position.set(o.x,o.y,o.z);
  const shell=new T.Mesh(new T.SphereGeometry(1,56,36),new T.ShaderMaterial({
    ...glow,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{tint:{value:new T.Color(color)},alpha:{value:1},phase:{value:0}},
    vertexShader:`
      varying vec3 axis, eye, n;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        axis=position; n=normalMatrix*normal; eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 axis, eye, n;
      uniform vec3 tint;
      uniform float phase,alpha;
      void main(){
        float rim=pow(1.-min(1.,abs(dot(normalize(n),normalize(eye)))),2.8);
        vec3 p=normalize(axis);
        float a=dot(p,vec3(.38,.91,.17));
        float line=abs(fract(4.*a-.55*phase)-.5);
        float band=1.-smoothstep(.0,.055+fwidth(line),line);
        float glint=pow(max(0.,sin(12.*a+7.*p.x-4.*phase)),5.);
        gl_FragColor=vec4(mix(tint,vec3(1.),.47*rim+.24*glint),
          alpha*(.041+.62*rim+.26*band+.08*glint));
        #include <colorspace_fragment>
      }`
  }));
  const points=[];
  for(let i=0;i<100;i++) {
    const y=(i+.5)/50-1,a=i*2.39996,r=Math.sqrt(1-y*y);
    const d=new T.Vector3(r*Math.sin(a),y,r*Math.cos(a));
    const length=.62+.38*((i*37)%100)/99;
    points.push(d.clone().multiplyScalar(length-.12),d.multiplyScalar(length));
  }
  const streaks=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({...glow,color}));
  const core=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshBasicMaterial({...glow,color:0xfff9ed}));
  core.visible=o.kind!=='optic';
  group.add(shell,streaks,core);
  group.userData.duration=o.duration;
  group.userData.sample=()=>{
    const phase=T.MathUtils.clamp(o.age/o.sweep,0,1);
    const fade=1-T.MathUtils.smoothstep(o.age,o.sweep,o.duration);
    const radius=Math.max(.001,phase*o.radius);
    shell.scale.setScalar(radius);
    shell.material.uniforms.alpha.value=fade;
    shell.material.uniforms.phase.value=phase;
    streaks.scale.setScalar(radius);
    streaks.material.opacity=fade*(1-.45*phase);
    core.scale.setScalar(.13+.37*phase);
    core.material.opacity=Math.max(0,1-phase*2);
  };
  group.userData.dispose=()=>{for(const m of group.children) {m.geometry.dispose();m.material.dispose();}};
  group.userData.sample();
  return group;
}

// A broken amber circuit during the outage, then a mint ring filling as the device arms.
export function circuitIndicator(g,o) {
  if(!g.userData.circuit) {
    if(!o.disabled) return;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
    const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
    sprite.scale.setScalar(.62);
    sprite.position.y=o.kind==='sensor'?.32:o.kind==='trap'?.26:.41;
    if(o.kind==='rift') {
      seamPoint(o,sprite.position).sub(g.position);
    }
    const dispose=g.userData.dispose;
    g.userData.dispose=()=>{g.remove(sprite);sprite.material.dispose();map.dispose();dispose?.();};
    g.add(sprite);
    g.userData.circuit={sprite,ctx:canvas.getContext('2d')};
  }
  const circuit=g.userData.circuit,{sprite,ctx}=circuit;
  const arm=o.kind==='sensor'?o.state.arm:o.kind==='camera'?1:o.age/(o.kind==='atomizer'?1:1.25);
  sprite.visible=!!o.disabled || arm<1;
  sprite.material.depthTest=!o.disabled;
  sprite.renderOrder=o.disabled?10:0;
  if(!sprite.visible) return;
  const frame=o.disabled===Infinity?-Math.floor(performance.now()*.024):
    o.disabled?-Math.ceil(o.disabled*24):Math.floor(arm*24);
  if(frame===circuit.frame) return;
  circuit.frame=frame;
  ctx.clearRect(0,0,128,128);
  ctx.lineCap='round';ctx.lineWidth=6;
  ctx.fillStyle='#07101ee6';ctx.strokeStyle='#597387';
  ctx.beginPath();ctx.arc(64,64,37,0,2*Math.PI);ctx.fill();ctx.stroke();
  ctx.strokeStyle=ctx.shadowColor=o.disabled?'#ff873f':'#50ffe3';ctx.shadowBlur=8;
  ctx.beginPath();ctx.arc(64,64,37,-Math.PI/2,Math.PI*((o.disabled?1:arm)*2-.5));ctx.stroke();
  if(o.disabled) {
    for(const s of [-1,1]) {
      const d=s*(48+5*Math.sin(frame*1.3));
      ctx.beginPath();ctx.moveTo(64+d,42);ctx.lineTo(64+d-6*s,60);
      ctx.lineTo(64+d+7*s,64);ctx.lineTo(64+d,84);ctx.stroke();
    }
  }
  ctx.strokeStyle='#fff';
  ctx.beginPath();ctx.moveTo(71,43);ctx.lineTo(53,66);ctx.lineTo(74,62);ctx.lineTo(57,85);ctx.stroke();
  sprite.material.map.needsUpdate=true;
}
