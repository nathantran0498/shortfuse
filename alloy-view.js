import * as T from './vendor/three.module.min.js';
import {duration} from './status-effects.js?v=vitra78';

// Share the wearer's geometry and bone palette. The shell is expanded in
// view space by a fixed distance, independent of the scale of each plate.
function coating(close) {
  return new T.ShaderMaterial({
    uniforms:{age:{value:0},gap:{value:close?.0025:.008},collar:{value:1e3}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      uniform float gap;
      varying vec3 N,V,P;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        N=normalize(normalMatrix*objectNormal);
        vec3 view=(modelViewMatrix*vec4(transformed,1.)).xyz+N*gap;
        V=-view;
        P=position;
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,
    fragmentShader:`
      varying vec3 N,V,P;
      uniform float age,collar;
      void main() {
        // Bind-space clipping follows the torso while crouching or looking up.
        if(P.y>=collar) discard;
        vec3 normal=normalize(N),eye=normalize(V);
        float rim=pow(1.-abs(dot(normal,eye)),2.);
        float shine=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(-.55,.73,.45)))),13.);
        float scan=pow(.5+.5*cos(15.*P.y+5.*P.x-age*4.),14.);
        float grid=smoothstep(.94,1.,sin(365.*P.y-age*5.));
        float pulse=exp(-abs(age-.18)*11.);
        vec3 tint=mix(vec3(.38,.77,1.),vec3(1.,.79,.43),smoothstep(.22,.94,rim+shine+scan*.32));
        float alpha=.035+.38*rim+.21*shine+.075*scan+.041*grid+.13*pulse;
        gl_FragColor=vec4(tint,alpha*(1.-smoothstep(collar-.012,collar,P.y)));
      }`
  });
}

const layers=new WeakMap();
export function alloyCoat(rig,remaining,close=false) {
  let layer=layers.get(rig);
  const source=close?rig.userData.cuffs:rig.userData.outfit;
  if(layer && layer.source!==source) {
    for(const mesh of layer.meshes) mesh.removeFromParent();
    layer.material.dispose();
    layers.delete(rig);layer=null;
  }
  if(!layer && remaining>0 && source) {
    const meshes=[],material=coating(close);
    const surfaces=[];
    if(close) {
      for(const side of ['L','R']) {
        const glove=rig.getObjectByName('BastionGlove'+side);
        if(glove?.parent.visible) {
          surfaces.push(glove);
          for(const name of ['Cuff','Sleeve']) glove.parent.getObjectByName(name+side).traverse(m=>{
            if(m.isMesh && m.name!=='AlloyFilm') surfaces.push(m);
          });
        } else rig.getObjectByName('Hand'+side)?.traverse(m=>{
          if(m.isSkinnedMesh) surfaces.push(m);
        });
      }
      for(const cuff of source) cuff.traverse(m=>{
        if(m.isMesh && (m.scale.y>.05 || m.name==='WristProjector')) surfaces.push(m);
      });
    } else {
      const body=source.getObjectByName('Bastion');
      const skeleton=body.skeleton;
      const neck=skeleton.bones.indexOf(skeleton.getBoneByName('NeckTwist01'));
      const base=new T.Vector3().setFromMatrixPosition(skeleton.boneInverses[neck].clone().invert());
      material.uniforms.collar.value=base.applyMatrix4(body.bindMatrixInverse).y-.012;
      surfaces.push(body);
    }
    for(const base of surfaces) {
      const shell=base.isSkinnedMesh?new T.SkinnedMesh(base.geometry,material):new T.Mesh(base.geometry,material);
      if(base.isSkinnedMesh) shell.bind(base.skeleton,base.bindMatrix);
      shell.name='AlloyFilm';shell.frustumCulled=false;shell.raycast=()=>{};
      base.add(shell);meshes.push(shell);
    }
    layer={meshes,material,source};layers.set(rig,layer);
  }
  if(layer) {
    layer.material.uniforms.age.value=duration.armor-remaining;
    for(const mesh of layer.meshes) mesh.visible=remaining>0;
  }
}

const shard=new T.OctahedronGeometry(1);
const silver=new T.MeshStandardMaterial({color:0xa5e2ff,metalness:.46,roughness:.24,emissive:0x35607c,flatShading:true});
const amber=new T.MeshStandardMaterial({color:0xffcf75,metalness:.52,roughness:.27,emissive:0x845021,flatShading:true});
export function alloyBreak(p) {
  const group=new T.Group(),life=.68;
  group.position.set(p.x,(p.ground||0)+p.height+1.05-.44*p.duck,p.z);
  const pieces=[];
  for(let i=0;i<34;i++) {
    const a=i*2.4,s=Math.sin(a),c=Math.cos(a),h=.43*Math.sin(i*3.8);
    const mesh=new T.Mesh(shard,i%4?silver:amber);
    const speed=1.05+.57*Math.cos(12*a);
    const start=new T.Vector3(.28*s,h,.22*c);
    const velocity=new T.Vector3(s*speed,1+1.4*Math.sin(i),c*speed);
    group.add(mesh);
    pieces.push({mesh,start,velocity,a});
  }
  group.userData.duration=life;
  group.userData.sample=t=>{
    const u=Math.min(1,t/life);
    for(const {mesh,start,velocity,a} of pieces) {
      mesh.position.copy(start).addScaledVector(velocity,t);
      mesh.position.y-=4.9*t*t;
      mesh.rotation.set(a+9*t,13*t-a,5*t+a);
      mesh.scale.set(.018,.059,.005).multiplyScalar((1-u*u)*(.75+.48*Math.cos(a)));
    }
  };
  group.userData.sample(0);
  return group;
}
