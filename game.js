import {goldsmithLibrary} from './goldsmith.js';
import {createCasings} from './casings.js';
import {strideCycle,swayStrength,swayWeapon} from './locomotion.js';
import {matchProfile,savedName} from './profile.js?v=names1';
import {createWeaponPanel,showClock} from './hud.js?v=glyph1';
import {createRadar} from './radar.js?v=options1';
import {Recoil} from './recoil.js';
import {createScope} from './scope.js?v=charge1';
import {bindArsenal} from './armory-models.js?v=options1';
import {createShop} from './shop.js?v=glyph1';
import {createMarks} from './surface-marks.js';
import {gait,footsteps,jump,advanceJump} from './movement.js?v=stride1';
import {createWeaponAudio} from './weapon-audio.js?v=options1';
import {createSettings} from './settings.js';
import {actionCode,keyLabel} from './controls.js';
import {fireGun,advanceWeapon,reload} from './inventory.js?v=grip2';
import {freshGun,currentGun,guns} from './loadout.js?v=options1';
import {loadModel} from './game-assets.js?v=finish4';
import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {createHandMotion} from './hand-motion.js?v=grip2';

const canvas = document.querySelector('canvas'), dialog = document.querySelector('dialog');
const button = dialog.querySelector('button'), message = document.querySelector('#message');
const practice={};
let held=false;
const showWeapon=createWeaponPanel(document.querySelector('#score'));
const hud = document.querySelector('#hud'), dot = document.querySelector('#dot');
const world = new T.Scene(), camera = new T.PerspectiveCamera(68,1,.025,80);
const view = new T.Scene(), viewCamera = new T.PerspectiveCamera(60,1,.02,3);
const loader = new GLTFLoader(), keys = new Set(), ray = new T.Raycaster();
const stations = [[-5,-7],[-2,-4],[0,-9],[3,-6],[6,-3]];
const targets = [], cases = [[-4,2],[4,-1],[-2,-6]];
const scope=createScope(camera,canvas);
const recoil=new Recoil();
const bounds=[8.1,11.25],caseSize=[2.82,1.88];
const radar=createRadar({bounds,walls:cases.map(([x,z])=>[x,z,...caseSize]),targets});
const audio=createWeaponAudio(dialog,camera,kind=>{radar.emit(kind);});
const settings=createSettings({audio,menu:dialog,reticle:dot});
const {mouseScale}=settings;
const confirmProfile=matchProfile(button);
message.textContent=message.textContent.replace('Nhấn B','Nhấn '+keyLabel('KeyB'));
let renderer, hands, motion, architecture, marks;
let state='ready', time=60, score=0, step=0, bob=0, dragged=false;
let yaw=0,pitch=0, previous=performance.now();
function light(scene) {
  scene.add(new T.HemisphereLight(0xfff8e0,0x91afb1,2.1));
  const sun = new T.DirectionalLight(0xfff1d4,2); sun.position.set(-6,12,7); scene.add(sun);
}
const brass=createCasings(view,16);
practice.onEject=id=>brass.emit(hands,id);

function reset(){
  brass.clear();
  radar.clear();
  marks.clear();
  recoil.reset();
  camera.position.set(0,1.63,9); yaw=pitch=score=bob=step=0; time=60;
  Object.assign(practice,{motion,duck:0,duckTime:0,height:0,rise:0,stride:0,cooldown:0,guns:{1:freshGun('ak'),2:freshGun('usp')}});
  motion.reset();motion.equip(1);
  targets.forEach(t=>t.visible=true); syncCamera();updateHUD();
}
function syncCamera(){
  scope.update(state==='play' && currentGun(practice)?.id==='m700' && !motion.busy,practice.bolt && motion.time>0);
  camera.rotation.set(pitch+recoil.pitch,yaw+recoil.yaw,0,'YXZ');camera.updateMatrixWorld();}
