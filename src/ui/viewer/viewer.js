import {rewindInspect,inspectionLength} from '../../weapons/rewind-inspect.js';
import {actionCode,keyLabel} from '../../core/controls.js';
import {rewindPreview} from './rewind-preview.js';
import {studioAudio} from './studio-audio.js';
import {skillIntro} from './skill-intro.js';
import {cloneRig} from '../../agents/scout.js';
import {wardenTake} from '../../agents/warden/warden-motion.js';
import {wardenStage} from './warden-stage.js';
import {makeDefuser} from '../../modes/pvp/defuser.js';
import {defuseTime} from '../../modes/pvp/objective.js';
import {blossomEffects} from '../../weapons/cherry-blossom.js';
import {firecrackerEffects} from '../../weapons/firecracker.js';
import {viewMelee} from '../../weapons/keris-motion.js';
import {goldsmithLibrary} from '../../weapons/goldsmith.js';
import {weatherMap} from './bruma-preview.js';
import {showCalm} from '../../agents/amore/amore-motion.js';
import {mythTimes} from '../../agents/hand-actions.js';
import {alloyCoat} from '../../effects/alloy-view.js';
import {duration} from '../../effects/status-effects.js';
import {alloyTime} from '../../agents/bastion/bastion-motion.js';
import {bindCase,showAlloyHands,showMythHands,showVitraHands} from '../../modes/pvp/case-motion.js';
import {voicePlayer} from './viewer-voices.js';
import {createCasings} from '../../weapons/casings.js';
import {weaponAnimation,actionRate} from '../../agents/hand-motion.js';
import {boltEjection} from '../../weapons/inventory.js';
import {createLocomotion} from '../../agents/locomotion.js';
import {skillIcon,rolePaths} from '../agent-symbols.js';
import {origins} from '../../agents/origins.js';
import {agentCard,agentIcon} from '../avatars.js';
import {moves,rehearsal,skillStage,canEquip,recallAt,studioEcho} from './viewer-motion.js';
import {agents,keys} from '../../agents/agents.js';
import {agentRoster} from '../../core/agent-access.js';
import {readCareer} from '../../core/career-account.js';
import {dress,sleeves} from '../../agents/uniforms.js';
import {fitWeapon} from '../../weapons/armory-models.js';
import {guns} from '../../weapons/loadout.js';
import {loadModel,modelURL,armModel} from '../../core/game-assets.js';
import {createReaction,createSparks} from '../../core/reactions.js';
import * as T from 'three';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {createSmokePass} from '../../effects/smoke.js';
import {enemyMask} from '../../effects/enemy-outline.js';

