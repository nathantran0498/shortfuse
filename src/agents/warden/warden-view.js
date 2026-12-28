import * as T from '../../../vendor/three.module.min.js';
import {metre} from '../../effects/sand.js';
import {disarmWarning} from './warden-warning.js';
import {wardenDevice,wardenSpec} from './warden-devices.js';

const tau=Math.PI*2,V=T.Vector3,smooth=T.MathUtils.smoothstep;
const violet=0xa050ff,ice=0x68e9ff,ember=0xff8137;
const vertex=`
varying vec2 coord;
varying vec3 n,p;
void main(){
  coord=uv; n=normalMatrix*normal;
  p=(modelViewMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*vec4(p,1.);
}`;
const header=`
varying vec2 coord;
varying vec3 n,p;
uniform vec3 tint;
uniform float t,power;
// Keep dark texels transparent over the studio's HTML backdrop.
vec4 lightPixel(vec3 c){
  vec3 rgb=c*power;
  return vec4(rgb,clamp(max(max(rgb.r,rgb.g),rgb.b),0.,1.));
}
float band(float x,float size){return 1.-smoothstep(0.,size,abs(x));}
float stripe(float f,float w){return band(fract(f+.5)-.5,w);}
`;
// Polar graduations, travelling field lines and a narrow white leading edge.
const field=`
void main(){
  vec2 v=coord*2.-1.;
  float r=length(v)*1.12,a=atan(v.y,v.x)/6.2831853;
  if(r>1.10)discard;
  float front=band(r-1.,.015);
  float ticks=stripe(a*96.,.23)*band(r-.967,.042);
  float dashes=smoothstep(.09,.13,fract(a*12.+t*.38));
  float trace=band(r-.915,.006)*dashes;
  float arcs=band(r-.86-.018*sin(37.7*a+t*4.),.009)*stripe(a*6.-t,.34);
  float wave=stripe(r*2.-t,.065)*smoothstep(.15,.98,r)*step(r,.99);
  float glow=.6*band(r-.99,.106)+.08*band(r-.9,.85);
  vec3 c=tint*(glow+trace+ticks+arcs+.37*wave+front)+vec3(.88,.69,1.)*front;
  gl_FragColor=lightPixel(c);
}`;
const sphere=`
void main(){
  float rim=pow(1.-abs(dot(normalize(n),normalize(p))),3.5);
  float y=coord.y,x=coord.x;
  float lat=stripe(y*24.+.28*sin(x*50.265+t*5.)-t*1.7,.07);
  float ion=stripe(72.*x+y*3.+t*.55,.33)*stripe(y*11.-t*2.,.26);
  float ribbon=stripe(y*7.+.6*sin(x*18.85+t*6.)-t,.13);
  float grid=stripe(x*36.,.045);
  vec3 c=tint*(.043+.58*rim+.34*lat+.22*grid+.31*ribbon)+vec3(.8,.62,1.)*(rim+ion*.6);
  gl_FragColor=lightPixel(c);
}`;
const bloom=`
void main(){
  vec2 v=coord*2.-1.;
  float r=length(v);
  float s=pow(max(0.,1.-r),3.);
  float flare=band(v.y,.025)*band(v.x,.98);
  gl_FragColor=lightPixel(tint*(s*1.5+flare*.45)+vec3(band(r,.13)));
}`;
const ray=`
void main(){
  float y=coord.y;
  float strand=stripe(coord.x*6.+y*1.5-t*2.,.23);
  float bolt=stripe(y*4.-t*3.,.14);
  gl_FragColor=lightPixel(tint*(.24+strand*.82+bolt*.66));
}`;