function updateHUD(){
  radar.draw(camera.position,[],yaw);
  showWeapon(practice);
  showClock(Math.ceil(time),false);
  document.querySelector('#targets').textContent=score+' / '+targets.length+' bia';
  document.querySelector('#hits').textContent='●'.repeat(score)+'○'.repeat(targets.length-score);
}
function pause(end=false){
  if(state!=='play')return;
  scope.update(false);
  hud.hidden=true;state=end?'end':'paused';keys.clear();dragged=held=false;
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  message.textContent=end?(score===5?'Trúng cả 5 bia!':'Hết giờ · '+score+'/5 bia'):'Đã tạm dừng';
  if(!end) {
    audio.pause();
    settings.open(()=>button.onclick(),'Trường tập bắn · '+score+' / '+targets.length+' bia');
    return;
  }
  button.textContent='Chơi lại';dialog.open=true;
}
function shoot(heavy=false,repeat=false){
  if(state!=='play') return;
  if(motion.slot===3){motion.attack(heavy);return;}
  if(heavy||!fireGun(practice,repeat))return;
  checkHit(Infinity,motion.slot,currentGun(practice).id);
}
function checkHit(range,kind,id){
  syncCamera();ray.setFromCamera(new T.Vector2(),camera);
  if(id) recoil.fire(id,scope.active,ray.ray.direction,camera.quaternion);
  const hit=ray.intersectObjects([architecture,...targets.filter(t=>t.visible)],true)[0];
  if(hit && hit.distance<=range){
    let node=hit.object;
    while(node&&!targets.includes(node))node=node.parent;
    if(node){node.visible=false;score++;}
    else {
      marks.place(hit,kind,camera);
      if(kind==='Slash'||kind==='Stab') audio.play('cut',3);
    }
  }
  updateHUD();if(score===5)pause(true);
}
function move(dx,dz){
  const p=camera.position;
  const clear=(x,z)=> Math.abs(x)<bounds[0]&&Math.abs(z)<bounds[1]&&cases.every(([cx,cz])=>Math.abs(cx-x)>caseSize[0]/2||Math.abs(cz-z)>caseSize[1]/2);
  if(clear(p.x+dx,p.z))p.x+=dx;
  if(clear(p.x,p.z+dz))p.z+=dz;
}
function aim(x,y){if(scope.active){x*=.25;y*=.25;}yaw-=x*.0022;pitch=T.MathUtils.clamp(pitch-y*.0022,-1.35,1.35);syncCamera();}
function frame(now){
  requestAnimationFrame(frame);
  const elapsed = Math.max(0, (now - previous) / 1000);
  const dt = Math.min(.05, elapsed);
  let movementSpeed=0;
  previous = now;
  if(state==='play'){
    time=Math.max(0,time-elapsed); if(!time)pause(true);
    let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
    const moving=Math.hypot(x,z),speed=gait(practice,keys,dt);
    const pos=camera.position,ox=pos.x,oz=pos.z;
    advanceJump(practice,Math.min(elapsed,.5),audio);
    pos.y=1.63-.44*practice.duck+practice.height;
    if(moving){const d=dt*speed/moving;move((x*Math.cos(yaw)+z*Math.sin(yaw))*d,(z*Math.cos(yaw)-x*Math.sin(yaw))*d);}
    aim((Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*dt*700,(Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')))*dt*700);
    const travel=Math.hypot(pos.x-ox,pos.z-oz);
    movementSpeed=dt?travel/dt:0;
    bob=swayStrength(bob,practice.height?0:movementSpeed,practice.duck,dt);
    if(!practice.height) step+=2*Math.PI*travel/strideCycle(movementSpeed,practice.duck);
    footsteps(practice,travel,!practice.height && speed>3,audio);
  }
  if (state === 'play' || state === 'end') {
    marks.update(elapsed);

    let left=Math.min(.5,elapsed);
    while(left>1e-8) {
      const step=Math.min(.033,left);
      practice.cooldown=Math.max(0,practice.cooldown)-step;
      recoil.advance(step,practice.height?6.6:movementSpeed);
      brass.update(step);
      const strike=advanceWeapon(practice,step);
      if(strike && state==='play') checkHit(strike.range,strike.kind);
      if(held && currentGun(practice)?.mode==='auto') shoot(false,true);
      left-=step;
    }
    updateHUD();
  }
  swayWeapon(hands,step,bob);
  syncCamera();dot.style.opacity=state==='play'&&!scope.active?'1':'0';
  renderer.clear();renderer.render(world,camera);
  if(!scope.active){renderer.clearDepth();renderer.render(view,viewCamera);}
}
const shop=createShop(practice,{
  practice:true,close:closeShop,
  buy(id) {
    const slot=guns[id].slot;
    practice.guns[slot]=freshGun(id);
    motion.equip(slot,true);
    return true;
  }
});
function closeShop() {
  shop.close();
  button.onclick();
}
button.onclick=()=>{
  if(state==='ready' && !confirmProfile()) return;
  audio.start();
  if(state==='end'||state==='ready')reset();
  state='play';hud.hidden=false;dialog.open=false;previous=performance.now();
  try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
};
document.addEventListener('pointerlockchange',()=>{
  // A lock requested on entry can arrive after B has already opened the shop.
  if((state==='shop'||state==='paused') && document.pointerLockElement===canvas) {
    document.exitPointerLock();
    return;
  }
  if(!document.pointerLockElement) pause();
});
document.addEventListener('mousemove',e=>{if(state==='play'&&(document.pointerLockElement||dragged))aim(e.movementX*mouseScale(),e.movementY*mouseScale());});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{if(e.button===0||e.button===2){dragged=true;held=e.button===0;shoot(e.button===2);}};
window.onmouseup=()=>dragged=held=false;
window.onkeydown=e=>{
  const code=actionCode(e.code);
  if(!code) return;
  if((state==='play'||state==='shop') && (code==='Escape'||code==='Tab'||e.code==='Tab'||e.code==='Space'||e.code.startsWith('Arrow'))) e.preventDefault();
  if(state==='shop' && ['KeyB','Escape'].includes(code) && !e.repeat) {
    if(code==='Escape') {shop.close();state='play';pause();}
    else closeShop();
    return;
  }
  if(state!=='play')return;
  if(code==='KeyB'&&!e.repeat) {
    scope.update(false);
    hud.hidden=true;state='shop';
    keys.clear();
    dragged=held=false;
    if(document.pointerLockElement===canvas) document.exitPointerLock();
    shop.open();
    return;
  }
  keys.add(code);
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))e.preventDefault();
  if(code==='Escape')pause();
  if(code==='Space'&&!e.repeat)jump(practice,audio);
  if (['Digit1','Digit2','Digit3'].includes(code)) motion.equip(Number(code.at(-1)));
  if(code==='KeyR') reload(practice);
};
window.onkeyup=e=>keys.delete(actionCode(e.code));window.onblur=()=>pause();
document.onvisibilitychange=()=>{if(document.hidden)pause();};
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.autoClear=false;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=viewCamera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();};
  resize();window.addEventListener('resize',resize);
  world.background=new T.Color(0xb5d5d1);light(world);light(view);
  const assets=await Promise.all(['Arena','Beacon','Hands','Arsenal'].map(n=>loadModel(loader,renderer,n)));
  architecture=assets[0].scene;world.add(architecture);
  for(const [x,z] of stations){const t=assets[1].scene.clone();t.position.set(x,0,z);world.add(t);targets.push(t);}
  hands=assets[2].scene;view.add(hands);
  marks=createMarks(world,assets[2].animations,architecture);
  motion = createHandMotion(assets[2]);
  practice.motion=motion;
  bindArsenal(practice,await goldsmithLibrary(loader,assets[3].scene),hands);
  audio.bind(motion);
  reset();world.updateMatrixWorld(true);button.disabled=false;button.textContent=savedName()?'Tiếp tục':'Bắt đầu tập';requestAnimationFrame(frame);
}catch(err){console.error(err);message.textContent='Chưa mở được sân tập. Bạn thử tải lại trang hoặc bật tăng tốc đồ họa trong trình duyệt nhé.';}
