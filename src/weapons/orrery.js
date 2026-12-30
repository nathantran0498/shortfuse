import {MathUtils,Vector4,Points,BufferGeometry,Float32BufferAttribute,Mesh,PlaneGeometry,ShaderMaterial,DoubleSide,CustomBlending,SrcAlphaFactor,OneFactor,ZeroFactor} from '../../vendor/three.module.min.js';

import {guns} from './loadout.js';

const tau=Math.PI*2,ease=MathUtils.smoothstep;
// Add light without writing an opaque disk into transparent preview canvases.
const luminous={
  transparent:true,depthWrite:false,blending:CustomBlending,
  blendSrc:SrcAlphaFactor,blendDst:OneFactor,blendSrcAlpha:ZeroFactor,blendDstAlpha:OneFactor
};

// Both views share the inventory. Sol extinguishes a ray on the shot.
// A bolt-action Luna keeps its last star until the spent case ejects.
export function orreryDial(id,inventory) {
  const solar=id==='m1a',capacity=guns[id].capacity;
  const preview={ammo:capacity},restFrame={},inspectFrame={};
  let steps=0,tick=-Infinity,flash=-Infinity,wind=-Infinity;
  return {
    solar,
    pulse(cue,clip) {
      const now=performance.now()/1000;
      if(cue==='rifle') flash=now;
      if(cue===(solar?'rifle':'rack')) {tick=now;steps=(steps+1)%(2*capacity);}
      if(cue==='seat') wind=now;
      if(!inventory && cue===(solar?'rifle':'return') && clip==='AKFire')
        preview.ammo=Math.max(0,preview.ammo-1);
      if(!inventory && cue==='lock' && clip==='AKReload') preview.ammo=capacity;
    },
    read(t=0) {
      if(this.follow) return this.follow.read();
      const gun=inventory?.()??preview;
      // The view can present the watch while another camera samples this
      // same gun. Ammo and shot cues are shared, the inspection clock is not.
      const time=performance.now()/1000,frame=t?inspectFrame:restFrame;
      frame.ammo=Math.min(capacity,(gun?.ammo??capacity)+Number(!solar && !!gun?.spentCase));
      frame.turn=tau*(ease(t,.32,3.53)+(steps+ease(time-tick,0,solar?.14:.27)-1)/capacity+ease(time-wind,0,.65)-1);
      frame.glint=Math.max(1-ease(time-flash,0,.36),1-ease(time-tick,0,.52),1-ease(time-wind,0,.8));
      frame.open=ease(t,.3,1)-ease(t,2.84,3.66);
      frame.phase=t?2*t:time%100;
      return frame;
    }
  };
}

