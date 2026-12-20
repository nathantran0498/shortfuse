import {loadModel} from './game-assets.js?v=hands3';
import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {createHandMotion} from './hand-motion.js';

const canvas = document.querySelector('canvas'), dialog = document.querySelector('dialog');
const button = dialog.querySelector('button'), message = document.querySelector('#message');
const hud = document.querySelector('#score'), dot = document.querySelector('#dot');
const world = new T.Scene(), camera = new T.PerspectiveCamera(68,1,.025,80);
const view = new T.Scene(), viewCamera = new T.PerspectiveCamera(60,1,.02,3);
const loader = new GLTFLoader(), keys = new Set(), ray = new T.Raycaster();
const stations = [[-5,-7],[-2,-4],[0,-9],[3,-6],[6,-3]];
const targets = [], cases = [[-4,2],[4,-1],[-2,-6]];
let renderer, hands, motion, architecture;
let state='ready', time=60, score=0, ammo=12, kick=0, step=0, bob=0, lastShot=-1, dragged=false;
let yaw=0,pitch=0, previous=performance.now();
function light(scene) {
  scene.add(new T.HemisphereLight(0xfff8e0,0x91afb1,2.1));
  const sun = new T.DirectionalLight(0xfff1d4,2); sun.position.set(-6,12,7); scene.add(sun);
}
function reset(){
  camera.position.set(0,1.63,9); yaw=pitch=score=kick=bob=step=0; time=60;ammo=12;
  lastShot = -Infinity;
  motion.reset();
  targets.forEach(t=>t.visible=true); syncCamera();updateHUD();
}
function syncCamera(){camera.rotation.set(pitch+kick*.02,yaw,0,'YXZ');camera.updateMatrixWorld();}
function updateHUD(){
  const weapon=motion.slot===3 ? '3 · Dao găm' : motion.active==='Reload'?'Đang nạp…':'2 · USP '+ammo+'/12';
  hud.textContent=score+'/5 bia　·　'+Math.ceil(time)+' s　·　'+weapon;
}
function pause(end=false){
  if(state!=='play')return;
  state=end?'end':'paused';keys.clear();dragged=false;
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  message.textContent=end?(score===5?'Trúng cả 5 bia!':'Hết giờ · '+score+'/5 bia'):'Đã tạm dừng';
  button.textContent=end?'Chơi lại':'Tiếp tục';dialog.open=true;
}
function shoot(heavy=false){
  if(state!=='play') return;
  if(motion.slot===3){motion.attack(heavy);return;}
  if(heavy||motion.active==='Draw'||motion.active==='Reload'||!ammo||performance.now()-lastShot<160)return;
  lastShot=performance.now();
  ammo--;
  motion.play('Fire');
  checkHit(Infinity);
}
function checkHit(range){
  syncCamera();ray.setFromCamera(new T.Vector2(),camera);
  const hit=ray.intersectObjects([architecture,...targets.filter(t=>t.visible)],true)[0];
  if(hit && hit.distance<=range){
    let node=hit.object;
    while(node&&!targets.includes(node))node=node.parent;
    if(node){node.visible=false;score++;}
  }
  updateHUD();if(score===5)pause(true);
}
function move(dx,dz){
  const p=camera.position;
  const clear=(x,z)=> Math.abs(x)<8.1&&Math.abs(z)<11.25&&cases.every(([cx,cz])=>Math.abs(cx-x)>1.41||Math.abs(cz-z)>.94);
  if(clear(p.x+dx,p.z))p.x+=dx;
  if(clear(p.x,p.z+dz))p.z+=dz;
}
function aim(x,y){yaw-=x*.0022;pitch=T.MathUtils.clamp(pitch-y*.0022,-1.35,1.35);syncCamera();}
function frame(now){
  requestAnimationFrame(frame);
  const elapsed = Math.max(0, (now - previous) / 1000);
  const dt = Math.min(.05, elapsed);
  previous = now;
  if(state==='play'){
    time=Math.max(0,time-elapsed); if(!time)pause(true);
    let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
    const moving=Math.hypot(x,z),run=keys.has('ShiftLeft')||keys.has('ShiftRight');
    if(moving){const d=dt*(run?6.6:4.2)/moving;move((x*Math.cos(yaw)+z*Math.sin(yaw))*d,(z*Math.cos(yaw)-x*Math.sin(yaw))*d);}
    aim((Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*dt*700,(Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')))*dt*700);
    bob=T.MathUtils.damp(bob,moving?1:0,10,dt);step+=dt*(run?12:8);
    updateHUD();
  }
  if (state === 'play' || state === 'end') {
    const wasReloading = motion.active === 'Reload';
    const strike=motion.advance(elapsed);
    if(strike && state==='play') checkHit(strike.range);
    if (wasReloading && !motion.active) {
      ammo = 12;
      updateHUD();
    }
    const impulse = (motion.time - .052) / .1;
    kick = motion.active === 'Fire' && impulse > 0 ? Math.max(0, 1 - impulse) : 0;
  }
  hands.position.set(Math.sin(step)*bob*.012, Math.abs(Math.cos(step))*bob*.009, 0);
  syncCamera();dot.style.opacity=state==='play'?'1':'0';
  renderer.clear();renderer.render(world,camera);renderer.clearDepth();renderer.render(view,viewCamera);
}
button.onclick=()=>{
  if(state==='end'||state==='ready')reset();
  state='play';dialog.open=false;previous=performance.now();
  try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
};
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)pause();});
document.addEventListener('mousemove',e=>{if(state==='play'&&(document.pointerLockElement||dragged))aim(e.movementX,e.movementY);});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{if(e.button===0||e.button===2){dragged=true;shoot(e.button===2);}};
window.onmouseup=()=>dragged=false;
window.onkeydown=e=>{
  if(state!=='play')return;
  keys.add(e.code);
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.code==='Escape')pause();
  if(e.code==='Space'&&!e.repeat)shoot();
  if (['Digit2','Digit3'].includes(e.code)) motion.equip(Number(e.code.at(-1)));
  if (e.code === 'KeyR' && motion.slot===2 && ammo < 12 && !['Reload','Draw'].includes(motion.active)) {
    motion.play('Reload');
    updateHUD();
  }
};
window.onkeyup=e=>keys.delete(e.code);window.onblur=()=>pause();
document.onvisibilitychange=()=>{if(document.hidden)pause();};
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.autoClear=false;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=viewCamera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();};
  resize();window.addEventListener('resize',resize);
  world.background=new T.Color(0xb5d5d1);light(world);light(view);
  const assets=await Promise.all(['Arena','Beacon','Hands'].map(n=>loadModel(loader,renderer,n)));
  architecture=assets[0].scene;world.add(architecture);
  for(const [x,z] of stations){const t=assets[1].scene.clone();t.position.set(x,0,z);world.add(t);targets.push(t);}
  hands=assets[2].scene;view.add(hands);
  motion = createHandMotion(assets[2]);
  reset();world.updateMatrixWorld(true);button.disabled=false;button.textContent='Vào Trường Tập Bắn';requestAnimationFrame(frame);
}catch(err){console.error(err);message.textContent='Không thể tải sân 3D. Hãy kiểm tra WebGL và tải lại trang.';}
