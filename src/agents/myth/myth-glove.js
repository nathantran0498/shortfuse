import {
  BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,SkinnedMesh,Vector3
} from '../../../vendor/three.module.min.js';

// Build a fingerless lining from the scan in bind space. Retain the exact
// vertex weights, including the web of the thumb and the wrist crease.
// The two hands of the native model share a single geometry.
const patterns=new WeakMap(),linings=new WeakMap();
function pattern(skin,wrist,plate,side,native) {
  const {geometry:base,skeleton}=skin;
  let cache=patterns.get(base);
  if(!cache) patterns.set(base,cache={});
  if(cache[side])return cache[side];
  const bind=skeleton.boneInverses[skeleton.bones.indexOf(wrist)].clone().multiply(skin.bindMatrix);
  const frame=plate.quaternion.clone().invert();
  const scale=bind.getMaxScaleOnAxis();
  const axis=new Vector3(),{position}=base.attributes;
  const coords=[],indices=[],edge=[];
  // Axes are dorsal depth, distance along the hand, and width toward the thumb.
  const length=native?(side==='L'?.124:.117):.093;
  for(let i=0;i<position.count;i++){
    axis.fromBufferAttribute(position,i).applyMatrix4(bind).applyQuaternion(frame);
    if(native)axis.multiplyScalar(1.7);
    const u=axis.y/length;
    const z=(axis.z+(native?0:.008))/.042;
    edge.push(u>-.54 && u<1.35 && Math.abs(axis.x)<.082 && Math.abs(z)<1.88);
    coords.push((side==='R'?1:-1)*axis.x,u,z);
  }
  const index=i=>base.index?base.index.getX(i):i;
  for(let i=0;i<(base.index||position).count;i+=3){
    const a=index(i),b=index(i+1),c=index(i+2);
    if(edge[a]||edge[b]||edge[c])indices.push(a,b,c);
  }
  const g=new BufferGeometry();
  for(const key of ['position','normal','skinIndex','skinWeight'])g.setAttribute(key,base.attributes[key]);
  g.setAttribute('panel',new Float32BufferAttribute(coords,3));
  g.setIndex(indices);
  return cache[side]={geometry:g,offset:.00062/scale/(native?1.7:1)};
}

function liningMaterial(offset,seal) {
  const material=new MeshStandardMaterial({metalness:.36,roughness:.48,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.onBeforeCompile=shader=>{
    shader.uniforms.seal=seal;
    shader.uniforms.lift={value:offset};
    shader.vertexShader='attribute vec3 panel; varying vec3 glove; uniform float lift;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        glove=panel;
        transformed+=normal*lift;
      `);
    shader.fragmentShader='varying vec3 glove; uniform float seal;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        float y=glove.y;
        float z=glove.z;
        float rim=min(1.09+.11*z,1.15)-.22*smoothstep(.93,1.54,z);
        if(y<-.36 || y>min(rim,mix(-.36,1.15,seal)))discard;
        vec3 ink=vec3(.011,.015,.032);
        vec3 steel=vec3(.075,.09,.133);
        vec3 gold=vec3(1.,.49,.053);
        float crest=abs(y-.54)*2.85+abs(z)*1.72;
        float back=smoothstep(.002,.012,glove.x);
        vec3 color=mix(ink,steel,back*(1.-smoothstep(.81,.86,abs(z))));
        if(crest<1. && glove.x>.002){
          color=crest>.83 || crest<.42 ? gold : ink;
          if(crest<.21)color=vec3(1.,.84,.39);
        }
        if(rim-y<.037 || abs(y-.015)<.024)color=gold;
        diffuseColor.rgb=color;
      `);
  };
  return material;
}

export function mythLining(skin,wrist,plate,side,native) {
  let lining=linings.get(wrist);
  if(!lining){
    const {geometry,offset}=pattern(skin,wrist,plate,side,native);
    const seal={value:0};
    lining=new SkinnedMesh(geometry,liningMaterial(offset,seal));
    lining.name='OverdriveWeave'+side;
    lining.bind(skin.skeleton,skin.bindMatrix);
    lining.raycast=()=>{};
    lining.frustumCulled=false;
    lining.userData.seal=seal;
    linings.set(wrist,lining);
  }
  lining.visible=false;
  skin.add(lining);
  return lining;
}
