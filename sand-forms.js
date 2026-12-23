import * as T from './vendor/three.module.min.js';

import {smokeShading} from './smoke.js?v=blast1';

// A solid fluted funnel gives the ultimate a silhouette from every angle.
// The filaments and drifting sand share the same shifting vortex axis.
const funnel=new T.CylinderGeometry(1,1,1,64,48,true);
const axis=`
  vec2 eyeOfStorm(float h,float t){
    return vec2(.012*sin(6.28*h-t*3.),.009*cos(7.*h-t*3.));
  }
  float cone(float h){
    return .009+.022*h+.045*h*h*h+.013*exp(-18.*h);
  }
`;
function twister(uniforms){
  const body=new T.Mesh(funnel,new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:axis+`
      uniform float time;
      varying vec3 swirl;
      void main(){
        float h=uv.y,a=6.283185*uv.x,b=a-13.*h-time*5.;
        float crest=sin(3.*b+3.*h)+.43*sin(5.*b-time*2.);
        float r=cone(h)*(1.+.106*crest);
        float y=.19*(h-.5)+.0035*h*h*crest;
        vec2 dir=vec2(sin(a),cos(a));
        vec2 centre=eyeOfStorm(h,time)+dir*r;
        swirl=vec3(dir,h);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(centre.x,y,centre.y,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 swirl;
      ${smokeShading}
      void main(){
        float h=swirl.z;
        float a=atan(swirl.x,swirl.y)-time*5.-13.*h;
        vec3 uv=vec3(cos(a)*1.6,sin(a)*1.6,5.*h-time*1.8);
        float n=noise(uv)+.42*noise(uv*3.)+.21*noise(uv*7.);
        float thread=sin(3.*a+3.*h+2.4*n);
        float grit=hash(floor(uv*39.));
        float l=.54*thread+.52*n+.15*grit;
        vec3 c=mix(vec3(.19,.046,.112),vec3(.89,.38,.048),smoothstep(-.22,.68,l));
        c=mix(c,vec3(1.,.85,.44),smoothstep(.62,1.28,l));
        c+=vec3(.52,.31,.14)*pow(.5+.5*sin(7.*a+5.*n),8.);
        c+=vec3(.38,.5,.52)*smoothstep(.94,1.,h);
        c+=vec3(.9,.68,.3)*step(.97,grit);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  body.name='StormFunnel';
  return body;
}

// The same parametric paths drive the dense sand and the grains escaping
// from its edges. Local dimensions are in rig units, before the cast scale.
const paths=`
  ${axis}
  uniform float time,charge;
  vec3 flow(float u,float band,float across){
    float a=u*6.283185,phase=band*2.0944;
    #ifdef WALL
      float s=sin(a*.5);
      float y=s*(.021*sin(1.32*a-time*4.+phase)+.008*sin(2.7*a+time*3.)+across*.012);
      return vec3((u-.5)*.234,y,.017*s*cos(a*1.32-time*4.+phase));
    #elif defined(STORM)
      float h=u+.035*across;
      float angle=2.12*a+time*5.+phase;
      float r=cone(h)+.009+.005*sin(3.*a+time)+.012*across;
      vec2 xy=eyeOfStorm(h,time)+vec2(sin(angle),cos(angle))*r;
      return vec3(xy.x,.19*(h-.5),xy.y);
    #elif defined(CLOUD)
      float tilt=.95*sin(phase+time*1.7);
      float r=.062+.009*band+across*.0036+.0018*sin(5.*a+time*4.);
      float b=a+time*(2.1+band*.43);
      vec3 p=vec3(cos(b),sin(b)*sin(tilt),sin(b)*cos(tilt))*r;
      float c=cos(phase+.7*time),s=sin(phase+.7*time);
      p.xy=mat2(c,s,-s,c)*p.xy;
      return p;
    #else
      float t=2.*a+phase+time*4.;
      float h=.73*sin(a+phase+time*2.);
      return .052*vec3(sqrt(1.-h*h)*cos(t),h,sqrt(1.-h*h)*sin(t));
    #endif
  }
`;
const ribbon=new T.BufferGeometry(),coords=[],ids=[];
for(let b=0;b<3;b++) for(let i=0;i<=96;i++){
  const n=coords.length/3;
  coords.push(i/96,b,-1,i/96,b,1);
  if(i) ids.push(n-2,n-1,n,n-1,n+1,n);
}
ribbon.setAttribute('position',new T.Float32BufferAttribute(coords,3));
ribbon.setIndex(ids);
const sphere=new T.SphereGeometry(1,40,28);
const seed=new T.BufferGeometry(),points=[];
for(let i=0;i<510;i++) points.push((i*.618034)%1,(i*.381479)%1,(i*.754878)%1);
seed.setAttribute('position',new T.Float32BufferAttribute(points,3));
const modes={sandwall:'WALL',quicksand:'SINK',sandorb:'CLOUD',sandstorm:'STORM'};

export function sandForm(kind){
  const group=new T.Group(),uniforms={time:{value:0},charge:{value:1}};
  group.name='Sand_'+kind;
  const defines={[modes[kind]]:1};
  if(kind==='sandstorm') group.add(twister(uniforms));
  if(kind==='quicksand'||kind==='sandorb'){
    const core=new T.Mesh(sphere,new T.ShaderMaterial({
      uniforms,defines,
      vertexShader:`uniform float time;
        varying vec3 p,n;
        void main(){
          p=position;n=normalMatrix*normal;
          float wave=.023*sin(p.x*12.+time*4.)*sin(p.y*14.-time*3.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p*(1.+wave),1.);
        }`,
      fragmentShader:`uniform float time;
        varying vec3 p,n;
        ${smokeShading}
        void main(){
          vec3 N=normalize(n);
          float rim=pow(1.-clamp(abs(N.z),0.,1.),2.);
          float r=length(N.xy),a=atan(N.y,N.x+.00001);
          vec3 uv=vec3(cos(a+3.*r-time*1.75),sin(a+3.*r-time*1.75),r)*2.4;
          float n1=noise(uv)+.38*noise(uv*3.5+time)+.18*noise(uv*7.5);
          float grit=hash(floor(p*65.+time*3.));
          float curve=3.*a+14.*r+2.9*n1-5.*time;
          float fil=pow(.5+.5*sin(curve),7.);
          vec3 c;
          #ifdef SINK
            float dune=.45*sin(curve)+.6*n1+.18*grit;
            c=mix(vec3(.24,.057,.06),vec3(.99,.63,.19),smoothstep(.0,1.03,dune));
            c+=vec3(.79,.57,.26)*fil;
            c*=smoothstep(.025,.45,r)*.84+.16;
            c+=vec3(.87,.47,.14)*exp(-85.*r*r);
          #else
            c=mix(vec3(.15,.049,.17),vec3(.87,.32,.046),smoothstep(.14,1.,n1));
            c+=vec3(.42,.8,.85)*fil*(.35+.65*n1);
            c+=vec3(1.,.79,.36)*exp(-4.*r*r)+vec3(.72,.88,.92)*exp(-23.*r*r);
            c+=vec3(.51,.86,.85)*rim;
          #endif
          c+=vec3(.85,.61,.28)*(.87*rim+.65*step(.938,grit));
          gl_FragColor=vec4(c,1.);
        }`
    }));
    core.scale.setScalar(kind==='quicksand'?.051:.047);
    group.add(core);
  }
  if(kind!=='quicksand'){
    const bands=new T.Mesh(ribbon,new T.ShaderMaterial({
      uniforms,defines,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:paths+`
        varying vec3 path;
        void main(){
          path=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(flow(path.x,path.y,path.z),1.);
        }`,
      fragmentShader:`varying vec3 path;uniform float time;
        void main(){
          float thread=.5+.5*sin(path.x*61.-time*14.+path.z*6.+path.y);
          float edge=1.-abs(path.z);
          vec3 color=mix(vec3(.8,.32,.065),vec3(1.,.91,.57),edge*.73+thread*.32);
          float alpha=(.66+.34*thread)*smoothstep(.0,.48,edge);
          #ifdef CLOUD
            float comet=fract(path.y*.34+time*.32-path.x);
            float head=exp(-comet*9.);
            color=mix(color,vec3(.54,1.,1.),.85*head+.31*step(.5,path.y)*step(path.y,1.5));
            color+=head*.55+vec3(.25,.13,.08)*edge;
            alpha=max(alpha,head*smoothstep(0.,.23,edge));
          #elif defined(STORM)
            color+=.48*pow(edge,7.);
            alpha*=.7+.28*sin(path.x*21.+time*2.);
          #endif
          gl_FragColor=vec4(color,alpha);
        }`
    }));
    bands.name='SandBands';bands.frustumCulled=false;
    group.add(bands);
  }
  const grains=new T.Points(seed,new T.ShaderMaterial({
    uniforms,defines,transparent:true,depthWrite:false,
    vertexShader:paths+`
      varying vec4 shade;
      void main(){
        float u=position.x,v=position.y,w=position.z;
        float f=fract(u+time*(.68+.5*w));
        vec3 p=flow(f,floor(v*3.),2.*w-1.);
        float loose=.004+.022*pow(w,4.)+.024*(1.-charge);
        p+=vec3(sin(v*150.),cos(w*61.),sin(u*56.))*loose;
        #ifdef SINK
          p.y-=.035*w*w*f;
        #endif
        #ifdef CLOUD
          float behind=fract(floor(v*3.)*.34+time*.32-f);
          p=mix(p,flow(f,floor(v*3.),0.),.69*exp(-behind*11.));
        #endif
        #ifdef STORM
          if(v>.73){
            float a=w*6.283+time*7.;
            float r=.063*(1.-f)+.012;
            p=vec3(sin(a)*r,-.092+.014*f+.01*w,cos(a)*r);
          }
        #endif
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((.61+.85*w)/max(.1,-eye.z),1.,4.);
        shade=vec4(mix(vec3(.82,.35,.066),vec3(1.,.94,.63),v),sin(f*3.14159)*.92);
        #ifdef CLOUD
          shade.rgb+=vec3(.51,.91,1.)*exp(-behind*12.);
          gl_PointSize+=2.3*exp(-behind*24.);
        #endif
      }`,
    fragmentShader:`varying vec4 shade;
      void main(){
        gl_FragColor=vec4(shade.rgb,shade.a*(1.-smoothstep(.24,.5,length(gl_PointCoord-.5))));
      }`
  }));
  grains.frustumCulled=false;group.add(grains);
  group.userData.sample=(age,charge=1)=>{
    uniforms.time.value=age;uniforms.charge.value=charge;
    if(kind==='quicksand') group.rotation.set(.23*Math.cos(age*4.),age*.68,.52*Math.sin(age*3.5));
  };
  group.userData.animate=dt=>group.userData.sample(uniforms.time.value+dt);
  group.userData.dispose=()=>group.children.forEach(part=>part.material.dispose());
  return group;
}