// One shared draw for each set of lights on the stock and rear sight.
// Uniforms are sampled per draw, so two players may have different ammo.
const sets=new Map();
function starMaterial(solar) {
  return new ShaderMaterial({
    transparent:true,depthWrite:false,
    defines:solar?{SOL:1}:{},
    uniforms:{ammo:{value:0},glint:{value:0},phase:{value:0}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float ammo,glint,phase;
      void main(){
        #ifdef SOL
        float count=12.;
        #else
        float count=5.;
        #endif
        float i=floor(v.x*count);
        vec2 p=abs(vec2(fract(v.x*count),v.y)-.5)*2.;
        float onStar=step(i+.5,ammo),r=length(p);
        #ifdef SOL
        float beam=1.-smoothstep(.62,1.,p.y+2.5*p.x);
        float gleam=.86+.14*cos(i*.53-phase*2.);
        float aura=exp(-4.6*r*r);
        vec3 light=mix(vec3(.10,.016,.004),vec3(1.,.22,.018)*aura+vec3(1.,.89,.33)*beam,onStar*(gleam+.38*glint));
        gl_FragColor=vec4(light,min(1.,beam*1.45+aura*(.94+.5*glint)));
        #else
        float beam=1.-smoothstep(.46,.71,max(p.x,p.y)+min(p.x,p.y)*3.8);
        float shine=.78+.22*cos(i*1.6-phase*4.);
        float haze=exp(-5.8*r*r);
        float lit=onStar*(shine+glint*.62);
        vec3 light=mix(vec3(.12,.2,.32),vec3(.014,.49,1.)*haze+vec3(.95,1.,1.)*beam,lit);
        gl_FragColor=vec4(light,min(1.,beam+(.43+glint*.44)*haze*onStar));
        #endif
        #include <colorspace_fragment>
      }`
  });
}

// Thin moving arcs and star points, constrained to the face of the watch.
// Nothing is parented to the camera or left behind in the scene.
function orbits(solar) {
  const material=new ShaderMaterial({
    defines:solar?{SOL:1}:{},
    uniforms:{spin:{value:0},open:{value:0},phase:{value:0}},
    ...luminous,side:DoubleSide,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float spin,open,phase;
      void main(){
        #ifdef SOL
        float angle=atan(v.y,v.x),r=length(v);
        float corona=.39+.075*open;
        float halo=exp(-25.*abs(r-corona));
        float wave=cos(12.*angle-spin*2.+sin(phase));
        float rays=pow(.5+.5*wave,14.)*exp(-13.*abs(r-.54));
        float spokes=pow(.5+.5*cos(24.*angle+spin*3.),25.)*exp(-14.*abs(r-.49));
        float light=.0,beads=.0;
        for(int j=0;j<2;j++) {
          float dir=float(j)*2.-1.,a=dir*spin*.6+phase*.4;
          vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
          q.y*=1.64;
          float ring=.42+open*(.34+.11*dir);
          float dist=abs(length(q)-ring);
          light+=(1.-smoothstep(0.,max(.003,fwidth(dist)),dist))*.39+exp(-58.*dist)*.18;
          vec2 p=abs(q-ring*vec2(cos(phase*dir),sin(phase*dir)));
          beads+=exp(-38.*length(p))+1.-smoothstep(.012,.069,max(p.x,p.y)+4.*min(p.x,p.y));
        }
        vec3 rgb=vec3(1.,.24,.025)*(.55*halo+.83*rays+.42*spokes)+vec3(1.,.5,.11)*light+vec3(1.,.94,.58)*beads;
        gl_FragColor=vec4(rgb,open*(1.-smoothstep(.87,1.,r)));
        #else
        float glow=0.,dust=0.;
        for(int i=0;i<3;i++){
          float fi=float(i),a=fi*2.094+spin*(fi==1.?-.52:.38);
          vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
          p.y*=1.34;
          float radius=.46+open*(.18+.12*fi);
          float d=abs(length(p)-radius);
          float phi=atan(p.y,p.x)+phase*(1.+.25*fi);
          float trail=pow(.5+.5*cos(phi),4.);
          float width=max(.0025,fwidth(d));
          glow+=(.17+trail)*(.62*(1.-smoothstep(.0,width,d))+.22*exp(-68.*d));
          vec2 c=abs(p-radius*vec2(cos(phi-atan(p.y,p.x)), -sin(phi-atan(p.y,p.x))));
          dust+=exp(-32.*length(c))+1.-smoothstep(.018,.048,max(c.x,c.y)+min(c.x,c.y)*4.);
        }
        float edge=1.-smoothstep(.83,1.,length(v));
        gl_FragColor=vec4(glow*vec3(.22,.72,1.)+dust*vec3(.93,.99,1.),edge*open);
        #endif
        #include <colorspace_fragment>
      }`
  });
  return new Mesh(new PlaneGeometry(.198,.198),material);
}

// Paired highlights sit on the metal and nacre, never on the sight glass.
// Their size follows the projected weapon and fades to zero at distance.
function glints(solar) {
  const geometry=new BufferGeometry(),positions=[],times=[];
  // Local coordinates in mm and peak time in a seven-second cycle.
  for(const [x,y,z,t] of solar?[
    [18,149,10,.15], [24,118,-188,.51], [28,50,202,.87],
    [27,75,-142,1.26], [39.5,34,249,1.7], [27,87,-222,2.03],
    [33,7,282,2.43], [25,114,-65,2.81], [13,111,-665,3.06],
    [27,54,305,3.51], [24,150,-5,3.86], [24,119,-405,4.24],
    [12,108,-462,4.6], [32.8,61,225,5.06], [15,126,33,5.4],
    [29,79,-318,5.86], [18,128,-285,6.23], [24,100,-148,6.68]
  ]:[
    [24,184,87,.12], [27,72,-155,.58], [29.8,68,201,.94],
    [23,196,-243,1.31], [36,52,243,1.68], [27,86,-223,2.06],
    [33,16,269,2.52], [39,173,-68,2.83], [15,109,-717,3.14],
    [29.8,63,303,3.48], [26,179,32,3.86], [27,74,-86,4.21],
    [12,112,-469,4.63], [32.6,70,206,4.98], [19,192,100,5.36],
    [30,83,-317,5.92], [25,90,-181,6.3], [25,194,-202,6.72]
  ]) {
    for(const side of [-1,1]) {
      positions.push(side*x*.001,y*.001,z*.001);
      times.push(t);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('peak',new Float32BufferAttribute(times,1));
  const material=new ShaderMaterial({
    ...luminous,
    uniforms:{tint:{value:solar?[1,.51,.13]:[.42,.76,1]},clock:{value:0},height:{value:720}},
    vertexShader:`
      attribute float peak;
      uniform float clock,height;
      varying float light,angle;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float dt=mod(clock-peak+3.5,7.)-3.5;
        float flash=1.-smoothstep(.0,.37,abs(dt));
        float size=.016*height*projectionMatrix[1][1]/max(.01,gl_Position.w);
        light=flash*smoothstep(2.,10.,size);
        angle=peak*2.4+dt*.48;
        gl_PointSize=clamp(size*(.65+.35*flash),1.,max(1.,height*.048));
      }`,
    fragmentShader:`
      varying float light,angle;
      uniform vec3 tint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        vec2 p=abs(mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*q);
        float r=length(p);
        float crossLight=exp(-min(p.x,p.y)*23.)*(1.-smoothstep(.05,.91,r));
        float intensity=(.28*exp(-8.*r*r)+.84*crossLight)*light;
        gl_FragColor=vec4(mix(vec3(1.),tint,smoothstep(.0,.32,r)),.85*intensity);
        #include <colorspace_fragment>
      }`
  });
  const viewport=new Vector4();
  material.onBeforeRender=renderer=>{
    material.uniforms.clock.value=(performance.now()*.001)%7;
    material.uniforms.height.value=renderer.getCurrentViewport(viewport).w;
    material.uniformsNeedUpdate=true;
  };
  const facets=new Points(geometry,material);
  facets.name=solar?'SolGlints':'LunaGlints';
  return facets;
}


export function connectOrrery(body,dial,viewMount) {
  if(!dial) return;
  const {solar}=dial;
  const sample=()=>dial.read(viewMount?.userData.inspectTime);
  const star=body.getObjectByName(solar?'SolRays':'LunaStars');
  if(!star) return;
  if(!sets.has(solar)) sets.set(solar,{
    stars:starMaterial(solar),ring:orbits(solar),facets:glints(solar)
  });
  const {stars,ring,facets}=sets.get(solar);
  body.add(facets.clone());
  star.material=stars;
  star.onBeforeRender=()=>{
    const f=sample(),u=stars.uniforms;
    u.ammo.value=f.ammo;
    u.phase.value=f.phase;
    u.glint.value=f.glint+.28*f.open;
    stars.uniformsNeedUpdate=true;
  };
  const drives=[];
  for(const [side,sign] of [['L',-1],['R',1]]) {
    const nodes=['Orbit','Node','Crown','Pinion'].map(key=>body.getObjectByName(key+side));
    if(nodes.some(n=>!n)) continue;
    if(!viewMount) {
      drives.push({nodes,sign});
      continue;
    }
    const halo=ring.clone();
    halo.visible=false;
    halo.name=solar?'Sunlight':'Moonlight';
    halo.position.set(.040*sign,solar?.03:.04,solar?.25:.235);
    halo.rotation.y=sign*Math.PI/2;
    halo.onBeforeRender=()=>{
      const f=sample(),u=halo.material.uniforms;
      u.open.value=f.open;
      u.spin.value=f.turn;
      u.phase.value=f.phase;
      halo.material.uniformsNeedUpdate=true;
    };
    body.add(halo);
    drives.push({nodes,sign,halo});
  }
  const update=body.updateMatrix;
  body.updateMatrix=function() {
    const f=sample();
    for(const {nodes:[orbit,node,crown,pinion],sign,halo} of drives) {
      orbit.rotation.x=sign*f.turn;
      node.rotation.x=-sign*2*f.turn;
      crown.rotation.x=sign*f.turn*4;
      pinion.rotation.x=-sign*f.turn*5.5;
      orbit.position.x=sign*(.0368+.007*f.open);
      node.position.x=sign*(.0378+.012*f.open);
      if(halo) halo.visible=f.open>0;
    }
    update.call(this);
  };
}
