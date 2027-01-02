import {exportMap} from './export.js';
import {survey} from './controls.js';
import * as T from '../../../vendor/three.module.min.js';
import {buildTransit} from '../../../src/maps/transit.js';
const $=id=>document.getElementById(id),dom=$('scene');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(63,1,.046,555);
const renderer=new T.WebGLRenderer({canvas:dom,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
let map;
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2380000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
}
function shot(step,v,target,time=0,hero=false,cut=false,fov=60){
  cam.position.set(...v);cam.lookAt(...target);cam.fov=fov;cam.updateProjectionMatrix();
  map.update({time,step,local:9,dist:time*12,view:cam.position,hero,cut});
  renderer.shadowMap.needsUpdate=true;renderer.render(scene,cam);
  return {...renderer.info.render};
}
async function boot(){
  await Promise.all([400,600,800].map(n=>document.fonts.load(n+' 48px Be')));
  const compressed=Uint8Array.from(atob(REFERENCE),c=>c.charCodeAt(0));
  const ref=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  map=await buildTransit(scene,k=>MEDIA[k],ref);
  resize();window.addEventListener('resize',resize);
  const app=survey(map,cam,renderer,scene);
  if(EXPORT_TRAIN){
    window.lab={shot,map,scene,cam,renderer,app,exportMap:train=>exportMap(map,train)};
    return;
  }
  let last=0;
  function frame(now){
    const dt=last?Math.min(.105,(now-last)/1000):0;last=now;
    app.draw(dt);renderer.render(scene,cam);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
boot().catch(e=>{console.error(e);document.body.innerText=e.message});
