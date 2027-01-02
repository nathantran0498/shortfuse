import * as T from '../../../vendor/three.module.min.js';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {cloneRig} from '../../../src/agents/scout.js';
import {docks,mapState} from '../../../src/maps/nexus-layout.js';
import {buildNexus} from '../../../src/maps/nexus.js';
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
  // The polished white carapace needs headroom when hit by the hot red rim.
  if(name==='Architect'){
    const seen=new Set();
    glb.scene.traverse(o=>{if(o.isMesh&&!seen.has(o.material)){
      seen.add(o.material);
      o.material.color.multiplyScalar(.64);o.material.envMapIntensity=.63
    }});
  }
  for(const [x,y,z,a] of spots){
    const rig=cloneRig(glb.scene),pivot=new T.Group();
    rig.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false});
    const mix=new T.AnimationMixer(rig);
    const anim=id=>mix.clipAction(glb.animations.find(o=>o.name===id));const ready=anim('Ready'),effect=anim(name==='Replica'?'Scan':'Override');ready.play();mix.update(.01);
    pivot.add(rig);pivot.position.set(x,y,z);pivot.rotation.y=a;scene.add(pivot);
    actors.push({pivot,mix,name,ready,effect});
  }
}
async function main(){
  await Promise.all([400,600,800].map(w=>document.fonts.load(w+' 40px Be')));
  const map=await buildNexus(scene,k=>MEDIA[k]);
  state.reflections=!!renderer.extensions.has('EXT_color_buffer_float');
  resize();addEventListener('resize',resize);
  const models=Promise.all([
    actor('Architect',[[0,.027,-131,0]]),
    actor('Replica',docks.map(x=>[x,.555,-92,-x*.029]))
  ]).catch(err=>console.error(err));
  function draw(t){
    map.update(state,cam.position,t);
    for(const {pivot,mix,name,ready,effect} of actors){
      pivot.visible=state.show!==false&&cam.position.distanceTo(pivot.position)<36;
      if(!pivot.visible)continue;
      const a=name==='Replica'?state.scan:state.override>0?Math.max(.01,state.override*3.95):-1;
      const active=a<0?ready:effect;
      if(!active.isRunning()){mix.stopAllAction();active.reset().play()}
      active.time=a<0?t%active.getClip().duration:Math.min(a+(name==='Replica'?.44:0),active.getClip().duration-.01);
      mix.update(0);
    }
    renderer.render(scene,cam);
  }
  await models;
  const app=start(state,cam,draw);
  if(CHECK){
    window.lab={map,state,app,actors,scene,cam,draw,exporter:()=>exportScene(map),shot:(p,a,t=5,f=62)=>{
      cam.fov=f;cam.updateProjectionMatrix();cam.position.set(...p);cam.lookAt(...a);draw(t);
      return canvas.toDataURL('image/jpeg',.94).split(',')[1];
    }};
  }
}
main().catch(err=>{console.error(err);document.getElementById('waiting').textContent='Error '+err.message});
