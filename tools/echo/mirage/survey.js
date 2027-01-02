import * as T from '../../../vendor/three.module.min.js';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {cloneRig} from '../../../src/agents/scout.js';
import {buildMirage,mapState} from '../../../src/maps/mirage.js';
import {start} from './walk.js';
import {exportScene} from './export.js';
const canvas=document.querySelector('canvas'),cam=new T.PerspectiveCamera(65,1,.038,98),scene=new T.Scene();
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:CHECK,powerPreference:'high-performance'});
const state=mapState(),actors=[];
function resize(){
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5,Math.sqrt(2060000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
}
async function actor(name,spots){
  const compressed=Uint8Array.from(atob(PACK[name]),c=>c.charCodeAt(0));
  const binary=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const glb=await new GLTFLoader().parseAsync(binary,'');
  for(const [x,y,z,a,ghost] of spots){
    const rig=cloneRig(glb.scene),pivot=new T.Group();
    rig.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false});
    const mix=new T.AnimationMixer(rig);
    mix.clipAction(glb.animations.find(o=>o.name===(name==='Engineer'?'Track':'Ready'))).play();mix.update(.01);
    pivot.add(rig);pivot.position.set(x,y,z);pivot.rotation.y=a;scene.add(pivot);
    actors.push({pivot,mix,name,ghost});
  }
}
async function main(){
  await Promise.all([400,600,800].map(w=>document.fonts.load(w+' 40px Be')));
  const map=await buildMirage(scene,k=>MEDIA[k]);
  state.reflections=!!renderer.extensions.has('EXT_color_buffer_float');
  resize();addEventListener('resize',resize);
  const models=Promise.all([
    actor('Alpha',[[-7.35,.28,-123.77,.527]]),actor('Beta',[[7.35,3.88,-123.77,-.527]]),
    actor('Engineer',[[-8,0,-73,.47,0],[.13,0,-74,.08,-1],[8,0,-73,-.47,2],[1.75,0,-79,-.22,1]])
  ]).catch(err=>console.error(err));
  function draw(t){
    map.update(state,cam.position,t);
    for(const {pivot,mix,name,ghost} of actors){
      pivot.visible=state.show!==false&&cam.position.distanceTo(pivot.position)<33&&
        !(ghost>=0&&t-state.fog[ghost]<4);
      if(pivot.visible)mix.setTime(t);
    }
    renderer.render(scene,cam);
  }
  const app=start(state,cam,draw);
  if(CHECK){
    await models;
    window.lab={map,state,app,actors,scene,cam,draw,exporter:()=>exportScene(map),shot:(p,a,t=5,f=62)=>{
      cam.fov=f;cam.updateProjectionMatrix();cam.position.set(...p);cam.lookAt(...a);draw(t);
      return canvas.toDataURL('image/jpeg',.94).split(',')[1];
    }};
  }
}
main().catch(err=>{console.error(err);document.getElementById('waiting').textContent=err.message});
