import {prepareMapRays} from '../../maps/static-raycast.js';
import {detachInactiveArms} from '../../agents/arm-retarget.js';
import {releaseRoots} from '../../core/match-cleanup.js';
import {frameSteps} from '../../core/frame-steps.js';
import {weaponVisibility} from '../../core/weapon-visibility.js';
import {prepareContacts,prepareGraphics} from '../../core/prepare-graphics.js';
import {rewindInspect} from '../../weapons/rewind-inspect.js';
import {goldsmithLibrary} from '../../weapons/goldsmith.js';
import {createCasings} from '../../weapons/casings.js';
import {strideCycle,swayStrength,swayWeapon} from '../../agents/locomotion.js';
import {createWeaponPanel,showClock,write} from '../../ui/hud.js';
import {createRadar} from '../../ui/radar.js';
import {Recoil} from '../../weapons/recoil.js';
import {createScope} from '../../ui/scope.js';
import {bindArsenal} from '../../weapons/armory-models.js';
import {createShop} from '../../ui/shop.js';
import {createMarks} from '../../effects/surface-marks.js';
import {gait,moveAgent,footsteps,jump,advanceJump} from '../../core/movement.js';
import {createWeaponAudio} from '../../audio/weapon-audio.js';
import {createSettings} from '../../ui/settings.js';
import {actionCode,keyLabel} from '../../core/controls.js';
import {captureGameShortcuts} from '../../core/game-keyboard.js';
import {fireGun,advanceWeapon,reload} from '../../weapons/inventory.js';
import {freshGun,currentGun,guns,damageAt} from '../../weapons/loadout.js';
import {loadModel,armModel} from '../../core/game-assets.js';
import * as T from 'three';
import {GLTFLoader} from '../../../vendor/GLTFLoader.js';
import {createHandMotion,knifeDamage} from '../../agents/hand-motion.js';
import {createArena,distance,feet} from '../../maps/arena.js';
import {agents,keys as skillKeys,startKit,rate} from '../../agents/agents.js';
import {agentRoster} from '../../core/agent-access.js';
import {readCareer} from '../../core/career-account.js';
import {agentIcon} from '../../ui/avatars.js';
import {dress,sleeves} from '../../agents/uniforms.js';
import {createScout} from '../../agents/scout.js';
import {hasRemoteView,remoteOperator} from '../../agents/remote-operator.js';
import {createSkills} from '../../agents/skills.js';
import {casting,remoteView} from '../../agents/casting.js';
import {skillView} from '../../effects/skill-view.js';
import {createSmokePass} from '../../effects/smoke.js';
import {thermalPass,concussionPass} from '../../core/vision.js';
import {limitedSight,viewKit} from '../../effects/remote-effects.js';
import {sand} from '../../effects/sand.js';
import {handsBusy} from '../../agents/hand-actions.js';
import {showCalm} from '../../agents/amore/amore-motion.js';
import {alloyCoat} from '../../effects/alloy-view.js';
import {alloyAge} from '../../agents/bastion/bastion-motion.js';
import {showAlloyHands,showMythHands,showVitraHands} from '../pvp/case-motion.js';
import {updateGloves} from '../../agents/myth/myth-motion.js';
import {duration} from '../../effects/status-effects.js';
import {createRange} from '../../maps/range-map.js';
import {equipPractice,measureHit,targetDrill} from './range-rules.js';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),dialog=$('menu'),button=dialog.querySelector('button');
const hud=$('hud'),dot=$('dot'),picker=$('agents');
const weaponDraw=weaponVisibility();
const world=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.025,125);
const view=new T.Scene(),viewCamera=new T.PerspectiveCamera(60,1,.02,3);
world.matrixAutoUpdate=false;
let sunShadow;
const loader=new GLTFLoader(),keys=new Set(),ray=new T.Raycaster();
const scope=createScope(camera,canvas),recoil=new Recoil(),brass=createCasings(view,16);
const showWeapon=createWeaponPanel($('score'));
const player={team:0,slot:0,model:{scene:new T.Group()},guns:{1:freshGun('ak'),2:freshGun('usp')}};
player.model.scene.visible=false;
const operator=remoteOperator(world,player);
const roster=[player];
let renderer,hands,inspect,motion,marks,architecture,arena,targets,dummies,enemies,drill,radar;
let skills,visual,caster,smoke,thermal,concussion,library;
const audio=createWeaponAudio(dialog,camera,kind=>radar?.emit(kind),player,
  source=>skills?.separated(camera.position,source));
