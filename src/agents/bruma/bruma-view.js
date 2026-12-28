import * as T from '../../../vendor/three.module.min.js';
import {poolGeometry,poolLift} from '../../effects/sand-view.js';
import {poolHeight} from '../../effects/sand.js';
import {storm,stormEnd} from './bruma.js';

const tau=Math.PI*2,smooth=T.MathUtils.smoothstep;
const color=0x95fff8,gold=0xeab968;
function group() {
  const g=new T.Group();
  g.userData.dispose=()=>g.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
  return g;
}
function part(g,geo,material,y=0) {
  const m=new T.Mesh(geo,material);
  g.add(m);m.position.y=y;
  return m;
}
const glow=c=>new T.MeshBasicMaterial({color:c});
const metal=c=>new T.MeshStandardMaterial({color:c,roughness:.31,metalness:.46});
function ring(g,r,y,c,w=.002,arc=tau) {
  const m=part(g,new T.TorusGeometry(r,w,6,72,arc),glow(c),y);
  m.rotation.x=-Math.PI/2;
  return m;
}

// Wrapped noise in object space keeps the wind continuous across the UV seam.
function vapor(g,geo,mode,opacity=1) {
  const wall=mode==='wall',floor=mode==='floor';
  const m=part(g,geo,new T.ShaderMaterial({
    transparent:true,depthWrite:wall,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:{value:0},alpha:{value:opacity},hostile:{value:0}},
    vertexShader:`
      varying vec3 p;
      varying vec2 tex;
      uniform float clock;
      void main(){
        p=position;tex=uv;
        vec3 at=p;
        ${floor?'p.xz=(uv*2.-1.)*vec2(1.,-1.);':''}
        ${wall?`
          float angle=atan(p.z,p.x);
          float roll=.028*sin(6.*angle+clock*3.+uv.y*26.)+.018*sin(angle*11.+uv.y*49.+clock*4.);
          at.xz*=1.+smoothstep(.44,1.,uv.y)*(.18+roll*3.)+roll*.29;
          at.y+=smoothstep(.65,1.,uv.y)*(.052*sin(3.*angle+clock*1.3)+roll);
        `:''}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
      }
    `,
    fragmentShader:`
      varying vec3 p;
      varying vec2 tex;
      uniform float clock,alpha,hostile;
      float hash(vec2 x){
        vec3 h=fract(x.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise(vec2 x){
        vec2 a=floor(x),b=fract(x);
        b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
                   mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
      }
      void main(){
        float y=tex.y;
        float r=length(p.xz);
        float spin=clock*${wall?'.64':'2.4'}+${floor?'r*6.':'y*2.4'};
        vec2 v=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.xz;
        float h=y*${wall?'15.':'3.'};
        vec2 q=v*${wall?'3.4':'1.6'}+vec2(.15*h,h*.44);
        float n=noise(q+clock*.31);
        vec2 curl=vec2(n,noise(q-2.*n+.18*clock));
        vec2 lane=vec2(v.x*1.25+h*.45,v.y*.74+h*1.13)+curl*.52;
        float b=.45*noise(lane)+.26*noise(2.25*lane+n)+.19*noise(5.25*lane+curl)+.1*noise(11.*lane-clock*.5);
        float band=sin(h*3.9+v.y*3.+v.x+3.*b-clock*1.6)*.5+.5;
        float lit=smoothstep(.14,.85,b+.15*band);
        vec3 ink=mix(vec3(.009,.026,.092),vec3(.043,.25,.354),lit);
        ink=mix(ink,vec3(.69,.94,1.),smoothstep(.41,.87,b+.15*band));
        ink+=vec3(.23,.89,.74)*pow(band,16.)*smoothstep(.51,.82,n);
        float a=alpha;
        ${wall?`
          vec2 cloudUV=v*4.4+vec2(h*.18,h*1.46);
          float vapor=noise(cloudUV+curl*.53);
          float whorl=.42*vapor+.33*noise(cloudUV*2.2+vapor*1.6)+.16*noise(5.*cloudUV+vapor)+.09*noise(cloudUV*12.-clock);
          float air=smoothstep(.25,.89,.48*b+.58*whorl+.07*band);
          ink=mix(vec3(.006,.021,.062),vec3(.045,.25,.34),smoothstep(.04,.57,air));
          ink=mix(ink,vec3(.54,.78,.87),smoothstep(.34,1.,air));
          ink+=vec3(.08,.5,.51)*pow(band,15.)*smoothstep(.37,.69,whorl);
          float layers=smoothstep(.0,.18,alpha*1.2-.56*fract(y*11.+n*.36)-.38*b);
          a=layers*smoothstep(.0,.13,alpha)*(1.-smoothstep(.74,1.,y+.26*(whorl-.32)));
          if(a<.008) discard;
          ink*=.36+.79*smoothstep(.17,.82,band*.33+b);
          ink+=vec3(.025,.096,.117)*pow(1.-y,3.);
          ink=mix(ink,vec3(.95,.17,.13),hostile*.44*pow(band,6.));
        `:floor?`
          a*=smoothstep(0.,.1,1.-r)*(.5+b);
          float theta=atan(v.x,v.y+.00001);
          float spiral=sin(3.*theta+n*2.2)*.5+.5;
          ink*=.21+.26*spiral;
          ink+=vec3(.07,.64,.64)*pow(spiral,5.);
          ink+=vec3(1.,.57,.16)*pow(spiral,15.)*smoothstep(.64,1.,r);
          // Project the perimeter, rotating wisps and pull pulse through
          // the same UVs. A free-standing torus would cut through a ramp.
          float width=max(.004,fwidth(r));
          float edge=smoothstep(.986-width,.993,r)*step(clock,.8);
          float radius=clock<.8?1.-smoothstep(0.,.8,clock):.62*smoothstep(.8,1.16,clock);
          float pulse=1.-smoothstep(.003,.008+width,abs(r-radius));
          float curlLine=theta*4.+r*10.+clock*(5.+7.*clock);
          float streak=pow(.5+.5*cos(curlLine),32.)*smoothstep(.1,.35,r)*(1.-smoothstep(.5,.82,clock));
          ink=mix(ink,vec3(.36,1.,.94),max(edge,.85*streak));
          ink=mix(ink,vec3(1.,.66,.23),pulse);
          a=max(a,alpha*max(max(edge,streak),pulse));
        `:`
          a*=smoothstep(0.,.29,y)*smoothstep(0.,.19,1.-y)*(.46+b);
          ${mode==='jet'?'a*=smoothstep(.16,.6,b)*smoothstep(.0,.79,y);':''}
        `}
        gl_FragColor=vec4(ink,a);
        #include <colorspace_fragment>
      }`
  }));
  m.userData.time=(t,a=opacity,enemy=0)=>{
    const u=m.material.uniforms;
    u.clock.value=t;u.alpha.value=a;u.hostile.value=enemy;
  };
  return m;
}
// Tapered, banked ribbons, feathered ends and a bright leading edge.
function swirl(g,n,r,h,taper,thickness,warm=false) {
  const ribbons=group();g.add(ribbons);
  for(let i=0;i<n;i++) {
    const pos=[],indices=[],colors=[];
    const c=new T.Color(i%4===1 && warm?gold:i%3?color:0xe2fbff);
    for(let j=0;j<=48;j++) {
      const u=j/48,y=(i+u)/n,a=(2.3+.48*Math.cos(i))*u+i*2.4;
      const d=r*(1-taper+taper*y+.025*Math.sin(3*a+i));
      const w=thickness*(1+i%4)*Math.sin(u*Math.PI)**.72;
      for(const s of [-1,1]) {
        const radius=d+s*w*.46;
        pos.push(radius*Math.cos(a),h*y+s*w+s*.0001+.026*h*Math.sin(a*2.1+i),radius*Math.sin(a));
        colors.push(...c.clone().multiplyScalar(s===1?1.5:.35).toArray());
      }
      if(j) {const k=2*j;indices.push(k-2,k-1,k,k,k-1,k+1);}
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
    part(ribbons,geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide}));
  }
  return ribbons;
}