function optics(root){
  function surface(parent,geo,shader,colour=violet){
    const uniforms={t:{value:0},power:{value:1},tint:{value:new T.Color(colour)}};
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms,vertexShader:vertex,fragmentShader:header+shader,
      transparent:true,premultipliedAlpha:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,forceSinglePass:true
    }));
    parent.add(mesh);
    mesh.set=(t,intensity,c=colour)=>{
      mesh.visible=intensity>.001;
      uniforms.t.value=t;uniforms.power.value=intensity;uniforms.tint.value.setHex(c);
    };
    return mesh;
  }
  function circle(y=.005){
    const m=surface(root,new T.PlaneGeometry(2.24,2.24),field);
    m.rotation.x=-Math.PI/2;m.position.y=y;
    return (t,r,p,c)=>{m.set(t,p,c);m.scale.setScalar(r);};
  }
  function flare(){
    const m=surface(root,new T.PlaneGeometry(2,2),bloom);
    const inv=new T.Quaternion();
    m.onBeforeRender=(renderer,scene,camera)=>{
      m.parent.getWorldQuaternion(inv).invert();
      m.quaternion.copy(inv).multiply(camera.getWorldQuaternion(new T.Quaternion()));
      m.updateMatrixWorld();
    };
    return (pos,r,p,c)=>{m.position.copy(pos);m.scale.setScalar(r);m.set(0,p,c);};
  }
  function beam(){
    const m=surface(root,new T.CylinderGeometry(1,1,1,16,1,true),ray);
    const core=new T.Mesh(new T.CylinderGeometry(.21,.21,1,8),new T.MeshBasicMaterial({
      color:0xffedff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    m.add(core);
    const dir=new V(),up=new V(0,1,0);
    return (t,a,b,r,p,c)=>{
      m.set(t,p,c);core.material.opacity=p;
      dir.subVectors(b,a);
      m.position.copy(a).lerp(b,.5);m.scale.set(r,dir.length(),r);
      m.quaternion.setFromUnitVectors(up,dir.normalize());
    };
  }
  function burst(){
    const count=58,points=new Float32Array(count*6);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(points,3));
    const streaks=new T.LineSegments(g,new T.LineBasicMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    streaks.frustumCulled=false;root.add(streaks);
    return (t,origin,r,c=violet)=>{
      streaks.visible=t>=0&&t<1;
      if(!streaks.visible)return;
      streaks.position.copy(origin);
      streaks.material.opacity=1-t*t;streaks.material.color.setHex(c);
      for(let i=0;i<count;i++){
        const a=i*2.4,speed=.45+.55*Math.cos(i*17)**2;
        for(let j=0;j<=1;j++){
          const d=Math.max(0,t-j*.095)*speed,idx=i*6+j*3;
          points[idx]=r*Math.sin(a)*d;
          points[idx+1]=r*d*(1.25*Math.sin(i*35)**2-.45*d);
          points[idx+2]=r*Math.cos(a)*d;
        }
      }
      g.attributes.position.needsUpdate=true;
    };
  }
  return {circle,beam,flare,burst,surface};
}

function pulseView(fx,origin,radius){
  const ring=fx.circle(),flare=fx.flare(),sparks=fx.burst();
  return (age,colour)=>{
    const p=smooth(age,0,.46);
    ring(age,radius*(.28+.72*p),age<0?0:1-p,colour);
    flare(origin,radius*.77,age<0?0:1.25*(1-smooth(age,0,.24)),colour);
    sparks(age/.45,origin,radius*.8,colour);
  };
}

function trackingView(fx,[device]){
  const spec=wardenSpec.Q,place=pulseView(fx,new V(0,.04,0),.44);
  const floor=fx.circle(),ray=fx.beam(),glint=fx.flare(),impact=fx.burst(),mark=fx.flare();
  const origin=new V(0,.14,0),target=new V();
  return ({age,activateAt=Infinity,hits=[]})=>{
    // Recast and hit timestamps belong to the simulation, never to wall time.
    const start=Math.max(spec.arm,activateAt),active=age-start,on=active>=0&&active<spec.duration;
    const live=active<spec.duration;
    let last=-Infinity,shots=0;
    target.set(0,.14,1);
    for(const h of hits){
      if(h.at<start||h.at>age||h.at>=start+spec.duration||h.at-last<spec.interval-1e-8||
         h.to.length()>spec.radius||shots>=spec.capacity)continue;
      target.copy(h.to);shots++;last=h.at;
    }
    const elapsed=age-last,flash=1-smooth(elapsed,0,.21);
    const yaw=shots?Math.atan2(target.x,target.z):on?Math.sin(active*2)*.95:0;
    const pitch=Math.atan2(target.y-.14,Math.hypot(target.x,target.z));
    device.update({age,active,shots,flash,yaw,pitch});
    place(live?age:active-spec.duration,live?0xf8a85a:violet);
    const colour=age<spec.arm?ember:on?violet:ice;
    floor(age,.188,on?.89:age<0||!live?0:.42,colour);
    ray(elapsed,origin,target,.025,flash,0xbc69ff);
    impact(elapsed/.43,target,.32,0xe1a7ff);
    mark(target,.26,flash*2);glint(origin,.31,live?.11+flash:0,colour);
    return {on,ready:age>=spec.arm&&active<0,shots,ended:!live};
  };
}

function bindView(fx,[device]){
  const spec=wardenSpec.C,origin=new V(0,.055,0);
  const flash=pulseView(fx,origin,1.48),rim=fx.circle(),core=fx.circle(.011),links=[];
  return ({age,targets=[]})=>{
    device.update({age});
    const p=smooth(age,0,.26),live=age>=0&&age<spec.duration;
    flash(age,violet);
    rim(age,spec.radius*p,live?1:0);core(-age,.24+.065*Math.sin(age*8),live?1.4:0,ice);
    while(links.length<targets.length)links.push([fx.beam(),fx.flare()]);
    links.forEach(([beam,flare],i)=>{
      const pos=targets[i]||origin,amount=live&&targets[i]?1:0;
      beam(age,origin,pos,.035,amount);flare(pos,.32,amount*.7);
    });
    return {active:live,radius:p*spec.radius};
  };
}

function gateView(fx,[a,b]){
  const spec=wardenSpec.E,beam=fx.beam(),flash=fx.flare(),sockets=[fx.flare(),fx.flare()];
  const left=new V(),right=new V(),mid=new V(),spark=fx.burst();
  a.root.rotation.z=-Math.PI/2;b.root.rotation.z=Math.PI/2;
  return ({age,span=3,triggerAt=Infinity,brokenAt=Infinity,enemyDistance=0})=>{
    if(span<=0||span>spec.span)throw new RangeError('Invalid gate span');
    const t=age-triggerAt,linked=age>=spec.link,trigger=linked&&t>=0;
    const revealAt=triggerAt+spec.delay;
    const revealed=trigger&&age>=revealAt&&brokenAt>=revealAt&&age<revealAt+spec.reveal;
    const hidden=age>=brokenAt||(linked&&!trigger&&enemyDistance>spec.detect)||(trigger&&age>=revealAt);
    a.update({age,trigger:t,hidden});b.update({age:age-spec.link,trigger:t,hidden:age<0||hidden});
    const x=span/2,u=T.MathUtils.clamp(age/spec.link,0,1);
    a.root.position.x=-x;b.root.position.x=-x+span*u;
    left.set(-x+.055,0,0);right.set(b.root.position.x-.055,0,0);mid.lerpVectors(left,right,.5);
    const strength=hidden||age<0?0:trigger?1.3:linked?.44:.94;
    const c=trigger?ember:violet;
    beam(age,left,right,trigger?.042:.019,strength,c);
    flash(mid,.45,strength*(1-smooth(age,spec.link,spec.link+.32)),ice);
    sockets[0](left,.27,strength,c);sockets[1](right,.27,strength,c);
    spark(revealed?(age-revealAt)/.43:-1,mid,1.1,0xe0a9ff);
    return {linked,hidden,revealed};
  };
}

function disarmView(root,fx,[device],ground){
  const warning=disarmWarning(root,ground);
  const spec=wardenSpec.X,origin=new V(0,.074,0);
  const place=pulseView(fx,origin,.58),flash=fx.flare(),burst=fx.burst();
  const charge=fx.circle(),front=fx.circle(.012),echo=fx.circle(.016);
  const shell=fx.surface(root,new T.SphereGeometry(1,80,48),sphere);
  return ({age,brokenAt=Infinity,sweep=spec.sweep,enemy=true})=>{
    const t=age-spec.fuse,cancel=brokenAt<spec.fuse&&age>=brokenAt;
    const remaining=Math.max(0,-t),charging=!cancel&&age>=0&&t<0;
    const p=T.MathUtils.clamp(t/sweep,0,1),radius=spec.radius*p;
    const alpha=cancel||t<0?0:1-smooth(t,sweep,sweep+.28);
    warning(spec,charging?remaining:0,enemy);
    const beat=(.5+.5*Math.cos(age*tau*(remaining<=2?4:1)))**3;
    device.update({age});if(cancel)device.root.visible=false;
    place(cancel?-1:age,violet);
    charge(age,.24+.055*beat,charging?.59+beat*.55:0,remaining>2?violet:ember);
    flash(origin,t<0?.36:2+radius*.64,charging?.08+.16*beat:alpha*1.7*(1-smooth(t,0,.56)));
    burst(cancel?-1:t/.7,origin,5,0xeacbff);
    shell.set(t,alpha);shell.scale.setScalar(Math.max(.001,radius));
    front(t,radius,alpha*1.7,0xc779ff);echo(-t,radius*.87,alpha*.74,ice);
    return {charging,remaining,radius:cancel?0:radius,scanning:!cancel&&t>=0&&t<sweep};
  };
}

// Positions and distances in the local plane are in metres. Set root.quaternion
// to align +Y to the hit normal (Q/C/X). E runs from -X to +X about its midpoint.
export function wardenView(key,ground){
  const root=new T.Group(),fxRoot=new T.Group(),devices=[wardenDevice(key,1)];
  fxRoot.scale.setScalar(metre);root.add(fxRoot);
  if(key==='E')devices.push(wardenDevice(key,1));
  for(const d of devices)fxRoot.add(d.root);
  const fx=optics(fxRoot);
  const update=key==='X'?disarmView(fxRoot,fx,devices,ground):
    ({Q:trackingView,C:bindView,E:gateView})[key](fx,devices);
  function dispose(){
    for(const d of devices){d.root.removeFromParent();d.dispose();}
    fxRoot.traverse(o=>{if(o.isMesh||o.isLine){o.geometry.dispose();o.material.dispose();}});
    root.removeFromParent();
  }
  update({age:-1});
  return {root,update,dispose};
}
