import {loadModel,modelURL} from './game-assets.js?v=ak4';
import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {recolor} from './scout.js?v=ak4';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas');
try {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.015,20);
  const loader=new GLTFLoader();
  const [body,hands]=await Promise.all(['Scout','Hands'].map(name=>loadModel(loader,renderer,name)));
  const model=body.scene;
  const fpCamera=new T.PerspectiveCamera(60,1,.02,3);
  hands.scene.visible=false;
  scene.add(hands.scene);
  scene.add(model,new T.HemisphereLight(0xf6fbff,0xbecae4,1.6));
  function light(x,y,z,color,intensity) {
    const sun=new T.DirectionalLight(color,intensity);
    sun.position.set(x,y,z);
    scene.add(sun);
  }
  light(1,2,-1,0xfff1dd,2.1);
  light(-1,1,1,0xc7edff,2);
  const bones=new T.SkeletonHelper(model.getObjectByName('Root'));
  bones.visible=false;
  bones.material.depthTest=false;
  bones.renderOrder=1;
  bones.material.vertexColors=false;
  bones.material.color.set(0xffdb7d);
  scene.add(bones);
  const base=new T.Mesh(new T.CylinderGeometry(.91,.94,.1,72),
    new T.MeshStandardMaterial({color:0x203444,roughness:.65}));
  base.position.y=-.067;
  const rim=new T.Mesh(new T.RingGeometry(.855,.865,72),new T.MeshBasicMaterial({color:0x83cfdb}));
  rim.rotation.x=-Math.PI/2;
  rim.position.y=-.015;
  scene.add(base,rim);

  const focus=new T.Vector3(0,.92,-.1);
  const orbit=new T.Spherical(3.45,1.42,2.42);
  let team=0,close=false;
  new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);
    camera.aspect=fpCamera.aspect=w/h;
    fpCamera.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(Math.PI/6)*Math.max(1,1.52/fpCamera.aspect)));
    fpCamera.updateProjectionMatrix();
    camera.updateProjectionMatrix();
  }).observe(canvas);
  canvas.onpointerdown=e=>{if(!first) canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return;
    orbit.theta-=e.movementX*.01;
    orbit.phi=T.MathUtils.clamp(orbit.phi-e.movementY*.01,.1,3);
  };
  canvas.onwheel=e=>{
    e.preventDefault();
    if(first) return;
    orbit.radius=T.MathUtils.clamp(orbit.radius*Math.exp(e.deltaY*.001),.35,6);
  };
  $('#zoom').onclick=()=>{
    close=!close;
    if(close) {
      focus.set(0,1.36,-.45);
      orbit.set(1.48,1.32,-1.88);
    } else {
      focus.set(0,.92,-.1);
      orbit.set(3.45,1.42,2.42);
    }
    $('#zoom').textContent=close?'Xem toàn thân':'Cận cảnh tay';
  };
  $('#bones').onchange=e=>bones.visible=e.target.checked;
  $('#team').onclick=e=>{
    team=1-team;
    recolor(model,team);
    e.target.textContent=team?'Đội cam':'Đội xanh';
    e.target.style.color=team?'#ff9769':'#74d9ff';
  };
  const clips={
    AKHold:'Cầm AK-47', AKDraw:'Rút súng', AKFire:'Bắn', AKReload:'Thay băng',
    Hold:'Cầm súng', Draw:'Rút súng', Fire:'Bóp cò', Reload:'Thay băng', Walk:'Bước đi',
    KnifeHold:'Cầm dao', KnifeDraw:'Rút dao', Slash:'Chém nhẹ', Stab:'Đâm mạnh'
  };
  const mixers=[body,hands].map(asset=>new T.AnimationMixer(asset.scene));
  let active, mixer, first=false, slot=1, current='AKHold', rest=0;
  function select(name) {
    current=name;
    rest=0;
    mixers.forEach(m=>m.stopAllAction());
    mixer=mixers[Number(first)];
    const clip=(first?hands:body).animations.find(c=>c.name===name);
    active=clip && mixer.clipAction(clip);
    if(active) {
      if(!['Hold','Walk','KnifeHold','AKHold'].includes(name)) {
        active.setLoop(T.LoopOnce,1);
        active.clampWhenFinished=true;
      }
      active.reset().play();
    }
    for(const button of document.querySelectorAll('[data-clip]')) {
      button.setAttribute('aria-pressed',button.dataset.clip===name);
    }
  }
  function updatePanel() {
    model.visible=base.visible=rim.visible=!first;
    hands.scene.visible=first;
    bones.visible=!first && $('#bones').checked;
    $('#bones').parentElement.hidden=$('#tools').hidden=first;
    $('#file').href=modelURL(first?'Hands':'Scout');
    $('#load').textContent=first?'Góc nhìn trong trận. Chọn động tác để xem.':'Kéo để xoay, cuộn để thu phóng.';
    $('#first').setAttribute('aria-pressed',first);
    $('#third').setAttribute('aria-pressed',!first);
    for(const [i,id] of ['#ak','#usp','#knife'].entries()) $(id).setAttribute('aria-pressed',slot===i+1);
    const names=slot===1?['AKHold','AKDraw','AKFire','AKReload']:
      slot===3?['KnifeHold','KnifeDraw','Slash','Stab']:['Hold','Draw','Fire','Reload'];
    if(!first&&slot===2) names.push('Walk');
    $('.clips').replaceChildren(...names.map(name=>{
      const b=document.createElement('button');
      b.dataset.clip=name;
      b.textContent=clips[name];
      b.onclick=()=>select(name);
      return b;
    }));
    select(names.includes(current)?current:names[0]);
  }
  $('#first').onclick=()=>{first=true;updatePanel();};
  $('#third').onclick=()=>{first=false;updatePanel();};
  for(const [i,id] of ['#ak','#usp','#knife'].entries()) $(id).onclick=()=>{slot=i+1;updatePanel();};
  window.onkeydown=e=>{
    if(['Digit1','Digit2','Digit3'].includes(e.code)) {slot=Number(e.code.at(-1));updatePanel();}
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onmousedown=e=>{
    if(!first) return;
    if(slot===3) select(e.button===2?'Stab':'Slash');
    else if(e.button===0) select(slot===1?'AKFire':'Fire');
  };
  updatePanel();
  const clock=new T.Clock();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(.1,clock.getDelta());
    mixer.update(dt*($('#slow').checked ? .25 : 1));
    if(!active||active.isRunning()) rest=0;
    else if((rest+=dt)>.6) {active.reset().play();rest=0;}
    camera.position.setFromSpherical(orbit).add(focus);
    camera.lookAt(focus);
    renderer.render(scene,first?fpCamera:camera);
  });
} catch(error) {
  console.error(error);
  $('#load').textContent='Không thể hiển thị Scout. Hãy kiểm tra WebGL và tải lại trang.';
}
