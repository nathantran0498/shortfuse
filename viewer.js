import {createCasings} from './casings.js';
import {weaponClip} from './hand-motion.js?v=charge1';
import {boltEjection} from './inventory.js?v=charge1';
import {createLocomotion} from './locomotion.js?v=vitra78';
import {agents,heroes} from './agents.js?v=vitra78';
import {dress,sleeves} from './uniforms.js?v=vitra78';
import {fitWeapon} from './armory-models.js?v=charge1';
import {guns} from './loadout.js?v=vitra78';
import {loadModel,modelURL} from './game-assets.js?v=vitra78';
import {createReaction,createSparks} from './reactions.js?v=coda78';
import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {createSmokePass} from './smoke.js?v=rim1';
import {enemyMask} from './enemy-outline.js';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas');
try {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.015,20);
  const brass=createCasings(scene,16);
  const loader=new GLTFLoader();
  const [body,hands,outfits,arsenal]=await Promise.all(['ScoutControl','Hands','Outfits','Arsenal'].map(name=>loadModel(loader,renderer,name)));
  const model=body.scene,step=createLocomotion(model);
  let duck=0;
  const reaction=createReaction(model,body.animations), sparks=createSparks(scene);
  let framedImpact=false, impact=location.hash==='#impact', previewTime=0, falling=false;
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
  let bones;
  function showSkeleton() {
    if(bones) {bones.removeFromParent();bones.dispose();}
    bones=new T.SkeletonHelper(model.userData.deform.root);
    bones.visible=$('#bones').checked;
    bones.material.depthTest=false;
    bones.renderOrder=1;
    bones.material.vertexColors=false;
    bones.material.color.set(0xffdb7d);
    scene.add(bones);
  }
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
  const composite=createSmokePass(renderer),outline=enemyMask(!!composite);
  const backdrop=new T.Color(0x263c49);
  const hero=$('#hero'),variant=$('#variant'),equipped={1:'ak',2:'usp'};
  for(const h of heroes) hero.add(new Option(agents[h].label||h,h));
  const initial=new URLSearchParams(location.search).get('hero');
  const [Vitra,Coda,Amore,Speare,Myth,Suture,Bastion,Dune,Miro,Scout]=await Promise.all(['Vitra','Coda','Amore','Speare','Myth','Suture','Bastion','Dune','Miro','Scout'].map(name=>loadModel(loader,renderer,name)));
  const nativeAssets={Vitra,Coda,Amore,Speare,Myth,Suture,Bastion,Dune,Miro,Scout};
  if(heroes.includes(initial)) hero.value=initial;
  function updateRigLink() {
    $('#file').href=modelURL(hands.scene.visible?'Hands':nativeAssets[hero.value]?hero.value:'Scout');
  }
  function showHero() {
    $('#codaLab').hidden=hero.value!=='Coda';
    hero.style.setProperty('--accent',agents[hero.value]?.color??'#6cf1d2');
    dress(model,nativeAssets[hero.value]??outfits.scene,hero.value);
    showSkeleton();
    sleeves(hands.scene,hero.value);
    updateRigLink();
  }
  hero.onchange=showHero;
  showHero();
  variant.onchange=()=>{
    equipped[slot]=variant.value;
    for(const rig of [model,hands.scene]) fitWeapon(rig,variant.value,arsenal.scene);
    updatePanel();
  };
  new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);
    camera.aspect=fpCamera.aspect=w/h;
    fpCamera.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(Math.PI/6)*Math.max(1,1.52/fpCamera.aspect)));
    // A tall preview must not reveal the cut ends of the 1P forearms.
    fpCamera.fov=Math.min(fpCamera.fov,74);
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
    e.target.textContent=team?'Đối thủ':'Đồng minh';
    e.target.style.color=team?'#ff9769':'#74d9ff';
  };
  const clips={
    HitHead:'Đầu', HitBody:'Thân', HitLegL:'Chân trái', HitLegR:'Chân phải',
    DeathFront:'Từ trước', DeathBack:'Từ sau', DeathLeft:'Từ trái', DeathRight:'Từ phải',
    AKHold:'Cầm AK-47', AKDraw:'Rút súng', AKFire:'Bắn', AKReload:'Thay băng',
    Hold:'Cầm súng', Draw:'Rút súng', Fire:'Bóp cò', Reload:'Thay băng', Walk:'Chạy', Crouch:'Ngồi', CrouchWalk:'Đi khom',
    KnifeHold:'Cầm dao', KnifeDraw:'Rút dao', Slash:'Chém nhẹ', Stab:'Đâm mạnh'
  };
  const mixers=[body,hands].map(asset=>new T.AnimationMixer(asset.scene));
  let active, mixer, first=false, slot=1, current='AKHold', rest=0;
  function select(name) {
    brass.clear();
    reaction.reset();
    sparks.clear();
    previewTime=0;
    const death=name.startsWith('Death');
    if(death!==falling || impact!==framedImpact) {
      framedImpact=impact;
      close=false;
      $('#zoom').textContent='Cận cảnh tay';
      focus.set(0,death?.66:impact?1.07:.92,death?0:-.1);
      orbit.set(death?5.05:impact?4.08:3.45,death?.94:1.42,orbit.theta);
      base.scale.x=base.scale.z=rim.scale.x=rim.scale.z=death?1.84:1;
    }
    falling=death;
    current=name;
    rest=0;
    mixers.forEach(m=>m.stopAllAction());
    mixer=mixers[Number(first)];
    const pose=impact?'AKHold':name;
    const clip=(first?hands:body).animations.find(c=>c.name===weaponClip(pose,equipped[slot]));
    active=clip && mixer.clipAction(clip);
    if(active) {
      if(!['Hold','Walk','Crouch','CrouchWalk','KnifeHold','AKHold'].includes(pose)) {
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
    $('.weapons').hidden=impact;
    variant.hidden=impact||slot===3;
    if(!variant.hidden) {
      variant.replaceChildren(...Object.values(guns).filter(g=>g.slot===slot).map(g=>new Option(g.name,g.id)));
      variant.value=equipped[slot];
    }
    clips.AKHold='Cầm súng';
    $('#ak').textContent='1 '+(equipped[1]==='acr'?'ACR':guns[equipped[1]].name);
    $('#usp').textContent='2 '+({usp:'USP',p228:'P228',deagle:'D. Eagle'})[equipped[2]];
    $('#zoom').hidden=impact;
    $('#impact').setAttribute('aria-pressed',impact);
    model.visible=base.visible=rim.visible=!first;
    hands.scene.visible=first;
    bones.visible=!first && $('#bones').checked;
    $('#bones').parentElement.hidden=$('#tools').hidden=first;
    updateRigLink();
    $('#load').textContent=first?'Góc nhìn trong trận. Chọn động tác để xem.':'Kéo để xoay, cuộn để thu phóng.';
    $('#first').setAttribute('aria-pressed',first);
    $('#third').setAttribute('aria-pressed',!first&&!impact);
    for(const [i,id] of ['#ak','#usp','#knife'].entries()) $(id).setAttribute('aria-pressed',slot===i+1);
    const names=impact?['HitHead','HitBody','HitLegL','HitLegR','DeathFront','DeathBack','DeathLeft','DeathRight']:slot===1?['AKHold','AKDraw','AKFire','AKReload']:
      slot===3?['KnifeHold','KnifeDraw','Slash','Stab']:['Hold','Draw','Fire','Reload'];
    if(!first&&!impact&&slot===2) names.push('Walk','Crouch','CrouchWalk');
    $('.clips').replaceChildren(...names.map(name=>{
      const b=document.createElement('button');
      b.dataset.clip=name;
      b.textContent=clips[name];
      b.onclick=()=>select(name);
      return b;
    }));
    if(impact) {
      for(const [name,title] of [['HitHead','Trúng đạn'],['DeathFront','Bị hạ · Hướng đạn đến']]) {
        const label=document.createElement('small');
        label.textContent=title.toUpperCase();
        $('[data-clip='+name+']').before(label);
      }
    }
    select(names.includes(current)?current:names[0]);
  }
  function mode(id) {
    first=id==='first';
    impact=id==='impact';
    history.replaceState(null,'',location.pathname+location.search+(impact?'#impact':''));
    updatePanel();
  }
  for(const id of ['first','third','impact']) $('#'+id).onclick=()=>mode(id);
  for(const [i,id] of ['#ak','#usp','#knife'].entries()) $(id).onclick=()=>{slot=i+1;updatePanel();};
  window.onkeydown=e=>{
    if(!impact && ['Digit1','Digit2','Digit3'].includes(e.code)) {slot=Number(e.code.at(-1));updatePanel();}
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onmousedown=e=>{
    if(!first) return;
    if(slot===3) select(e.button===2?'Stab':'Slash');
    else if(e.button===0) select(slot===1?'AKFire':'Fire');
  };
  const contact=new T.Vector3();
  function preview(dt) {
    const before=previewTime;
    previewTime+=dt;
    if(before<.28) {
      mixer.update(dt);
      if(previewTime>=.28) {
        const name=falling?'HitBody':current;
        const zone=name==='HitHead'?'head':name==='HitBody'?'body':'legs';
        const bone=zone==='head'?'Head':zone==='body'?'Chest':'Shin'+name.at(-1);
        model.getObjectByName(bone).getWorldPosition(contact);
        contact.y+=zone==='head'?.055:zone==='body'?-.17:0;
        const angle=orbit.theta;
        const offset=zone==='body'?.29:.16;
        contact.x+=Math.sin(angle)*offset;
        contact.z+=Math.cos(angle)*offset;
        sparks.burst(contact,zone,angle);
        reaction.play(name,falling?current.slice(5):null);
        dt=previewTime-.28;
      }
    } else if(!falling) mixer.update(dt);
    reaction.update(dt);
    sparks.update(dt);
    if(previewTime>(falling?2.55:1.32)) {
      reaction.reset();
      previewTime=0;
    }
  }
  updatePanel();
  const clock=new T.Clock();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(.1,clock.getDelta());
    const seconds=dt*($('#slow').checked ? .25 : 1);
    if(impact) preview(seconds);
    else {
      const before=active?.time;
      mixer.update(seconds);
      brass.update(seconds);
      if(active && (current==='Fire'||current==='AKFire')) {
        const id=equipped[slot],at=id==='m700'?boltEjection:.01;
        if(before<at && active.time>=at) brass.emit(first?hands.scene:model,id);
      }
      if(!first && !falling) {
        const low=current==='Crouch'||current==='CrouchWalk';
        duck=T.MathUtils.damp(duck,Number(low),14,seconds);
        step(seconds,current==='Walk'?6.45:current==='CrouchWalk'?1.95:0,duck);
      }
    }
    if(!active||active.isRunning()) rest=0;
    else if((rest+=dt)>.6) {active.reset().play();rest=0;}
    camera.position.setFromSpherical(orbit);
    if(impact && camera.aspect<1) camera.position.multiplyScalar(Math.min(2,1/camera.aspect));
    camera.position.add(focus);
    camera.lookAt(focus);
    const native=model.userData.deform;
    if(native?.pose && !first) {
      const speed=current==='Walk'?2.5:current==='CrouchWalk'?1.95:0;
      native.travel(seconds,speed,duck);
      native.pose(seconds,{slot,active:impact||speed||current==='Crouch'?null:current,
        weaponId:equipped[slot],time:active?.time??0},duck);
    }
    reaction.apply();
    if(team && !first && !falling) outline.add(model);
    try {
      if(composite && outline.enabled) {
        scene.background=backdrop;
        composite(scene,camera,[],0,true);
      } else renderer.render(scene,first?fpCamera:camera);
    } finally {
      scene.background=null;
      outline.restore();
    }
    reaction.restore();
  });
} catch(error) {
  console.error(error);
  $('#load').textContent='Không thể hiển thị nhân vật. Hãy kiểm tra WebGL và tải lại trang.';
}