const settings=createSettings({audio,menu:dialog,reticle:dot});
let state='ready',held=false,dragged=false,previous=0,clickToAim=false;
let yaw=0,pitch=0,step=0,bob=0,toastTime=0,reportTime=0;
const models=new Map();
function asset(name) {
  if(!models.has(name)) models.set(name,loadModel(loader,renderer,name).catch(err=>{
    models.delete(name);throw err;
  }));
  return models.get(name);
}
function notify(text) {
  $('toast').textContent=text;toastTime=2.4;
}
function hints() {
  $('hints').innerHTML=[['KeyV','Đổi đặc vụ'],['KeyB','Đổi súng'],['Digit4',drill.remaining?'Dừng thử thách':'Thử thách 5 bia'],['KeyG','Đặt lại sân']]
    .map(([code,label])=>'<span><kbd>'+keyLabel(code)+'</kbd> '+label+'</span>').join('');
}
function reset(hero,arms) {
  caster.cancel();skills.clear();visual.clear();drill.reset();
  sunShadow.needsUpdate=true;
  brass.clear();radar.clear();marks.clear();recoil.reset();
  yaw=step=bob=toastTime=reportTime=0;pitch=-.065;
  $('toast').textContent='';$('report').hidden=true;
  Object.assign(player,{x:0,z:10,lookYaw:0,lookPitch:0,hp:100,armor:0,shield:0,ground:0,duck:0,duckTime:0,
    height:0,rise:0,stride:0,cooldown:0,bolt:0,remote:null});
  equipPractice(player,hero);
  for(const p of dummies) {
    startKit(p,true,false);
    [p.x,p.z]=p.home;
    p.flash=p.recent=p.total=p.height=p.rise=0;
    p.group.position.set(p.x,0,p.z);
    if(p.label) p.label.position.set(p.x,2.13,p.z);
    p.group.updateMatrixWorld(true);
  }
  for(const slot of [1,2]) player.guns[slot]=freshGun(player.guns[slot].id);
  motion.reset();
  if(arms) sleeves(hands,hero,arms);
  motion.equip(1,true);
  $('avatar').src=agentIcon(hero);
  $('agentName').textContent=agents[hero].label||hero;
  syncCamera();hints();
}
function syncCamera() {
  scope.update(state==='play' && !caster.active && !player.remote && !handsBusy(player) &&
    currentGun(player)?.id==='m700' && !motion.busy,player.bolt && motion.time>0);
  player.lookYaw=yaw;player.lookPitch=pitch;
  if(player.remote) {remoteView(player.remote,camera);return;}
  camera.position.set(player.x,feet(player)+1.63-.44*player.duck,player.z);
  camera.rotation.set(pitch+recoil.pitch,yaw+recoil.yaw,0,'YXZ');camera.updateMatrixWorld();
}
function updateHUD(dt) {
  const preview=visual.update(skills,player,camera,dt,caster.active,player.remote,false);
  radar.draw(player,roster,yaw,null,false,[],skills.objects,skills.pings,skills.blasts,undefined,preview,dt);
  showWeapon(player,!!(caster.active||player.remote));
  dot.style.opacity=state==='play'&&!scope.active&&!caster.active?.map?'1':'0';
  $('challenge').toggleAttribute('hidden',!drill.remaining);
  if(drill.remaining) {
    showClock(Math.ceil(drill.remaining),false);
    write($('targets'),drill.hits+' / '+targets.length+' bia');
    write($('hits'),'●'.repeat(drill.hits)+'○'.repeat(targets.length-drill.hits));
  }
}
function report(dummy,value,zone,meters) {
  const dealt=measureHit(dummy,value);
  $('damageNumber').textContent=dealt;
  $('impact').textContent=zone+' · '+meters.toFixed(1)+' m';
  $('combo').textContent='Tổng  '+Math.round(dummy.total*100)/100;
  $('report').hidden=false;reportTime=3;
}
function skillDamage(target,source,value,key) {
  if(target===player) return;
  if(enemies.includes(target)) report(target,value,agents[source.hero]?.[key]?.name||'Kỹ năng',distance(source,target));
}
const zones={head:'Đầu',body:'Thân',legs:'Chân'};
function checkHit(range,kind,gun,strike) {
  syncCamera();ray.setFromCamera(new T.Vector2(),camera);
  if(gun) recoil.fire(gun.id,scope.active,ray.ray.direction,camera.quaternion,Math.random,player.kit);
  const limit=Math.min(range,skills.barrierDistance(ray.ray.origin,ray.ray.direction));
  const hit=ray.intersectObjects([architecture,...targets.filter(t=>t.visible),...enemies.map(p=>p.group)],true)[0];
  const device=skills.intersect(ray.ray,Math.min(limit,hit?.distance??Infinity));
  if(device) {
    if(gun) skills.hitObject(device.o,damageAt(gun,device.d).body,player.team);
    return;
  }
  if(!hit || hit.distance>limit) return;
  const {target,dummy,zone}=hit.object.userData;
  if(target) {
    const result=drill.hit(target);
    if(result) {notify(result);hints();}
  } else if(dummy) {
    report(dummy,gun?damageAt(gun,hit.distance)[zone]:knifeDamage(strike,player,dummy,dummy.group.rotation.y),zones[zone],hit.distance);
  } else {
    marks.place(hit,kind,camera,motion);
    if(strike) audio.play('cut',3);
  }
}
function shoot(heavy=false,repeat=false) {
  if(state!=='play'||player.remote||caster.active||handsBusy(player)||player.kit.channel||player.kit.dash) return;
  if(motion.slot===3){motion.attack(heavy);return;}
  if(heavy||!fireGun(player,repeat))return;
  checkHit(Infinity,motion.slot,currentGun(player));
}
function aim(x,y) {
  if(player.kit.channel) return;
  if(scope.active){x*=.25;y*=.25;}
  yaw-=x*.0022;pitch=T.MathUtils.clamp(pitch-y*.0022,-1.35,1.35);
}
const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
function tick(dt) {
  marks.update(dt);
  if(toastTime>0 && (toastTime-=dt)<=0) $('toast').textContent='';
  if(reportTime>0 && (reportTime-=dt)<=0) $('report').hidden=true;
  const result=drill.tick(dt);
  if(result) {notify(result);hints();}
  skills.tick(dt,false);
  const x=player.x,z=player.z;
  const dx=axis('KeyD','KeyA'),dz=axis('KeyS','KeyW');
  advanceJump(player,dt,audio);arena.separate(player);
  const speed=gait(player,keys,dt);
  if(player.remote?.kind==='drone') skills.drive(player.remote,dt,dx,dz);
  moveAgent(player,arena,dx*Math.cos(yaw)+dz*Math.sin(yaw),dz*Math.cos(yaw)-dx*Math.sin(yaw),speed,dt);
  const ax=axis('ArrowRight','ArrowLeft')*dt*700,ay=axis('ArrowDown','ArrowUp')*dt*700;
  if((ax||ay) && !caster.active?.map && !caster.turn(ax,ay)) aim(ax,ay);
  const travel=Math.hypot(player.x-x,player.z-z);
  bob=swayStrength(bob,player.height?0:travel/dt,player.duck,dt);
  if(!player.height) step+=2*Math.PI*travel/strideCycle(travel/dt,player.duck);
  footsteps(player,travel,!player.height && speed>3,audio);
  player.cooldown=Math.max(0,player.cooldown)-dt*rate(player);
  motion.boltRate=rate(player);
  recoil.advance(dt,player.height?6.6:travel/dt);
  brass.update(dt);
  const strike=caster.active?null:advanceWeapon(player,dt);
  caster.update(dt,yaw,pitch);
  if(strike) checkHit(strike.range,strike.kind,null,strike);
  if(held && currentGun(player)?.mode==='auto') shoot(false,true);
  inspect.advance(motion,dt,scope.active || caster.active || player.remote || handsBusy(player) || player.kit.stun || player.kit.channel || player.kit.dash);
  for(const item of Object.values(player.guns)) item.reserve=guns[item.id].reserve;
  for(const p of dummies) {
    p.recent-=dt;p.flash-=dt;
    const pos=p.group.position,y=feet(p);
    if(pos.x===p.x&&pos.y===y&&pos.z===p.z)continue;
    sunShadow.needsUpdate=true;
    pos.set(p.x,y,p.z);
    if(p.label) p.label.position.set(p.x,feet(p)+2.13,p.z);
    p.group.updateMatrixWorld(true);
  }
}
function render(dt) {
  const k=player.kit,effects=viewKit(player),limit=limitedSight(player)?sand.sight:0;
  renderer.clear();
  let depth;
  if(smoke) depth=smoke(world,camera,skills.objects,limit,false,player.team,!!(effects.cyclone||effects.mistSight));
  else renderer.render(world,camera);
  thermal(player,false,limit,depth,skills.separated);
  audio.hearing(effects.deaf,effects.jammed,limit>0,effects.cyclone);
  if(!scope.active && !player.remote && state!=='ready') {
    renderer.clearDepth();
    updateGloves(hands,k,dt);alloyCoat(hands,player.hero==='Bastion'?k.armor:0,true);
    const restore=k.mythGesture?showMythHands(hands,k.mythGesture):
      player.hero==='Amore'?showCalm(hands,duration.calm-k.calm):
      player.hero==='Vitra' && k.lightKey?showVitraHands(hands,k.lightKey==='Q'?'reflect':'anchor',k.lightAge,k.lightRecall):
      handsBusy(player)?showAlloyHands(hands,alloyAge(k)):null;
    const grip=inspect.show();
    weaponDraw.hide(hands);
    try {renderer.render(view,viewCamera);} finally {weaponDraw.restore();grip?.();restore?.();}
  }
  if(effects.stun) concussion(effects.stun);
}
function frame(now) {
  requestAnimationFrame(frame);
  if(state!=='play' && (state!=='ready' || previous)) return;
  const dt=state==='play'?Math.min(.5,Math.max(0,(now-previous)/1000)):0;
  previous=now;
  if(!dt && state!=='ready') return;
  const steps=frameSteps(dt);
  for(let i=0;i<steps;i++) tick(dt/steps);
  for(const p of dummies) for(const mesh of p.group.children)
    mesh.material.emissive.setHex(p.flash>0?0x933313:0);
  swayWeapon(hands,step,bob);
  if(caster.active?.gesture.lowering) hands.position.y-=.37*caster.active.gesture.dip;
  syncCamera();operator.update(dt,caster.active);
  player.model.scene.matrixWorldAutoUpdate=player.model.scene.visible;
  updateHUD(dt);render(dt);
}
function leave(next) {
  scope.update(false);hud.hidden=true;dot.style.opacity='0';
  state=next;keys.clear();dragged=held=false;
  if(document.pointerLockElement===canvas) document.exitPointerLock();
}
function pause() {
  if(state!=='play') return;
  leave('paused');audio.pause();
  settings.open(resume,'Trường tập bắn · '+player.hero);
}
function requestAim() {
  if(!canvas.requestPointerLock) return;
  const retry=()=>{
    if(state!=='play') return;
    clickToAim=true;
    notify('Nhấp vào sân để ngắm bằng chuột');
  };
  clickToAim=false;
  try {canvas.requestPointerLock()?.catch(retry);} catch {retry();}
}
function resume() {
  audio.start();hints();
  state='play';hud.hidden=false;dialog.open=false;picker.hidden=true;previous=performance.now();
  requestAim();
}
const shop=createShop(player,{
  practice:true,close:closeShop,
  buy(id) {
    player.guns[guns[id].slot]=freshGun(id);
    motion.equip(guns[id].slot,true);
    return true;
  }
});
function closeShop() {shop.close();resume();}
button.onclick=resume;
let echoAssets;
async function choose(hero) {
  state='loading';
  $('pickStatus').textContent='Đang tải '+hero+'…';
  try {
    const [arms,driver,body]=await Promise.all([asset(armModel(hero)),
      ...((hero==='Suture'||hasRemoteView(hero))?[asset('WeaponDriver'),asset(hero)]:[])]);
    const previousArms=armModel(player.hero);
    echoAssets=hero==='Suture'?[driver,body]:null;
    await audio.prepare([],Object.values(player.guns).map(g=>g.id),[hero]);
    operator.equip(hero,driver,body);
    reset(hero,arms);
    if(previousArms!==armModel(hero)&&models.has(previousArms)){
      const previous=await models.get(previousArms);
      models.delete(previousArms);
      releaseRoots([previous.scene,...detachInactiveArms(hands)],[hands]);
    }
    resume();
  } catch(err) {
    console.error(err);state='picker';
    $('pickStatus').textContent='Chưa tải được '+hero+'. Chọn lại để thử lần nữa.';
  }
}
// Every agent can be tested here before unlocking them for matches.
for(const hero of agentRoster(readCareer()).order) {
  const item=document.createElement('button'),a=agents[hero];
  item.style.setProperty('--accent',a.color);
  item.dataset.hero=hero;
  item.innerHTML='<img alt="" src="'+agentIcon(hero)+'"><b>'+(a.label||hero)+'</b><small>'+a.role+'</small>';
  item.onclick=()=>{if(state==='picker') choose(hero);};
  $('roster').append(item);
}
$('back').onclick=()=>{if(state==='picker') resume();};
document.addEventListener('pointerlockchange',()=>{
  if(state!=='play' && document.pointerLockElement===canvas) document.exitPointerLock();
  else if(!document.pointerLockElement) pause();
});
document.addEventListener('mousemove',e=>{
  if(state!=='play') return;
  const dx=e.movementX*settings.mouseScale(),dy=e.movementY*settings.mouseScale();
  if(!caster.turn(dx,dy,e) && (document.pointerLockElement||dragged)) aim(dx,dy);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{
  if(state!=='play'||![0,2].includes(e.button))return;
  if(clickToAim) {requestAim();return;}
  if(player.remote) return;
  if(caster.active) {caster.click(e,yaw,pitch);return;}
  dragged=true;held=e.button===0;shoot(e.button===2);
};
window.onmouseup=()=>dragged=held=false;
captureGameShortcuts(()=>state);
window.onkeydown=e=>{
  const code=actionCode(e.code);
  if(!code || !['play','shop','picker'].includes(state))return;
  if(e.repeat) return;
  if(state==='shop') {if(['KeyB','Escape'].includes(code)) closeShop();return;}
  if(state==='picker') {if(['KeyV','Escape'].includes(code)) resume();return;}
  if(code==='Escape') {pause();return;}
  if(code==='KeyV') {
    leave('picker');
    for(const b of $('roster').children) b.setAttribute('aria-pressed',String(b.dataset.hero===player.hero));
    $('pickStatus').textContent='Đổi đặc vụ sẽ dọn sân và đưa bạn về vạch bắn. Vũ khí đã chọn được giữ lại.';
    picker.hidden=false;return;
  }
  if(code==='KeyG') {held=false;reset(player.hero);notify('Đã đặt lại sân');return;}
  if(code==='Digit4') {
    drill.reset(!drill.remaining);hints();
    notify(drill.remaining?'Bắn trúng cả 5 bia trong 60 giây':'Tập tự do');return;
  }
  keys.add(code);
  const k=player.kit,key=code.startsWith('Key')?code.slice(3):null;
  if(k.channel||k.dash||handsBusy(player)||k.stun && !player.remote) return;
  if(skillKeys.includes(key)) {
    held=false;scope.update(false);
    const before=caster.active;
    caster.press(key,yaw,pitch,keys);
    if(caster.active!==before && caster.active?.kind==='cyclone') audio.play('brDial');
    return;
  }
  if(player.remote) return;
  if(code==='KeyF' && skills.tetherFor(player)) {skills.pull(player);return;}
  if(caster.active && ['KeyB','Digit1','Digit2','Digit3','KeyR'].includes(code)) {
    if(caster.active.time) return;
    caster.cancel();
  }
  if(code==='KeyB') {leave('shop');shop.open();return;}
  if(code==='Space' && !caster.active?.map) jump(player,audio);
  if(['Digit1','Digit2','Digit3'].includes(code)) motion.equip(Number(code.at(-1)));
  if(code==='KeyY' && !scope.active && !caster.active) inspect.begin(motion);
  if(code==='KeyR') reload(player);
};
window.onkeyup=e=>keys.delete(actionCode(e.code));window.onblur=pause;
document.onvisibilitychange=()=>{if(document.hidden)pause();};

function createEcho(o) {
  const model=createScout(echoAssets[0]);
  dress(model.scene,echoAssets[1],'Suture');
  o.echoScene=model.scene;
  const copy={motion:model.motion,guns:{[o.slot]:{id:o.weapon,skin:o.weaponSkin}}};
  bindArsenal(copy,library,model.scene);
  model.motion.equip(o.slot,true);model.update(1,0);
  const chest=model.scene.getObjectByName('Chest');
  let fired=false;
  return {scene:model.scene,update(dt) {
    if(o.fired && !fired) {fired=true;model.motion.play(o.slot===1?'AKFire':'Fire');}
    model.update(dt,0);model.scene.rotation.y=o.yaw;chest.rotation.x=o.pitch*.7;
    model.scene.userData.deform.pose(dt,model.motion);
  }};
}
function light(scene,shadow=false) {
  scene.add(new T.HemisphereLight(0xfff8e0,0x91afb1,1.87));
  const sun=new T.DirectionalLight(0xfff1d4,2);
  sun.position.set(-18,31,12);scene.add(sun);
  if(shadow) {
    // Only the drill targets and mannequins move under this fixed light.
    sunShadow=sun.shadow;
    sunShadow.autoUpdate=false;
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-36,right:36,bottom:-36,top:36,far:90});
    sun.shadow.normalBias=.023;sun.shadow.bias=-.00015;
  }
}
try {
  renderer=new T.WebGLRenderer({canvas,antialias:true,stencil:true});renderer.autoClear=false;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled=renderer.capabilities.isWebGL2;
  renderer.shadowMap.type=T.PCFShadowMap;
  const resize=()=>{
    renderer.setSize(innerWidth,innerHeight,false);
    if(state==='ready') previous=0;
    player.aspect=camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();
  };
  resize();window.addEventListener('resize',resize);
  world.background=new T.Color(0x97cbe4);world.fog=new T.Fog(0xc0deea,27,78);
  light(world,true);light(view);
  const sounds=audio.prepare([],['ak','usp'],['Scout']);
  const [grip,arsenal,arms,driver,body]=await Promise.all(['Hands','Arsenal',armModel('Scout'),'WeaponDriver','Scout'].map(asset));
  operator.equip('Scout',driver,body);
  await document.fonts.load('800 32px "Be Vietnam"').catch(()=>{});
  const range=createRange(world);
  ({architecture,targets,dummies}=range);
  await prepareMapRays(architecture);
  ray.firstHitOnly=true;
  const {layout}=range;
  roster.push(...dummies);
  enemies=dummies.filter(p=>p.team!==player.team);
  for(const p of dummies)p.group.matrixWorldAutoUpdate=false;
  drill=targetDrill(targets,()=>{sunShadow.needsUpdate=true;});
  arena=createArena(layout,roster);radar=createRadar(layout);
  const walls=arena.boxes.map(b=>new T.Box3(new T.Vector3(b.left,b.base,b.near),new T.Vector3(b.right,b.height,b.far)));
  hands=grip.scene;view.add(hands);inspect=rewindInspect(hands);
  marks=createMarks(world,grip.animations,architecture);
  player.motion=motion=createHandMotion(grip);
  motion.primaryLocked=()=>player.kit?.disarmed;
  motion.backupSlot=()=>player.guns[2]?2:3;
  player.onEject=id=>brass.emit(hands,id);
  library=await goldsmithLibrary(loader,arsenal.scene);
  bindArsenal(player,library,hands);
  audio.bind(motion);
  smoke=createSmokePass(renderer);
  thermal=thermalPass(renderer,world,camera,enemies);concussion=concussionPass(renderer);
  visual=skillView(world,player,roster,layout,hands,viewCamera,arena,!!smoke,createEcho);
  skills=createSkills({roster,arena,layout,architecture,walls,damage:skillDamage,
    alert:(_,text)=>notify(text),fx:visual.effect,
    onCast(p,key,voiceKey) {
      if(p.hero==='Vitra' && key==='E') p.kit.lightRecall=voiceKey==='e-recast';
    },
    sound:(name,source,id)=>audio.play(name,0,source,id)});
  caster=casting(player,skills,visual,arena,hands,notify,null,grip.animations,null);
  reset('Scout',arms);world.updateMatrixWorld(true);
  await Promise.all([sounds,prepareGraphics(renderer,world,camera,view,viewCamera,smoke)]);
  prepareContacts(renderer,world,camera,enemies,smoke,thermal);
  button.disabled=false;button.textContent='Bắt đầu tập';
  requestAnimationFrame(frame);
} catch(err) {
  console.error(err);$('message').textContent='Chưa mở được sân tập. Bạn thử tải lại trang hoặc bật tăng tốc đồ họa trong trình duyệt nhé.';
}
