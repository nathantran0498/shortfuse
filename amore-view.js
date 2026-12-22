import {hostileRim} from './smoke.js?v=blast1';
import * as T from './vendor/three.module.min.js';
import {segments} from './amore.js';

// A closed shell, opaque from both sides until the owner dies. Its radial
// samples are also used by visibility, line-of-sight and contact simulation.
export function wildMist(o) {
  const geo=new T.BufferGeometry(),indices=[];
  const positions=new T.BufferAttribute(new Float32Array((segments*2+2)*3),3);
  geo.setAttribute('position',positions);
  for(let i=0;i<segments;i++) {
    const j=(i+1)%segments,a=i+segments,b=j+segments;
    indices.push(i,a,j,j,a,b,2*segments+1,b,a,2*segments,i,j);
  }
  geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:true,
    uniforms:{age:{value:0},opacity:{value:1},hostile:{value:0},height:{value:o.h}},
    vertexShader:`
      varying vec3 local;
      void main() {
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local;
      uniform float age,opacity,hostile,height;
      ${hostileRim}
      void main() {
        vec3 p=local*1.65;
        p.y-=age*.62;
        float veil=0.;
        for(int i=0;i<4;i++){
          p+=.63*sin(p.zxy+age*.54);
          veil+=dot(sin(p),cos(p.yzx))*.12;
          p=p.yzx*1.72;
        }
        float lace=pow(.5+.5*cos(8.*veil+local.y*5.-age),12.);
        vec3 rose=mix(vec3(.105,.005,.043),vec3(.82,.13,.32),smoothstep(-.65,.75,veil));
        rose+=vec3(.35,.093,.064)*(lace*.42+exp(-local.y*6.));
        float rim=pow(clamp(abs(local.y/height*2.-1.),0.,1.),7.);
        gl_FragColor=vec4(smokeRim(rose,rim,age,hostile),opacity);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;
  mesh.position.set(o.x,o.y,o.z);
  let reach,edges;
  mesh.userData.animate=(_,pov)=>{
    material.uniforms.hostile.value=Number(!!pov && pov.team!==o.owner.team);
    material.uniforms.age.value=o.age;
    material.uniforms.opacity.value=o.opacity;
    if(reach===o.reach && edges===o.edges) return;
    reach=o.reach;edges=o.edges;
    positions.setXYZ(2*segments+1,0,o.h,0);
    for(let i=0;i<segments;i++) {
      const theta=2*Math.PI*i/segments,r=Math.min(edges[i],reach);
      const x=Math.cos(theta)*r,z=Math.sin(theta)*r;
      positions.setXYZ(i,x,0,z);positions.setXYZ(i+segments,x,o.h,z);
    }
    positions.needsUpdate=true;
  };
  mesh.userData.animate();
  mesh.userData.dispose=()=>{geo.dispose();material.dispose();};
  return mesh;
}
