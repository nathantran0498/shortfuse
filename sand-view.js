import * as T from './vendor/three.module.min.js';
import {smokeShading} from './smoke.js?v=blast1';

// One draw per held skill. Seeds are shared across rigs and the same clock
// drives the vortex on the full body, view model and spectator hands.
const seeds=new T.BufferGeometry(),data=new Float32Array(120*3);
for(let i=0;i<120;i++) data.set([i/120,(i*.618034)%1,(i*.3812137)%1],3*i);
seeds.setAttribute('position',new T.BufferAttribute(data,3));
export function sandGather() {
  const uniforms={clock:{value:0},charge:{value:0},pull:{value:0},burst:{value:0},size:{value:0},mode:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float clock,charge,pull,burst,size,mode;
      varying vec4 light;
      void main(){
        float u=position.x,v=position.y,w=position.z;
        float phase=fract(u+clock*(.84+w*.33));
        float a=v*6.283185+clock*(3.4+2.6*w)+phase*2.;
        float r=.06+.055*(1.-phase)+.058*(1.-charge);
        vec3 p;
        if(mode<.5) {
          p=vec3((v-.5)*.165,(phase-.5)*.22,sin(a)*.035);
        } else if(mode<1.5) {
          p=vec3(cos(a)*r*.72,.06-.19*phase,sin(a)*r*.72);
        } else if(mode<2.5) {
          float h=2.*w-1.;
          p=vec3(cos(a)*sqrt(1.-h*h),h,sin(a)*sqrt(1.-h*h))*r;
        } else {
          r*=.58+1.08*phase;
          p=vec3(cos(a)*r,.19*(phase-.5),sin(a)*r);
        }
        p*=(1.-.31*pull)+burst*1.5;
        p.z-=burst*(.045+.084*v);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((.91+1.25*w+.48*burst)/max(.1,-eye.z),1.,6.);
        float fade=sin(phase*3.14159)*charge*(.74+.34*pull+.34*(1.-charge));
        light=vec4(mix(vec3(1.,.63,.20),vec3(.46,1.,.97),step(.90,w)),fade*size+.8*burst);
      }`,
    fragmentShader:`
      varying vec4 light;
      void main(){
        float a=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(light.rgb,light.a*a);
      }`
  });
  const dust=new T.Points(seeds,material);
  dust.frustumCulled=false;
  dust.userData.update=(kind,age,charge,pull,burst,size)=>{
    uniforms.mode.value=['sandwall','quicksand','sandorb','sandstorm'].indexOf(kind);
    uniforms.clock.value=age;
    uniforms.charge.value=charge;
    uniforms.pull.value=pull;
    uniforms.burst.value=burst;
    uniforms.size.value=size;
    dust.visible=charge*size+burst>0;
  };
  return dust;
}


// All three surfaces are depth-tested. The storm is hollow, so a player
// inside it sees the far side of the curtain and the space in between.
export function sandSurface(o,team) {
  const pool=o.kind==='quicksand',storm=o.kind==='sandstorm';
  const geometry=pool?new T.CircleGeometry(o.radius,96):
    storm?new T.CylinderGeometry(o.radius,o.radius,2*o.radius,128,1,true):
    new T.PlaneGeometry(o.w,o.h);
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},team:{value:new T.Color(team)},hostile:{value:0}},
    side:T.DoubleSide,transparent:pool,depthWrite:!pool,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float age;
      uniform vec3 team;
      uniform float hostile;
      ${smokeShading}
      void main(){
        vec2 uv=coord;
        float alpha=1.;
        ${pool?`
          vec2 p=uv*2.-1.;
          float r=length(p);
          float phase=atan(p.y,p.x)*3.+age*2.+r*12.;
          float n=noise(vec3(p*6.,age*.8));
          float wave=.5+.5*sin(r*52.+sin(phase)*2.+age*4.+n*4.);
          float l=.11+.56*r+.15*wave+.18*n;
          float band=smoothstep(.97,.985,r);
          alpha=.85+.1*band;
        `:`
          vec2 p=uv*vec2(${storm?'40.,12.':'5.,2.'});
          p.x+=age*1.75;
          float n=noise(vec3(p.x,p.y*3.-age,age*.6));
          float sweep=p.y*21.+sin(p.x*1.7+age)*1.8+6.*n+2.*sin(p.x*6.+n*5.+age);
          float l=.21+.34*n+.29*noise(vec3(p*2.+n,age))+.16*pow(.5+.5*sin(sweep),5.);
          l+=.09*sin(p.y*4.+n*3.);
          float band=${storm?'1.-smoothstep(.001,.004,abs(uv.y-.502+.001*sin(p.x*3.)))':'1.-smoothstep(.01,.035,uv.y)'};
        `}
        vec3 rgb=mix(vec3(.085,.023,.032),vec3(.99,.57,.14),smoothstep(.18,.89,l));
        rgb+=vec3(.44,.32,.18)*smoothstep(.78,.99,l);
        rgb+=.17*vec3(1.,.79,.37)*step(.984,hash(vec3(floor(gl_FragCoord.xy),floor(age*14.))));
        // A moving crest marks the forming edge without opening sightlines.
        float front=${pool?'length(uv*2.-1.)':storm?'abs(uv.y-.5)*2.':'uv.y'};
        float wake=(1.-smoothstep(.0,.22,abs(front-age*${storm?'2.1':'3.4'})));
        rgb+=vec3(.34,.22,.10)*wake;
        vec3 tint=mix(rgb,team,.78*band);
        gl_FragColor=vec4(smokeRim(tint,band,age,hostile),alpha);
        #include <colorspace_fragment>
      }`
  });
  const m=new T.Mesh(geometry,material);
  if(pool) m.rotation.x=-Math.PI/2;
  if(!pool && !storm) m.rotation.y=o.yaw;
  m.userData.animate=(_,pov)=>{
    material.uniforms.hostile.value=Number(storm && !!pov && pov.team!==o.owner.team);
    material.uniforms.age.value=o.age;
    m.position.set(o.x,o.y+(pool?-.025:storm?0:o.h*.5),o.z);
  };
  m.userData.dispose=()=>{geometry.dispose();material.dispose();};
  return m;
}
