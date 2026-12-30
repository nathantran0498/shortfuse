import {loadHive} from '../../weapons/hive.js';
import {outbreakPreviews} from '../../weapons/skin-choice.js';
import {connectOrrery,orreryDial} from '../../weapons/orrery.js';
import {fanJoints,spreadFan} from '../../weapons/war-fan.js';
import {loadGoldsmith} from '../../weapons/goldsmith.js';
import * as T from 'three';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {restWeapon} from '../../weapons/armory-models.js';
import {loadModel} from '../../core/game-assets.js';
import {guns} from '../../weapons/loadout.js';

// Reuse one canvas. Only a visible animated finish needs idle draws.
export async function createStudio() {
  const canvas=document.createElement('canvas');
  const options={antialias:true,alpha:true};
  const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
  if(!context) return null;
  const renderer=new T.WebGLRenderer({canvas,context,...options});
  const loader=new GLTFLoader();
  let stock,featured=false;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
  const pivot=new T.Group();
  scene.add(pivot,new T.HemisphereLight(0xfff9f6,0xd8e4f1,1.65));
  for(const [x,y,z,color,power] of [[-2,4,1,0xfff3df,2.8],[3,1,2,0xd6ebff,1.9],[-1,2,-3,0xbbdeff,3.5]]) {
    const lamp=new T.DirectionalLight(color,power);
    lamp.position.set(x,y,z);
    scene.add(lamp);
  }
  camera.position.z=3;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const size=new T.Vector3();
  function draw() {
    if(!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.render(scene,camera);
  }
  function fit() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    renderer.setSize(w,h,false);
    const half=Math.max(size.y*(featured ? .60 : .68),size.x*.55*h/w);
    camera.top=half;
    camera.bottom=-half;
    camera.left=-half*w/h;
    camera.right=-camera.left;
    camera.updateProjectionMatrix();
    draw();
  }
  function display3D(active) {
    canvas.hidden=!active;
    const parent=canvas.closest('.skins,.showcase');
    if(!parent) return;
    parent.querySelector('.weaponView img').hidden=active;
    parent.querySelector('.rotationTip').hidden=!active;
  }
  canvas.addEventListener('webglcontextlost',()=>display3D(false));
  canvas.addEventListener('webglcontextrestored',()=>{
    display3D(true);
    fit();
  });
  const observer=new ResizeObserver(fit);
  observer.observe(canvas);
  function reset() {
    if(featured) pivot.rotation.set(.19,.33,.115,'YXZ');
    else pivot.rotation.set(.12,-.25,.07,'YXZ');
    draw();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return;
    pivot.rotation.y+=e.movementX*.012;
    pivot.rotation.x=T.MathUtils.clamp(pivot.rotation.x+e.movementY*.012,-Math.PI/2,Math.PI/2);
    draw();
  };
  canvas.ondblclick=reset;
  canvas.onkeydown=e=>{
    if(e.key==='Enter') return reset();
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    pivot.rotation.y+=(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))*.18;
    pivot.rotation.x+=(Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))*.18;
    draw();
  };
  canvas.tabIndex=0;
  const models=new Map();
  let request=0,animation;
  function shimmer(now) {
    if(!canvas.isConnected || context.isContextLost()) return;
    if(!document.hidden && now-lastDraw>=1000/24) {
      draw();
      lastDraw=now;
    }
    animation=requestAnimationFrame(shimmer);
  }
  let lastDraw=0;
  return {async show(container,id,active=null) {
    const ticket=++request;
    cancelAnimationFrame(animation);
    let model;
    if(active) {
      // The skin GLB is self-contained. Its preview doesn't need the full rig.
      if(!models.has(active.id)) {
        const asset=outbreakPreviews.includes(active)?loadHive(loader,active):loadGoldsmith(loader,active);
        models.set(active.id,asset.catch(()=>null));
      }
      const skin=await models.get(active.id);
      if(!skin) {models.delete(active.id);return;}
      if(ticket!==request || !container.isConnected) return;
      model=skin.clone();
      if(id!=='dagger') model.getObjectByName(guns[id].slot===1?'AKFreshMagazine':'FreshMagazine').removeFromParent();
    } else {
      const [hands,library]=await (stock??=Promise.all(['Hands','Arsenal'].map(name=>loadModel(loader,renderer,name))));
      model=id==='dagger'?hands.scene.getObjectByName('Dagger').clone():restWeapon(hands.scene,id,library.scene);
    }
    if(ticket!==request || !container.isConnected) return;
    featured=!!container.closest('.showcase');
    renderer.toneMapping=active?T.ACESFilmicToneMapping:T.NoToneMapping;
    renderer.toneMappingExposure=active ? .85 : 1;
    model.scale.setScalar(1);
    if(id==='dagger' && !active) model.rotation.x=-Math.PI/2;
    if(guns[id]?.slot===2) model.rotation.y=-Math.PI/30;
    model.rotateOnWorldAxis(new T.Vector3(0,1,0),Math.PI/2);
    if(id==='dagger') {
      if(model.name==='WarFan'){
        model.rotation.set(0,0,0);
        spreadFan(fanJoints(model),1);
      }else if(model.name==='Keris')model.rotation.set(0,-Math.PI/2,-1.36,'ZXY');
      else if(active) model.rotateOnWorldAxis(new T.Vector3(0,0,1),1.1);
      else model.rotateOnWorldAxis(new T.Vector3(1,0,0),Math.PI*.42);
    }
    const bounds=new T.Box3().setFromObject(model,true);
    bounds.getSize(size);
    model.position.sub(bounds.getCenter(new T.Vector3()));
    const orrery=active && (id==='m1a' || id==='m700');
    if(orrery && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      connectOrrery(model.getObjectByName(id+'Body'),orreryDial(id));
      animation=requestAnimationFrame(shimmer);
    }
    pivot.clear().add(model);
    canvas.setAttribute('aria-label',(active?.name||guns[id]?.name||'Dao găm')+' · Dùng phím mũi tên để xoay, Enter để đặt lại');
    reset();
    container.append(canvas);
    display3D(!context.isContextLost());
    fit();
  }};
}
