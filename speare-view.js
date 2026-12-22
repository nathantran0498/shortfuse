import {hostileRim} from './smoke.js?v=blast1';
import * as T from './vendor/three.module.min.js';
import {surge,interference} from './speare.js';

const veil=new T.CylinderGeometry(1,1,1,72);
const oct=new T.OctahedronGeometry(1);
const gold=0xffc969,jade=0x74ffca;
export const energyTool=k=>k==='shockorb'||k==='scrambler'||k==='surge';

// Gold armatures spin independently from the projectile's ballistic tumble.
export function energyModel(kind,mesh,ball,torus) {
  const g=new T.Group(),bands=new T.Group();
  const core=kind==='shockorb'?gold:kind==='surge'?0xff6243:jade;
  g.add(bands);
  const force=kind==='surge'?.122:.052;
  mesh(g,kind==='shockorb'?ball:oct,core,0,0,0,force,force,force,true);
  for(let i=0;i<3;i++) {
    const r=force*(1.22+.2*i);
    const hoop=mesh(bands,torus,i===1?core:gold,0,0,0,r,r,r,i===1);
    hoop.rotation.set(1.04*i,.42*i,.68*i);
    const gem=mesh(hoop,oct,i===1?gold:core,0,1,0,.19,.28,.19,true);
    gem.rotation.z=.5;
  }
  g.userData.animate=dt=>{bands.rotation.y+=dt*3;bands.rotation.x+=dt*1.7;};
  return g;
}

export function staticField(o) {
  const g=new T.Group();
  const material=new T.ShaderMaterial({
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    side:T.DoubleSide,uniforms:{age:{value:0},hostile:{value:0}},
    vertexShader:`varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;uniform float age,hostile;
      ${hostileRim}
      void main(){
        float u=atan(p.z,p.x),h=p.y+.5;
        float slice=floor(65.*h+age*7.);
        float noise=fract(sin(slice*92.+floor(age*16.))*713.56);
        float line=abs(sin(u*8.+4.*h+noise*.42-age*3.));
        float edge=pow(abs(p.y)*2.,12.)*smoothstep(.8,1.,length(p.xz));
        vec3 col=mix(vec3(.024,.012,.042),vec3(.013,.17,.13),h+.29*sin(6.*u+age));
        col+=vec3(.05,.68,.44)*(pow(line,24.)*.3+noise*.059);
        col+=vec3(.96,.48,.16)*(edge*.57+step(.988,noise)*.3);
        gl_FragColor=vec4(smokeRim(col,edge,age,hostile),1.);
        #include <colorspace_fragment>
      }`
  });
  const body=new T.Mesh(veil,material);
  body.scale.set(o.radius,interference.height,o.radius);
  body.position.y=interference.height/2;
  g.add(body);g.position.set(o.x,o.y,o.z);
  g.userData.animate=(_,pov)=>{
    material.uniforms.age.value=o.age;
    material.uniforms.hostile.value=Number(!!pov && pov.team!==o.owner.team);
  };
  g.userData.dispose=()=>material.dispose();
  return g;
}

export function surgeView(o,mesh,cube,c) {
  const g=new T.Group(),{width:w,range:length}=surge;
  g.position.set(o.x,o.y,o.z);g.rotation.y=o.yaw;
  for(const s of [-1,1]) {
    mesh(g,cube,c,s*w/2,0,-length/2,.064,.043,length,true);
    mesh(g,cube,gold,0,0,s<0?-length:0,w,.05,.065,true);
  }
  for(let i=1;i<=8;i++) for(const s of [-1,1])
    mesh(g,cube,gold,s*.46,.025,-length*i/9,.085,.04,1.12,true).rotation.y=s*.93;
  const sweep=mesh(g,cube,0xffe6ac,0,.08,0,w,.11,.12,true);
  const charge=new T.Group();g.add(charge);
  charge.position.set(0,1.22,-.75);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    mesh(charge,oct,i%2?c:gold,.55*Math.cos(a),.55*Math.sin(a),0,.045,.1,.04,true).rotation.z=a;
  }
  g.userData.animate=()=>{
    const u=Math.min(1,o.age/surge.delay);
    sweep.position.z=-length*u;
    charge.rotation.z=10*u*u;
    charge.scale.setScalar(1-.93*u);
  };
  return g;
}

// A single discharge inside the locked rectangle, including its far corners.
export function surgeImpact(o) {
  const g=new T.Group();
  g.position.set(o.x,o.y,o.z);g.rotation.y=o.yaw;
  const floor=new T.Mesh(new T.PlaneGeometry(surge.width,surge.range),
    new T.MeshBasicMaterial({color:gold,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  floor.rotation.x=-Math.PI/2;floor.position.z=-surge.range/2;
  const points=[];
  for(let i=0;i<18;i++) {
    const z=-i/17*surge.range;
    for(const side of [-1,1]) {
      const x=side*surge.width/2;
      points.push(new T.Vector3(x,0,z),new T.Vector3(x,.6+(i%3)*.24,z));
    }
    points.push(new T.Vector3(-surge.width/2,0,z),new T.Vector3(surge.width/2,0,z));
  }
  const arcs=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color:0xffefc2,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  g.add(floor,arcs);
  g.userData.duration=.42;
  g.userData.sample=age=>{
    const t=Math.min(1,age/g.userData.duration);
    floor.material.opacity=.56*(1-t)**2;
    arcs.material.opacity=1-t;
    arcs.scale.y=.15+t*2;
    arcs.position.y=.03+t*.85;
  };
  g.userData.dispose=()=>{for(const m of g.children){m.geometry.dispose();m.material.dispose();}};
  return g;
}
