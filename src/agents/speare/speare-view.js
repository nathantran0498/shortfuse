import {hostileRim} from '../../effects/smoke.js';
import * as T from '../../../vendor/three.module.min.js';
import {surge,interference} from './speare.js';

const veil=new T.CylinderGeometry(1,1,1,72);
const gold=0xffc969;
export {energyModel,energyTool} from './speare-energy.js';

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
  g.userData.animate=()=>{
    const u=Math.min(1,o.age/surge.delay);
    sweep.position.z=-length*u;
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
  const rays=[];
  for(let i=0;i<40;i++) {
    const a=i*2.4,r=.6+(i%7)*.23;
    const end=new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,-.35-(i%5)*.45);
    rays.push(end.clone().multiplyScalar(.48),end);
  }
  const burst=new T.LineSegments(new T.BufferGeometry().setFromPoints(rays),
    new T.LineBasicMaterial({color:gold,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  burst.position.set(0,1.34,-.56);
  g.add(floor,arcs,burst);
  g.userData.duration=.42;
  g.userData.sample=age=>{
    const t=Math.min(1,age/g.userData.duration);
    floor.material.opacity=.56*(1-t)**2;
    burst.scale.setScalar(.09+2*t);
    burst.material.opacity=Math.max(0,1-1.8*t);
    arcs.material.opacity=1-t;
    arcs.scale.y=.15+t*2;
    arcs.position.y=.03+t*.85;
  };
  g.userData.dispose=()=>{for(const m of g.children){m.geometry.dispose();m.material.dispose();}};
  return g;
}