// Soft eddies and ice dust are camera-facing, with one draw per layer.
// Offsets come from simulation time so pausing and slow motion remain exact.
function spindrift(g,n,r,h,size,mode,tint=0xbefaff,surface) {
  const points=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(n*3),3);
  points.setAttribute('position',positions);
  if(surface) points.setIndex(new T.BufferAttribute(new Uint16Array(n),1));
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{ink:{value:new T.Color(tint)},size:{value:size},gain:{value:1}},
    vertexShader:`
      uniform float size;
      varying float seed;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        seed=fract(sin(float(gl_VertexID)*73.1)*4583.);
        gl_PointSize=clamp(size*(.24+seed)*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)/max(.01,-eye.z),1.,380.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float seed;
      uniform vec3 ink;
      uniform float gain;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(ink,gain*f*f*f*(.34+.66*seed));
        #include <colorspace_fragment>
      }`
  });
  const mist=new T.Points(points,material);mist.frustumCulled=false;g.add(mist);
  return (t,alpha=1)=>{
    material.uniforms.gain.value=alpha;
    let count=0;
    for(let i=0;i<n;i++) {
      const seed=(i*.6180339)%1,s=(i*.31711)%1;
      const u=(s+t*(.54+seed*.28))%1;
      const a=i*2.4+t*(1.68+seed*.87)+(mode==='pull'?u*3.2:0);
      const d=r*(mode==='pull'?(1-u):mode==='jet'?Math.sqrt(seed)*(.22+.8*s):mode==='dust'?.95+seed*.35:.82+.21*seed);
      const y=h*(mode==='jet'?s:mode==='pull'?u*.86:mode==='dust'?u-.5:s-.5);
      const x=d*Math.cos(a),z=d*Math.sin(a);
      const base=surface?surface(x,z):0;
      // Clip particles whose paths run beyond a ledge.
      if(base===null) continue;
      if(surface) points.index.setX(count++,i);
      positions.setXYZ(i,x,base+y,z);
    }
    if(surface) {points.index.needsUpdate=true;points.setDrawRange(0,count);}
    positions.needsUpdate=true;
  };
}
function dial(g) {
  for(const [r,y,h,c] of [[.112,0,.028,0x193d55],[.118,.013,.012,gold],[.109,.021,.008,0x0c233a],[.037,.027,.009,0x266376]]) {
    part(g,new T.CylinderGeometry(r,r*.94,h,56),metal(c),y);
  }
  for(const r of [.04,.074,.109]) ring(g,r,.026,r>.1?color:gold,.0014);
  for(let i=0;i<36;i++) {
    const big=i%3===0,a=i*tau/36;
    const bar=part(g,new T.BoxGeometry(big?.005:.002,.002,big?.021:.009),glow(big?gold:color),.027);
    bar.rotation.y=a;bar.position.x=.091*Math.sin(a);bar.position.z=.091*Math.cos(a);
  }
  const hand=part(g,new T.OctahedronGeometry(1),glow(0xff8654),.032);
  hand.scale.set(.011,.004,.084);
  const wind=group();g.add(wind);wind.position.y=.034;
  const cloud=vapor(wind,new T.CylinderGeometry(1,.09,1,48,1,true),'air',.74);
  cloud.scale.set(.084,.235,.084);cloud.position.y=.1175;
  const wisps=spindrift(wind,46,.068,.244,3.5,'jet');
  const strands=swirl(wind,13,.092,.235,.91,.00135);
  return t=>{
    hand.rotation.y=3*t+.4*Math.sin(12*t);
    cloud.userData.time(t);
    wisps(t);strands.rotation.y=t*8;
    wind.scale.y=.12+.88*smooth(t,.22,1.1);
  };
}
export function brumaProp(kind,first=false) {
  const g=group();
  if(kind==='cyclone') g.userData.sample=dial(g);
  else if(kind==='coldSmoke') {
    g.name='MistProjector';
    const cloud=vapor(g,new T.SphereGeometry(1,40,20),'air');
    cloud.scale.set(.204,.034,.204);
    const rim=ring(g,.19,.009,color,.0024,5.5);
    const curls=swirl(g,8,.201,.044,.34,.002);
    const haze=spindrift(g,52,.164,.047,43,'dust');
    if(first) {
      g.userData.sample=t=>{
        cloud.userData.time(t);rim.rotation.z=t*3;curls.rotation.y=2*t;haze(t,.085);
      };
      return g;
    }
    const plate=group();g.add(plate);
    plate.position.y=.188;plate.rotation.x=Math.PI/2;
    const face=part(plate,new T.CylinderGeometry(.142,.14,.004,56),glow(0x083950));
    face.material.transparent=true;face.material.opacity=.59;
    ring(plate,.142,.004,color);ring(plate,.119,.006,0x288094);
    for(let i=0;i<16;i++) {
      const a=i*2.4,r=.032+i*.0049;
      const tile=part(plate,new T.BoxGeometry(.014+(i%3)*.01,.008,.018),glow(0x53c6c9),.009);
      tile.position.x=r*Math.cos(a);tile.position.z=r*Math.sin(a);
    }
    const marker=ring(plate,.027,.016,gold);
    marker.position.set(.054,.017,-.063);
    g.userData.sample=t=>{
      cloud.userData.time(t);rim.rotation.z=t*3;curls.rotation.y=2*t;
      haze(t,.085);marker.scale.setScalar(.93+.12*Math.sin(7*t));
    };
  } else {
    const dense=kind==='pressure';
    const core=vapor(g,new T.SphereGeometry(1,42,25),'air',.95);
    const shine=part(g,new T.IcosahedronGeometry(.036,2),glow(dense?0xffdd96:color));
    const wisp=swirl(g,dense?7:5,.092,.14,.28,.0026,dense);
    wisp.position.y=-.066;
    const dust=spindrift(g,54,.087,.18,2.5,'dust',dense?0xffb44c:color);
    const halo=spindrift(g,48,.078,.116,38,'halo',dense?0xffb466:0xa5ffff);
    const hoop=dense?ring(g,.092,0,gold,.0031):null;
    g.userData.sample=t=>{
      core.scale.setScalar(.081+.005*Math.cos(t*6));core.userData.time(t,dense?.66:.87);
      shine.rotation.y=t;
      wisp.rotation.y=t*(dense?5:2.7);wisp.rotation.z=.32*Math.sin(t*3);
      if(hoop) {hoop.rotation.z=t*2;hoop.rotation.x=t*.6;}
      dust(t);halo(t,.12);
    };
  }
  return g;
}

