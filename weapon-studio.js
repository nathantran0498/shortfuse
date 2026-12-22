import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {restWeapon} from './armory-models.js?v=charge1';
import {loadModel} from './game-assets.js?v=scout78';
import {guns} from './loadout.js?v=damage1';

// A single, on-demand canvas for all weapon pages. No animation loop in the lobby.
export async function createStudio() {
  const canvas=document.createElement('canvas');
  const options={antialias:true,alpha:true};
  const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
  if(!context) return null;
  const renderer=new T.WebGLRenderer({canvas,context,...options});
  const loader=new GLTFLoader();
  const [hands,library]=await Promise.all(['Hands','Arsenal'].map(name=>loadModel(loader,renderer,name)));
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
    const half=Math.max(size.y*.68,size.x*.55*h/w);
    camera.top=half;
    camera.bottom=-half;
    camera.left=-half*w/h;
    camera.right=-camera.left;
    camera.updateProjectionMatrix();
    draw();
  }
  function display3D(active) {
    canvas.hidden=!active;
    const parent=canvas.closest('.skins');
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
    pivot.rotation.set(.12,-.25,.07,'YXZ');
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
  return {show(container,id) {
    const model=id==='dagger'?hands.scene.getObjectByName('Dagger').clone():restWeapon(hands.scene,id,library.scene);
    model.scale.setScalar(1);
    if(id==='dagger') model.rotation.x=-Math.PI/2;
    if(guns[id]?.slot===2) model.rotation.y=-Math.PI/30;
    model.rotateOnWorldAxis(new T.Vector3(0,1,0),Math.PI/2);
    if(id==='dagger') model.rotateOnWorldAxis(new T.Vector3(1,0,0),Math.PI*.42);
    const bounds=new T.Box3().setFromObject(model,true);
    bounds.getSize(size);
    model.position.sub(bounds.getCenter(new T.Vector3()));
    pivot.clear().add(model);
    canvas.setAttribute('aria-label',(guns[id]?.name||'Dao găm')+' · Dùng phím mũi tên để xoay, Enter để đặt lại');
    reset();
    container.append(canvas);
    display3D(!context.isContextLost());
    fit();
  }};
}