const $=selector=>document.querySelector(selector);
const canvas=$('#stage');
const previewDefuse=location.hash==='#defuse';
const initial=new URLSearchParams(location.search).get('hero');
const {order:heroes}=agentRoster(readCareer());
let hero=heroes.includes(initial)?initial:heroes[0];
const label=h=>agents[h].label||h;
const pressed=(el,value)=>el.setAttribute('aria-pressed',String(value));
const player=voicePlayer(agents);
let voices=location.hash==='#voices',impact=location.hash==='#impact';
function linkView() {
  history.replaceState(null,'','?hero='+hero+(voices?'#voices':impact?'#impact':''));
}
$('#motions').onclick=()=>{displayMode(false);linkView();};
$('#voices').onclick=()=>{displayMode(true);linkView();};
function displayMode(voice) {
  voices=voice;
  pressed($('#motions'),!voice);pressed($('#voices'),voice);
  $('#motionPanel').hidden=voice;$('#voicePanel').hidden=!voice;
  if(voice) player.load(hero);
  else player.stop();
}
displayMode(voices);
const splash=$('#splash');
$('#portrait').onclick=()=>{
  splash.querySelector('img').src=agentCard(hero);
  splash.querySelector('img').alt=label(hero);
  splash.showModal();
};
splash.onclick=()=>splash.close();
for(const id of heroes) {
  const b=document.createElement('button');
  b.title=label(id);b.dataset.hero=id;
  const img=new Image();img.src=agentIcon(id);img.alt=label(id);
  b.append(img);$('#roster').append(b);
}
function profile() {
  const info=agents[hero];
  if(voices) player.load(hero);
  document.title='Shortfuse · '+label(hero);
  document.documentElement.style.setProperty('--accent',info.color);
  $('#back').href='./#agents/'+hero;
  $('#name').textContent=label(hero);
  $('#role').innerHTML='<svg viewBox="0 0 24 24"><path d="'+rolePaths[info.role]+'"/></svg>'+info.role;
  $('#country').textContent=info.country??origins[hero].country;
  $('#art').src=agentCard(hero);
  $('#count').textContent=String(heroes.indexOf(hero)+1).padStart(2,'0')+' / '+heroes.length;
  for(const b of $('#roster').children) pressed(b,b.dataset.hero===hero);
}
profile();
try {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.015,120);
  const brass=createCasings(scene,16);
  const loader=new GLTFLoader();
  const load=name=>loadModel(loader,renderer,name);
  async function loadHero(id) {
    const [body,arms]=await Promise.all([load(id),armModel(id)?load(armModel(id)):null]);
    return {body,arms};
  }
  const [body,hands,arsenal,initialAsset,bombAsset]=await Promise.all([load('WeaponDriver'),load('Hands'),load('Arsenal'),loadHero(hero),load('Case')]);
  const localLibrary=await goldsmithLibrary(loader,arsenal.scene);
  const finishes=new Set(Object.keys(localLibrary.skins??{}).filter(id=>{
    const model=localLibrary.skins[id];
    return model.userData.gripProfile==='firecracker' || model.userData.gripProfile==='cherry-blossom' ||
      model.getObjectByName('Signal') || model.getObjectByName('LunaStars') || model.getObjectByName('SolRays');
  }));
  const effects=finishes.size?rewindPreview():null;
  const inspect=rewindInspect(hands.scene);
  const customBlade=localLibrary.skins?.dagger;
  const axe=customBlade?.name==='Hatchet',fan=customBlade?.name==='WarFan';
  const blade=hands.scene.getObjectByName('Dagger');
  if(customBlade) {
    for(const rig of [body.scene,hands.scene]) fitWeapon(rig,'dagger',localLibrary);
    $('#knife').textContent=fan?'3 Quạt':axe?'3 Rìu':'3 Keris';
  }
  const model=cloneRig(body.scene),step=createLocomotion(model);
  let duck=0;
  const reaction=createReaction(model,body.animations), sparks=createSparks(scene);
  let framedImpact=false, previewTime=0, falling=false;
  const fpCamera=new T.PerspectiveCamera(60,1,.02,80);
  hands.scene.visible=false;
  scene.add(hands.scene);
  const lift=new T.Group();lift.add(model);
  scene.add(lift,new T.HemisphereLight(0xf6fbff,0xbecae4,1.6));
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
  const focus=new T.Vector3(0,.92,-.1),subject=new T.Vector3();
  const orbit=new T.Spherical();
  let team=0,close=false;
  const composite=createSmokePass(renderer),outline=enemyMask(!!composite);
  const backdrop=new T.Color(0x263c49);
  const sfx=studioAudio();
  window.addEventListener('pointerdown',sfx.unlock);
  window.addEventListener('keydown',sfx.unlock);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sfx.clear();});
  let outfit;
  const projectMap=weatherMap(canvas,hands.scene,fpCamera);
  const stage=skillStage(scene,model,hands.scene,hands.animations,o=>studioEcho(body,outfit,o));
  const service=[model,hands.scene].map(rig=>bindCase(rig,new T.Group()));
  const terminal=makeDefuser(),bomb=bombAsset.scene,socket=new T.Vector3();
  scene.add(bomb);bomb.visible=false;
  const variant=$('#variant'),equipped={1:'ak',2:'usp'};
  const assets=new Map([[hero,Promise.resolve(initialAsset)]]);
  let request=0;
  function updateRigLink() {
    $('#file').href=modelURL(first?(armModel(hero)||'Hands'):hero);
    $('#file').download=(first?armModel(hero):hero)+'.glb';
    $('#file').hidden=false;
  }
  function showHero({body:asset,arms}) {
    demonstration?.dispose();demonstration=null;
    stage.clear();sfx.clear();outfit=asset;
    mixers.forEach(m=>m.stopAllAction());
    reaction.reset();
    dress(model,asset,hero);
    showSkeleton();
    sleeves(hands.scene,hero,arms);
    if(hero==='Speare') stage.setDashArms(arms);
    rim.material.color.set(agents[hero].color);
    profile();
    updatePanel();
    $('#load').hidden=true;
  }
  $('#roster').onclick=async e=>{
    const id=e.target.closest('button')?.dataset.hero;
    if(!id || id===hero && $('#load').hidden) return;
    player.stop();
    const n=++request;
    $('#load').hidden=false;
    $('#load').textContent='Đang tải '+label(id)+'…';
    if(!assets.has(id)) assets.set(id,loadHero(id));
    let asset;
    try {asset=await assets.get(id);}
    catch(error) {
      assets.delete(id);
      if(n===request) $('#load').textContent=error.message;
      return;
    }
    if(n!==request) return;
    hero=id;showHero(asset);
  };
  variant.onchange=()=>{
    equipped[slot]=variant.value;
    updatePanel();
  };
  function frameHands() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const centered=current==='Inspect'||action?.kind==='warden' || current==='Defuse' || action && ['pressure','coldSmoke','mistJet','cyclone','sandwall','sandstorm','quicksand','sandorb','warp','tether','smoke','barrage','laser','echo','lock'].includes(action.kind);
    // Keep both hands in frame even in a narrow character studio.
    // The side-mounted canister and gate extend further than the discs.
    const knife=!action && slot===3 && current!=='Defuse';
    const single=action?.kind==='warden' && (action.key==='C'||action.key==='E');
    const mp5=current==='Inspect' && equipped[slot]==='mp5';
    const orrery=current==='Inspect' && slot===1 && effects?.orrery;
    const span=orrery?1.72:mp5?1.76:knife?(axe?1.45:1.22):single?1.32:0;
    fpCamera.zoom=span && h && w?Math.min(1,w/(span*h)):1;
    const shift=action?.perform?1-T.MathUtils.smoothstep(action.time,0,.38):1;
    fpCamera.setViewOffset(w,h,mp5?w*.066:h*(knife||centered?0:.19*shift),0,w,h);
  }
  new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);
    camera.aspect=fpCamera.aspect=w/h;
    // Center the right-hand grip in the narrower studio viewport.
    fpCamera.fov=60;
    frameHands();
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
  function resetView(){
    close=false;
    focus.set(0,falling?.66:impact?1.07:.92,falling?0:-.1);
    orbit.set(falling?5.05:impact?4.08:3.68,falling?.94:1.42,2.57);
    $('#zoom').textContent='Cận cảnh tay';
  }
  $('#resetView').onclick=resetView;
  $('#zoom').onclick=()=>{
    if(close) return resetView();
    close=true;
    focus.set(0,1.36,-.36);
    orbit.set(1.64,1.32,-1.88);
    $('#zoom').textContent='Xem toàn thân';
  };
  $('#bones').onchange=e=>bones.visible=e.target.checked;
  $('#team').onchange=e=>team=Number(e.target.checked);
  const clips={
    Defuse:'Gỡ bom',HitHead:'Đầu', HitBody:'Thân', HitLegL:'Chân trái', HitLegR:'Chân phải',
    DeathFront:'Từ trước', DeathBack:'Từ sau', DeathLeft:'Từ trái', DeathRight:'Từ phải',
    AKHold:'Cầm AK-47', AKDraw:'Rút súng', AKFire:'Bắn', AKReload:'Thay băng',
    Inspect:'Xem súng · '+keyLabel('KeyY'), Hold:'Cầm súng', Draw:'Rút súng', Fire:'Bóp cò', Reload:'Thay băng',
    KnifeHold:fan?'Cầm quạt':axe?'Cầm rìu':'Cầm dao', KnifeDraw:fan?'Rút quạt':axe?'Rút rìu':'Rút dao',
    Slash:'Chém nhẹ', Stab:fan?'Chém mạnh':axe?'Bổ mạnh':'Đâm mạnh'
  };
  const mixers=[body,hands].map(asset=>new T.AnimationMixer(asset.scene));
  let demonstration,active,mixer,first=false,slot=1,current=previewDefuse?'Defuse':'AKHold',rest=0;
  let section=impact?'impact':previewDefuse?'weapons':'skills',key='Q',perform=false,action,paused=false,age=0,posePending=false;
  const installed={};
  const particles={};
  function play(run) {
    paused=!run;
    $('#pause').textContent=paused?'Tiếp tục':'Tạm dừng';
  }
  let slashSide=-1;
  function canInspect() {
    return first && section==='weapons' && (slot===3?fan:finishes.has(equipped[slot]));
  }
  function select(name,replay=false) {
    posePending=true;
    if(customBlade && name==='Slash' && replay) slashSide*=-1;
    for(const binding of service) binding.show(false);
    terminal.hide();bomb.visible=false;
    if(current==='Defuse' && name!=='Defuse') resetView();
    demonstration?.dispose();demonstration=null;
    stage.clear();sfx.clear();
    brass.clear();sparks.clear();reaction.reset();
    for(const effect of Object.values(particles)) effect?.sample(null,0);
    mixers.forEach(m=>m.stopAllAction());
    duck=age=rest=previewTime=0;
    step(0,0);lift.position.set(0,0,0);lift.quaternion.identity();
    model.visible=!first;
    hands.scene.visible=first;
    hands.scene.position.set(0,0,0);hands.scene.rotation.set(0,0,0);
    current=name;
    action=section==='skills'?(hero==='Warden'?wardenTake(key,perform):rehearsal(hero,key,perform)):null;
    base.visible=rim.visible=!first&&!action;
    if(action?.kind==='warden') demonstration=wardenStage(scene,model,hands.scene,first,action);
    if(first) frameHands();
    const death=name.startsWith('Death');
    if(death!==falling || impact!==framedImpact) {
      framedImpact=impact;falling=death;
      resetView();
      base.scale.x=base.scale.z=rim.scale.x=rim.scale.z=death?1.84:1;
    }
    if(name==='Defuse') {
      active=null;
      service[Number(first)].show(true);
      if(!first) {
        resetView();focus.set(0,.72,-.32);orbit.set(2.97,.54,1.91);
      }
      for(const b of document.querySelectorAll('[data-clip]')) pressed(b,b.dataset.clip===name);
      play(true);
      return;
    }
    const useSlot=action?2:impact?1:slot;
    const id=action?'usp':equipped[useSlot];
    if(finishes.has(id)) {
      effects.weaponId=id;effects.slot=useSlot;effects.firstPerson=first;
      effects.blossom=id==='usp' && localLibrary.skins[id].userData.gripProfile==='cherry-blossom';
      effects.firecracker=id==='acr' && localLibrary.skins[id].userData.gripProfile==='firecracker';
      if(first && effects.orrery && name==='Inspect' && replay) effects.onInspect();
    }
    if(id && installed[useSlot]!==id) {
      for(const rig of [model,hands.scene]) fitWeapon(rig,id,localLibrary,effects?.orrery??effects?.rewind);
      if(useSlot!==3) {
        particles[useSlot]?.dispose();
        const attach=id==='acr' && effects?.firecracker?firecrackerEffects:
          id==='usp' && effects?.blossom?blossomEffects:null;
        particles[useSlot]=attach?.(hands.scene);
      }
      installed[useSlot]=id;
    }
    mixer=mixers[Number(first)];
    const hold=useSlot===1?'AKHold':useSlot===3?'KnifeHold':'Hold';
    const pose=action||impact||section==='movement'||name==='Inspect'?hold:name;
    const clip=weaponAnimation((first?hands:body).animations,pose,id);
    active=clip && mixer.clipAction(clip);
    if(active) {
      if(!pose.endsWith('Hold')) {
        active.setLoop(T.LoopOnce,1);
        active.clampWhenFinished=true;
      }
      active.timeScale=actionRate(pose,id);
      active.reset().play();
      if(first && customBlade && useSlot===3) {
        mixer.update(0);
        viewMelee(blade,pose,0,slashSide);
      }
    }
    for(const b of document.querySelectorAll('[data-clip]')) pressed(b,b.dataset.clip===name);
    play(true);
  }
  function updatePanel() {
    impact=section==='impact';
    if(impact) first=false;
    const skill=section==='skills',gear=section==='weapons'||section==='movement';
    linkView();
    for(const b of $('#categories').children) pressed(b,b.id===section);
    $('#skillPanel').hidden=!skill;
    $('#gunPanel').hidden=!gear;
    $('#codaLab').hidden=hero!=='Coda';
    $('#first').disabled=impact;
    variant.hidden=slot===3;
    if(gear && slot!==3) {
      variant.replaceChildren(...Object.values(guns).filter(g=>g.slot===slot).map(g=>new Option(g.name,g.id)));
      variant.value=equipped[slot];
    }
    $('#ak').textContent='1 '+(equipped[1]==='acr'?'ACR':guns[equipped[1]].name);
    $('#usp').textContent='2 '+({usp:'USP',p228:'P228',bm93r:'B.M93R',deagle:'D. Eagle'})[equipped[2]];
    $('#zoom').hidden=impact||first;
    $('#resetView').hidden=first;
    $('#hint').hidden=first;
    model.visible=base.visible=rim.visible=!first;
    bones.visible=!first && $('#bones').checked;
    $('#bones').parentElement.hidden=$('#team').parentElement.hidden=first;
    updateRigLink();
    pressed($('#first'),first);pressed($('#third'),!first);
    for(const [i,b] of [...$('.weapons').children].entries()) pressed(b,slot===i+1);
    $('.clips').replaceChildren();
    if(skill) {
      const info=skillIntro(hero,key);
      $('#abilities').replaceChildren(...keys.map(k=>{
        const b=document.createElement('button');
        b.innerHTML=skillIcon(hero,k)+k;b.title=agents[hero][k].name;
        b.setAttribute('aria-label',k+' · '+b.title);b.dataset.key=k;
        pressed(b,key===k);b.onclick=()=>chooseSkill(k);
        return b;
      }));
      $('#skillTitle').textContent=info.name;
      $('#desc').textContent=info.text;
      $('#equip').textContent=canEquip(hero,key)?'Cầm':'Sẵn sàng';
      pressed($('#equip'),!perform);pressed($('#cast'),perform);
      select(key);
      return;
    }
    const names=impact?['HitHead','HitBody','HitLegL','HitLegR','DeathFront','DeathBack','DeathLeft','DeathRight']:
      section==='movement'?Object.keys(moves):slot===1?['AKHold','AKDraw','AKFire','AKReload']:
      slot===3?['KnifeHold','KnifeDraw','Slash','Stab']:['Hold','Draw','Fire','Reload'];
    if(canInspect()) names.push('Inspect');
    if(section==='weapons') names.push('Defuse');
    for(const name of names) {
      if(name==='DeathFront') {
        const label=document.createElement('small');label.textContent='Bị hạ · Hướng đạn đến';$('.clips').append(label);
      }
      const b=document.createElement('button');
      b.dataset.clip=name;
      b.textContent=name==='Inspect' && slot===3?'Xem quạt · '+keyLabel('KeyY'):
        moves[name]?.[0]||(name==='AKHold'?'Cầm súng':clips[name]);
      b.onclick=()=>select(name,true);
      $('.clips').append(b);
    }
    select(names.includes(current)?current:names[0]);
  }
  function chooseSkill(k) {
    perform=section==='skills' && key===k && !perform;
    section='skills';key=k;updatePanel();
  }
  for(const b of $('#categories').children) b.onclick=()=>{section=b.id;updatePanel();};
  $('#first').onclick=()=>{first=true;updatePanel();};
  $('#third').onclick=()=>{first=false;updatePanel();};
  $('#equip').onclick=()=>{perform=false;updatePanel();};
  $('#cast').onclick=()=>{perform=true;updatePanel();};
  $('#pause').onclick=()=>play(paused);
  $('#again').onclick=()=>select(current,true);
  function changeSlot(n){
    if(section!=='movement') section='weapons';
    slot=n;updatePanel();
  }
  for(const [i,b] of [...$('.weapons').children].entries()) b.onclick=()=>changeSlot(i+1);
  window.onkeydown=e=>{
    if(voices||e.repeat||e.altKey||e.ctrlKey||e.metaKey||splash.open||e.target.tagName==='SELECT') return;
    if(actionCode(e.code)==='KeyY' && canInspect()) return select('Inspect',true);
    if(['Digit1','Digit2','Digit3'].includes(e.code)) changeSlot(Number(e.code.at(-1)));
    if(keys.includes(e.key.toUpperCase())) chooseSkill(e.key.toUpperCase());
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onmousedown=e=>{
    if(voices||!first) return;
    if(section==='skills') {perform=e.button!==2;updatePanel();return;}
    if(section!=='weapons') return;
    if(slot===3) select(e.button===2?'Stab':'Slash',true);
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
  resetView();
  showHero(initialAsset);
  const clock=new T.Clock();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(.1,clock.getDelta());
    const stepTime=dt*Number($('#speed').value);
    const running=!paused && !splash.open && !document.hidden && !voices;
    // A direct voice-tab visit still needs one dressed pose for the new hero.
    const sample=running || posePending;
    const seconds=!running?0:demonstration?sfx.elapsed(action,stepTime):stepTime;
    if(sample) {
      posePending=false;
      age+=seconds;
      hands.scene.position.set(0,0,0);hands.scene.rotation.set(0,0,0);
      if(action) {
        if(action.advance(seconds)) select(key);
        if(demonstration || action.gesture && !action.gesture.lowering && !action.finished) {
          if(active) {mixer.stopAllAction();active=null;}
        } else mixer.update(seconds);
        if(demonstration)demonstration.update(seconds);
        else {
          stage.show(action,hero,first,seconds,lift);
          if(first && action.time>=0 && fpCamera.view?.offsetX)frameHands();
        }
      } else if(current==='Defuse') {
        const t=age%(defuseTime+.6);
        duck=T.MathUtils.smoothstep(t,0,.32);
        step(seconds,0,duck);
        const native=model.userData.deform;
        native.travel(seconds,0,duck);
        model.getObjectByName('Chest').rotation.x=-.58*duck;
        native.pose(seconds,{slot:4},duck,0,null,0);
        service[Number(first)].defuse(terminal,t,Math.min(t,defuseTime));
        bomb.visible=true;
        bomb.position.set(first?.27:.17,first?-.035:.055,first?-1.32:-.81);
        bomb.rotation.x=first?.87:0;
        bomb.localToWorld(socket.set(.14,.135,.08));
        terminal.connect(scene,socket);
      } else {
        const movement=moves[current],speed=movement?.[1]||0,dir=movement?.[2];
        if(impact) preview(seconds);
        else {
          const before=active?.time;
          mixer.update(seconds);
          if(first && active) particles[slot]?.sample(current,active.time);
          if(effects && finishes.has(equipped[slot]) && !voices && !document.hidden) {
            // First-person pistols use the bind pose for Hold and have no active clip.
            if((effects.firecracker || effects.blossom) && current==='Inspect' && canInspect()) {
              const phase=age%(inspectionLength(equipped[slot])+.6);
              effects.onInspect(phase-seconds,phase);
            }
            if(active && current.endsWith('Fire') && before===0 && active.time>0) effects.onInterval(current,-1,0);
            if(active && (current.endsWith('Reload') || (effects.blossom && current==='Draw') ||
                (equipped[slot]==='m700' && (current==='AKFire' || current==='AKDraw'))))
              effects.onInterval(current,before,active.time);
          }
          brass.update(seconds);
          if(active && (current==='Fire'||current==='AKFire')) {
            const id=equipped[slot],at=id==='m700'?boltEjection:.01;
            if(before<at && active.time>=at) brass.emit(first?hands.scene:model,id);
          }
          if(active&&!active.isRunning() && (rest+=seconds)>.6) {
            if(customBlade && current==='Slash') slashSide*=-1;
            active.reset().play();rest=0;
          }
        }
        const low=current==='Crouch'||current==='CrouchWalk';
        duck=T.MathUtils.damp(duck,Number(low),12,seconds);
        const t=T.MathUtils.clamp((age%1.75-.17)/.7,0,1);
        const height=current==='Jump'?4*t*(1-t):0;
        lift.position.y=height*.48;
        step(seconds,speed,duck,dir);
        const native=model.userData.deform;
        native.travel(seconds,speed,duck,dir);
        const held=impact?1:slot;
        if(first && customBlade && held===3) viewMelee(blade,movement||current==='Inspect'?'KnifeHold':current,active?.time??0,slashSide);
        native.pose(seconds,{slot:held,slashSide,active:impact||movement||current==='Inspect'?null:current,
          weaponId:equipped[held],time:active?.time??0},duck,height);
        if(first && movement) {
          native.viewSway(hands.scene,speed/6.35);
          hands.scene.position.y-=duck*.032+height*.035;
          hands.scene.rotation.z=(dir?.x||0)*.035;
        }
      }
    }
    projectMap(action,first);
    sfx.update(action,Number($('#speed').value),!running,team&&!first);
    camera.position.setFromSpherical(orbit);
    if(camera.aspect<.72 && !close) camera.position.multiplyScalar(Math.min(1.8,.72/camera.aspect));
    subject.copy(focus).add(lift.position);
    camera.position.add(subject);
    camera.lookAt(subject);
    if(action && !first && !close) (demonstration??stage).follow(camera,subject);
    if(action && !demonstration && sample)stage.draw(first?fpCamera:camera,seconds);
    reaction.apply();
    if(team && !first && !falling) outline.add(model);
    alloyCoat(hands.scene,first && action?.perform && action.kind==='armor'?Math.max(0,duration.armor-action.age):0,true);
    const recalling=action?.kind==='anchor' && action.age>=recallAt;
    const restore=first && hero==='Myth' && action?.perform && action.age<mythTimes[action.kind]?showMythHands(hands.scene,action):
      first && action?.perform && action.kind==='armor' && action.age<alloyTime?showAlloyHands(hands.scene,action.age):
      first && hero==='Vitra' && action?.perform?showVitraHands(hands.scene,action.kind,recalling?action.age-recallAt:action.age,recalling):
      first && action?.perform && action.kind==='calm'?showCalm(hands.scene,action.age):null;
    const inspected=slot===3?'dagger':equipped[slot];
    const grip=current==='Inspect' && canInspect()?
      inspect.pose(age%(inspectionLength(inspected)+.6),inspected,active?.time):null;
    try {
      if(composite && outline.enabled) {
        scene.background=backdrop;
        composite(scene,camera,[],0,true);
      } else renderer.render(scene,first?fpCamera:camera);
    } finally {
      grip?.();restore?.();
      scene.background=null;
      outline.restore();
    }
    reaction.restore();
  });
} catch(error) {
  console.error(error);
  $('#load').hidden=false;
  $('#load').textContent='Không thể hiển thị nhân vật. Hãy kiểm tra WebGL và tải lại trang.';
}