export function stormView(o) {
  const g=group();g.position.copy(o);
  const released=brumaProp('cyclone');g.add(released);
  const crest=swirl(g,23,storm.outer*1.24,7,.39,.081);
  const spray=spindrift(g,430,storm.outer,16,215,'halo');
  const ice=spindrift(g,430,storm.outer,13,14,'dust');
  const layers=[];
  for(const r of [storm.eye,storm.outer]) {
    const shell=vapor(g,new T.CylinderGeometry(1,1,1,112,55,true),'wall');
    const lines=swirl(g,23,r,14,0,.028);
    layers.push({r,shell,lines});
  }
  g.userData.animate=(dt,pov)=>{
    const t=o.age,f=smooth(t,0,storm.form),fade=smooth(stormEnd-t,0,storm.fade);
    crest.position.y=8.8*f;crest.rotation.y=t*1.2;
    crest.scale.set(f,fade,f);
    for(const m of crest.children) m.material.opacity=.57*f*fade;
    spray(t,.14*f*fade);ice(t,.95*f*fade);
    released.visible=t<1.48;
    if(released.visible) {
      released.position.set(-.54*Math.sin(o.yaw),o.releaseHeight+.83*smooth(t,0,1.25),-.54*Math.cos(o.yaw));
      released.scale.setScalar(1-smooth(t,.21,1.48));released.userData.sample(1+t);
    }
    for(const {shell,r,lines} of layers) {
      const h=4+19*f,scale=.25+.75*smooth(t,0,1.42);
      shell.scale.set(r*scale,h,r*scale);shell.position.y=h/2-4;
      shell.renderOrder=-1;
      shell.userData.time(t,fade*(.24+.76*f),Number(o.owner.team!==pov?.team));
      lines.scale.set(scale,f,scale);lines.rotation.y=t*1.7;
      for(const [i,m] of lines.children.entries()) m.material.opacity=.64*f*smooth(fade,i/22,i/22+.32);
    }
  };
  return g;
}
export function pressureView(o,ground) {
  if(o.flying) {
    const m=brumaProp(o.kind);
    m.userData.animate=()=>{m.position.copy(o);m.userData.sample(o.age);};
    return m;
  }
  const g=group();g.position.copy(o);
  const disk=poolGeometry(o,ground).rotateX(-Math.PI/2);
  const field=vapor(g,disk,'floor',.91);
  const surface=(x,z)=>{
    const y=poolHeight(o,o.x+x,o.z+z,ground);
    return y===null?null:y-o.y+poolLift;
  };
  const dust=spindrift(g,175,o.radius,.51,10,'pull',0xffcf89,surface);
  const haze=spindrift(g,128,o.radius,.6,230,'pull',0xbefaff,surface);
  g.userData.animate=()=>{
    const t=o.age,a=1-smooth(t,.8,1.16);
    dust(t,a);haze(t,.12*a);field.userData.time(t,.91*a);
  };
  return g;
}
export function mistView(o) {
  const g=group(),fog=vapor(g,new T.CylinderGeometry(.84,.25,1,48,1,true),'jet',.55);
  const coils=swirl(g,13,o.radius,1,.76,.0045);
  const trail=spindrift(g,145,o.radius,4,235,'jet');
  const motes=spindrift(g,98,o.radius,4,10,'jet');
  g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),o.dir);
  g.userData.animate=()=>{
    const d=Math.min(4,o.traveled);
    g.position.copy(o.start).addScaledVector(o.dir,o.traveled-d);
    trail(o.age,.069);motes(o.age);fog.position.y=d/2;fog.scale.set(o.radius,d,o.radius);fog.userData.time(o.age);
    coils.scale.y=d;coils.rotation.y=9*o.age;
  };
  return g;
}
