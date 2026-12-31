import * as T from '../../vendor/three.module.min.js';

function atmosphere(map,clouds){
  const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{clouds:{value:clouds}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;}`,
    fragmentShader:`uniform sampler2D clouds; varying vec3 ray;
      void main(){
        vec3 v=normalize(ray);
        float y=clamp(v.y,0.,1.);
        float cover=texture2D(clouds,v.xz/(y+.19)*.24).r;
        vec3 blue=mix(vec3(.955,.88,.765),vec3(.275,.512,.915),smoothstep(.08,.85,y));
        vec3 light=mix(blue,vec3(1.,.941,.861),cover*.68);
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.raycast=()=>{};sky.userData.unlit=true;
  map.add(sky);
}

// Project the fine canopy between the solid branches. The contact shadows
// at shop thresholds and the dappling share the same fixed world scale.
function bounce(mat,maps){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.dapple={value:maps['leaf-map']};
    shader.vertexShader='varying vec3 blockPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nblockPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 blockPos;uniform sampler2D dapple;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=blockPos.xz+vec2(.677,.382)*blockPos.y;
      float shimmer=texture2D(dapple,vec2(.5+p.x/68.,.5-p.y/84.)).r-.5;
      float flash=max(0.,shimmer)*(1.-smoothstep(3.,8.8,blockPos.y));
      outgoingLight*=.48+.52*smoothstep(0.,1.22,blockPos.y);
      outgoingLight*=1.+.92*min(shimmer,0.)+flash*vec3(2.73,2.,1.12);
      outgoingLight+=flash*vec3(.095,.057,.012);
      #include <opaque_fragment>`);
  };
}

// The mirror pass owns no gameplay objects. Only permanent architecture can
// appear in the reflection, never an agent or equipment behind cover.
export function rainLight(maps){
  const target=new T.WebGLRenderTarget(512,288,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera(),viewProj=new T.Matrix4();
  const facades=new T.Scene(),materials=new Set();
  facades.background=new T.Color(0xc4dcf7);
  const fill=new T.HemisphereLight(0xfff9ee,0xb6c2d4,1.58);
  const sun=new T.DirectionalLight(0xffdfae,2.76);
  sun.position.set(-23,34,-13);
  facades.add(fill,sun);
  const eye=new T.Vector3(),forward=new T.Vector3(),last=new T.Vector3(0,-100,0),prev=new T.Vector3();
  let zoom=0,offset=0,aspect=0;
  function reflect(renderer,world,camera) {
    camera.getWorldPosition(eye);
    camera.getWorldDirection(forward);
    const m=camera.projectionMatrix.elements;
    // Reproject between updates. Overscan keeps the outermost tiles sampled.
    if(eye.distanceToSquared(last)<.045 && prev.dot(forward)>.995 && zoom===m[5] && offset===m[8] && aspect===m[0])return;
    last.copy(eye);prev.copy(forward);zoom=m[5];offset=m[8];aspect=m[0];
    mirror.position.copy(eye);mirror.position.y*=-1;
    forward.y*=-1;
    mirror.up.set(0,1,0).transformDirection(camera.matrixWorld);mirror.up.y*=-1;
    mirror.lookAt(forward.add(mirror.position));
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    const p=mirror.projectionMatrix.elements;
    p[0]*=.82;p[5]*=.82;p[8]*=-.82;p[9]*=.82;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    mirror.updateMatrixWorld();
    viewProj.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(facades,mirror);
    }finally{renderer.setRenderTarget(old);}
  }
  function tile(key,opts){
    const mat=new T.MeshPhongMaterial({...opts,map:maps[key],normalMap:maps[key+'-n'],
      normalScale:new T.Vector2(.26,.26),specularMap:maps[key+'-s'],specular:0x8e9a9b,shininess:26});
    materials.add(mat);
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{rain:{value:target.texture},projectRain:{value:viewProj},streetLight:{value:maps['light-map']},dapple:{value:maps['leaf-map']}});
      shader.vertexShader='varying vec3 streetPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nstreetPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 streetPos; uniform sampler2D rain,streetLight,dapple; uniform mat4 projectRain;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ambient=texture2D(streetLight,vec2(streetPos.x/68.+.5,.5-streetPos.z/84.)).rgb;
        vec4 uvRain=projectRain*vec4(streetPos,1.);
        vec2 wet=uvRain.xy/uvRain.w*.5+.5;
        vec2 n=texture2D(normalMap,vNormalMapUv).xy-.5;
        wet+=n*vec2(.044,.103);
        vec3 bounce=texture2D(rain,wet).rgb;
        bounce+=texture2D(rain,wet+vec2(.0015,.008)).rgb;
        bounce+=texture2D(rain,wet-vec2(.0015,.008)).rgb;
        float angle=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float gloss=clamp((.064+.61*angle*angle)*(.22+1.21*specularStrength),0.,.56);
        float beam=texture2D(dapple,vec2(streetPos.x/68.+.5,.5-streetPos.z/84.)).r-.5;
        float shafts=smoothstep(.23,.27,abs(fract(streetPos.x*.71+streetPos.z*.2)-.5));
        vec3 lamp=vec3(1.)-.22*ambient.g+vec3(1.93,1.47,.98)*ambient.b*(1.-.33*shafts);
        lamp*=1.+.92*min(beam,0.)+vec3(3.58,2.72,1.84)*max(beam,0.);
        outgoingLight+=max(beam,0.)*vec3(.073,.045,.015);
        outgoingLight=mix(outgoingLight*lamp,bounce/3.,gloss)*ambient.r;
        #include <opaque_fragment>`);
    };
    return mat;
  }
  function finish(map){
    let ground;
    for(const mesh of map.children){
      if(!mesh.isMesh)continue;
      if(materials.has(mesh.material)){
        if(!ground)ground=mesh;
        continue;
      }
      if(mesh.material.isMeshLambertMaterial)bounce(mesh.material,maps);
      if(mesh.userData.skipMirror||mesh.material.transparent||mesh.userData.unlit&&!mesh.material.map)continue;
      const copy=new T.Mesh(mesh.geometry,mesh.material);
      copy.matrixAutoUpdate=false;
      facades.add(copy);
    }
    atmosphere(map,maps.clouds);
    ground.renderOrder=-1;ground.onBeforeRender=reflect;
    ground.material.addEventListener('dispose',()=>{target.dispose();facades.clear();});
  }
  return {tile,finish};
}

// One sky and street light rig for both the match and the survey.
export function skyDay(world,sky,sun){
  world.background=new T.Color(0xc1dcff);
  world.fog=new T.Fog(0xc9d6da,16,74);
  sky.color.setHex(0xeff4ff);sky.groundColor.setHex(0xc2c6d7);sky.intensity=1.54;
  sun.position.set(-23,34,-13);sun.color.setHex(0xffdfaf);sun.intensity=3.45;
  // Diffuse daylight from the high glazed ridge, plus the low shop lights.
  for(const [x,y,z,color,power,range] of [[-22,5.8,20,0xe2f5ff,39,11],
    [-28.4,3.55,18.9,0xffcca1,14,6],[31,3.2,22,0xffce93,22,7]]){
    const lamp=new T.PointLight(color,power,range,2);
    lamp.position.set(x,y,z);world.add(lamp);
  }
}
