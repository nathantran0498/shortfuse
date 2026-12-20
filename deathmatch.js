import {loadModel} from './game-assets.js?v=hands3';
import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {createHandMotion} from './hand-motion.js';
import {createScout,colors} from './scout.js?v=assets2';
import {createArena,distance} from './arena.js';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas'), play=$('#play'), keys=new Set();
const world=new T.Scene(), view=new T.Scene();
const camera=new T.PerspectiveCamera(68,1,.025,125);
const viewCamera=new T.PerspectiveCamera(60,1,.02,3);
const roster=[], score=[0,0], limit=15;
const player={name:'Bạn',team:0,slot:0};
const remaining=()=>Math.max(0,180-elapsed);
const wallBoxes=[];
let arena, renderer, hands, state='ready', previous=0, elapsed=0;
let thirdPerson=false;
let yaw=0,pitch=0,step=0,bob=0,drag=false,hit=0,hurt=0,feed=0,kills=0,deaths=0;

function setupLights(map) {
  world.background=new T.Color(0xb4def2);
  world.fog=new T.Fog(0xc6e3ec,21,77);
  world.add(new T.HemisphereLight(0xf4fcff,0xc5d0ef,1.63));
  const sun=new T.DirectionalLight(0xffecd2,2.01);
  sun.position.set(-20,32,12);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.5,far:85});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.025;
  sun.shadow.bias=-.00016;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  map.traverse(o=>{if(o.isMesh) o.castShadow=o.receiveShadow=true;});
  world.add(sun,map);
  view.add(new T.HemisphereLight(0xfff8e0,0x91afb1,2.1));
  const key=new T.DirectionalLight(0xfff1d4,2);
  key.position.set(-6,12,7);
  view.add(key);
}

function addBot(asset,team,slot) {
  const model=createScout(asset,team);
  const group=new T.Group();
  group.add(model.scene);
  const shadow=new T.Mesh(new T.CircleGeometry(.38,18),
    new T.MeshBasicMaterial({color:0x102033,transparent:true,opacity:.4}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.03;
  const mark=new T.Mesh(new T.OctahedronGeometry(.093),new T.MeshBasicMaterial({color:colors[team]}));
  mark.position.y=2.09;
  group.add(shadow,mark);
  world.add(group);
  roster.push({team,slot,name:(team?'Cam ':'Xanh ')+(slot+1),group,model,motion:model.motion});
}

function spawn(p) {
  const side=p.team?-1:1;
  const goal={x:side*[4.25,-14.85,14.85][p.slot],z:-side*5};
  Object.assign(p,arena.spawn(p.team,p.slot),{
    hp:100,ammo:12,cooldown:0,shield:1.25,goal,target:null,waypoint:null,plan:0,dead:0
  });
  p.motion.reset();
  p.motion.play('Draw');
  if(p===player) {
    yaw=pitch=bob=step=hurt=hit=0;
    syncCamera();
  } else {
    p.group.visible=true;
    p.group.position.set(p.x,0,p.z);
    p.group.rotation.y=p.team?Math.PI:0;
    p.model.update(0,0);
  }
}

function reset() {
  score.fill(0);
  elapsed=kills=deaths=feed=0;
  $('#feed').textContent='';
  roster.forEach(spawn);
  hud();
}

// Shorten the chase camera arm near cover. In a tight corner use the eye camera.
const eye=new T.Vector3(), boom=new T.Vector3(), focus=new T.Vector3();
function syncCamera() {
  const kick=player.motion.active==='Fire'?Math.max(0,1-Math.abs(player.motion.time-.07)/.07):0;
  eye.set(player.x,1.63,player.z);
  camera.position.copy(eye);
  camera.rotation.set(pitch+kick*.021,yaw,0,'YXZ');
  const avatar=player.model.scene;
  avatar.position.set(player.x,0,player.z);
  avatar.rotation.y=yaw;
  player.chest.rotation.x=pitch*.7;
  avatar.visible=false;
  if(thirdPerson && player.hp) {
    boom.set(1.03,.48,2.65).applyQuaternion(camera.quaternion);
    for(let i=1;i<=22;i++) {
      point.copy(eye).addScaledVector(boom,i/22);
      if(point.y<.18 || !arena.clear(point.x,point.z)) break;
      camera.position.copy(point);
    }
    if(camera.position.distanceTo(eye)>.82) {
      avatar.visible=true;
      focus.set(0,0,player.motion.slot===3 ? -2.4 : -10).applyQuaternion(camera.quaternion).add(eye);
      camera.lookAt(focus);
    } else camera.position.copy(eye);
  }
  camera.updateMatrixWorld();
}

function pause(end=false) {
  if(state!=='play') return;
  state=end?'end':'paused';
  keys.clear();
  drag=false;
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  const title=score[0]===score[1]?'Hòa':score[0]>score[1]?'Chiến thắng':'Thất bại';
  $('h1').textContent=end?title:'Tạm dừng';
  $('#message').textContent='Xanh '+score[0]+' – '+score[1]+' Cam. Bạn hạ '+kills+' đối thủ và bị hạ '+deaths+' lần.';
  play.textContent=end?'Chơi lại':'Tiếp tục';
  $('dialog').open=true;
  $('#hud').hidden=true;
}

function damage(p,by,value) {
  if(p.hp<=0||p.shield>0) return;
  p.hp=Math.max(0,p.hp-value);
  if(p===player) hurt=1;
  if(by===player) hit=.19;
  if(p.hp>0) return;
  p.dead=2.5;
  if(p===player) {
    deaths++;
    player.model.scene.visible=false;
  }
  else p.group.visible=false;
  if(by===player) kills++;
  score[by.team]++;
  $('#feed').textContent=by.name+'  ▸  '+p.name;
  feed=2.3;
  if(score[by.team]>=limit) pause(true);
}

function reload(p) {
  if(p.motion.slot===2 && p.hp && p.ammo<12 && !['Draw','Reload'].includes(p.motion.active)) p.motion.play('Reload');
}
function fire(p) {
  if(p.motion.slot!==2 || !p.hp || p.cooldown>0 || ['Reload','Draw'].includes(p.motion.active)) return false;
  if(!p.ammo) {reload(p); return false;}
  p.motion.play('Fire');
  p.shield=0;
  p.cooldown=p===player ? .16 : .35+Math.random()*.24;
  p.ammo--;
  return true;
}

const ray=new T.Ray(), point=new T.Vector3(), targetBox=new T.Box3();
function melee(p,strike) {
  const angle=p===player?yaw:p.group.rotation.y;
  if(p===player && Math.abs(pitch)>.95) return;
  let closest=strike.range, victim;
  for(const q of roster) {
    if(q.team===p.team||!q.hp||q.shield) continue;
    const d=distance(p,q);
    const facing=(p.x-q.x)*Math.sin(angle)+(p.z-q.z)*Math.cos(angle);
    if(d<=closest && facing>=strike.arc*d && arena.open(p,q)) {
      closest=d;
      victim=q;
    }
  }
  if(victim) damage(victim,p,strike.damage);
}

function shoot(heavy=false) {
  if(state!=='play'||!player.hp) return;
  if(player.motion.slot===3) {
    if(player.motion.attack(heavy)) player.shield=0;
    return;
  }
  if(heavy||!fire(player)) return;
  syncCamera();
  ray.origin.copy(camera.position);
  camera.getWorldDirection(ray.direction);
  let closest=Infinity, victim, value;
  for(const box of wallBoxes) {
    if(ray.intersectBox(box,point)) closest=Math.min(closest,point.distanceTo(ray.origin));
  }
  for(const p of roster) {
    if(p.team===player.team||!p.hp) continue;
    for(const [bottom,top,width,damageValue] of [[1.53,1.86,.18,100],[.06,1.53,.29,34]]) {
      targetBox.min.set(p.x-width,bottom,p.z-width);
      targetBox.max.set(p.x+width,top,p.z+width);
      if(!ray.intersectBox(targetBox,point)) continue;
      const d=point.distanceTo(ray.origin);
      if(d<closest) {closest=d;victim=p;value=damageValue;}
    }
  }
  if(victim && arena.open(player,victim)) damage(victim,player,value);
}

function aim(dx,dy) {
  if(!player.hp) return;
  yaw-=dx*.0022;
  pitch=T.MathUtils.clamp(pitch-dy*.0022,-1.35,1.35);
}
const axis=(right,left)=>Number(keys.has(right))-Number(keys.has(left));
function control(dt) {
  const dx=axis('KeyD','KeyA'), dz=axis('KeyS','KeyW');
  const length=Math.hypot(dx,dz), run=keys.has('ShiftLeft')||keys.has('ShiftRight');
  if(length) {
    const d=dt*(run?6.6:4.2)/length;
    arena.move(player,(dx*Math.cos(yaw)+dz*Math.sin(yaw))*d,(dz*Math.cos(yaw)-dx*Math.sin(yaw))*d);
  }
  aim(axis('ArrowRight','ArrowLeft')*700*dt,axis('ArrowDown','ArrowUp')*700*dt);
  bob=T.MathUtils.damp(bob,length?1:0,10,dt);
  step+=dt*(run?12:8);
  player.model.update(dt,length?(run?6.6:4.2):0);
  const strike=player.motion.advance(dt);
  if(strike) melee(player,strike);
  hands.position.set(Math.sin(step)*bob*.012, Math.abs(Math.cos(step))*bob*.009, 0);
  syncCamera();
}

function bot(p,dt) {
  const enemies=roster.filter(q=>q.team!==p.team&&q.hp).sort((a,b)=>distance(p,a)-distance(p,b));
  const target=enemies.find(q=>!q.shield && arena.open(p,q));
  const oldX=p.x, oldZ=p.z;
  if(target) {
    p.goal=null;
    p.plan=0;
    if(p.target!==target) p.cooldown=Math.max(p.cooldown,.38+Math.random()*.35);
    const range=distance(p,target);
    if(range<2.2) p.motion.equip(3);
    else if(range>3.6) p.motion.equip(2);
    if(p.motion.slot===3) {
      if(range<1.65) p.motion.attack(Math.random()<.48);
      else arena.move(p,(target.x-p.x)*dt*3/range,(target.z-p.z)*dt*3/range);
    } else {
      const advance=range>11 ? 2.8 : 0;
      const strafe=Math.sin(elapsed*2.3+p.slot*2+p.team)*1.18;
      const dx=(target.x-p.x)/range, dz=(target.z-p.z)/range;
      arena.move(p,(dx*advance-dz*strafe)*dt,(dz*advance+dx*strafe)*dt);
    }
    if(range<21 && fire(p)&&Math.random()<Math.max(.21,.66-range*.018)) damage(target,p,23);
  } else {
    if(p.goal&&distance(p,p.goal)<.3) p.goal=null;
    const goal=p.goal||enemies[0];
    if(!goal || distance(p,goal)>4) p.motion.equip(2);
    if(goal) {
      p.plan-=dt;
      if(p.plan<=0||!p.waypoint||distance(p,p.waypoint)<.04) {
        p.waypoint=arena.next(p,goal);
        p.plan=.32;
      }
      if(p.waypoint) {
        const d=distance(p,p.waypoint);
        const k=Math.min(1,dt*3.55/Math.max(.001,d));
        arena.move(p,(p.waypoint.x-p.x)*k,(p.waypoint.z-p.z)*k);
      }
    }
  }
  p.target=target;
  const look=target||p.waypoint;
  if(look&&distance(p,look)>.001) {
    const angle=Math.atan2(p.x-look.x,p.z-look.z);
    const diff=angle-p.group.rotation.y;
    p.group.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*16);
  }
  p.group.position.set(p.x,0,p.z);
  const strike=p.model.update(dt,Math.hypot(oldX-p.x,oldZ-p.z)/dt);
  if(strike) melee(p,strike);
}

function tick(dt) {
  elapsed+=dt;
  if(!remaining()) {pause(true);return;}
  hurt=Math.max(0,hurt-dt*2.2);
  hit-=dt;
  feed-=dt;
  for(const p of roster) {
    if(!p.hp) {
      p.dead-=dt;
      if(p.dead<=0) spawn(p);
      continue;
    }
    p.cooldown-=dt;
    p.shield=Math.max(0,p.shield-dt);
    const loading=p.motion.active==='Reload';
    if(p===player) control(dt);
    else bot(p,dt);
    if(loading&&!p.motion.active) p.ammo=12;
    if(!p.ammo&&!p.motion.active) reload(p);
    if(state!=='play') return;
  }
}

function hud() {
  const time=Math.ceil(remaining());
  $('time').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
  $('#blue').textContent=score[0];
  $('#orange').textContent=score[1];
  $('#hp').textContent='+ '+player.hp;
  $('meter').value=player.hp;
  const knife=player.motion.slot===3;
  $('#weapon').textContent=knife?'3　/　DAO GĂM':'2　/　USP PHỤ';
  $('#ammo').textContent=knife ? ({Stab:'Đâm mạnh',Slash:'Chém nhẹ',KnifeDraw:'Rút dao'}[player.motion.active]||'Sẵn sàng')
    : player.motion.active==='Reload'?'Đang nạp…':player.ammo+' / 12';
  $('#cross').classList.toggle('hit',hit>0);
  $('#cross').hidden=!player.hp;
  $('#damage').style.opacity=player.hp?hurt:.8;
  if(feed<=0) $('#feed').textContent='';
  $('#notice').textContent=player.hp?'':'Hồi sinh sau '+Math.ceil(player.dead)+' giây';
}

function frame(now) {
  let delta=T.MathUtils.clamp((now-previous)/1000,0,.5);
  previous=now;
  if(state==='play') {
    while(delta>0 && state==='play') {
      const dt=Math.min(.033,delta);
      tick(dt);
      delta-=dt;
    }
    hud();
  }
  renderer.clear();
  renderer.render(world,camera);
  if(player.hp && !player.model.scene.visible && state!=='ready') {
    renderer.clearDepth();
    renderer.render(view,viewCamera);
  }
  if(state==='play') requestAnimationFrame(frame);
}

function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  viewCamera.updateProjectionMatrix();
  if(state!=='play') frame(performance.now());
}

play.onclick=()=>{
  if(state!=='paused') reset();
  $('dialog').open=false;
  $('#hud').hidden=false;
  state='play';
  previous=performance.now();
  requestAnimationFrame(frame);
  try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
};
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement) pause();});
document.addEventListener('mousemove',e=>{
  if(state==='play'&&(document.pointerLockElement===canvas||drag)) aim(e.movementX,e.movementY);
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{if(e.button===0||e.button===2){drag=true;shoot(e.button===2);}};
window.onmouseup=()=>drag=false;
window.onkeydown=e=>{
  if(state!=='play') return;
  keys.add(e.code);
  if(e.code.startsWith('Arrow')||e.code==='Space') e.preventDefault();
  if(e.repeat) return;
  if(e.code==='Escape') pause();
  if(e.code==='Space') shoot();
  if(e.code==='KeyR') reload(player);
  if(e.code==='KeyV') {thirdPerson=!thirdPerson;syncCamera();}
  if(player.hp && ['Digit2','Digit3'].includes(e.code)) player.motion.equip(Number(e.code.at(-1)));
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>pause();
document.onvisibilitychange=()=>{if(document.hidden) pause();};

let stage='webgl';
try {
  const context=canvas.getContext('webgl2',{antialias:true}) || canvas.getContext('webgl2') ||
    canvas.getContext('webgl');
  if(!context) throw new Error('WebGL unavailable');
  renderer=new T.WebGLRenderer({canvas,context});
  if(!renderer.capabilities.floatVertexTextures) throw new Error('Missing float vertex textures');
  stage='models';
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.autoClear=false;
  renderer.shadowMap.enabled=renderer.capabilities.isWebGL2;
  renderer.shadowMap.type=T.PCFShadowMap;
  const loader=new GLTFLoader();
  const [port,scout,grip]=await Promise.all(['Port','Scout','Hands'].map(n=>loadModel(loader,renderer,n)));
  stage='scene';
  setupLights(port.scene);
  arena=createArena(port.scene.getObjectByName('Port').userData);
  for(const b of arena.boxes) wallBoxes.push(new T.Box3(
    new T.Vector3(b.left,0,b.near),new T.Vector3(b.right,b.height,b.far)));
  hands=grip.scene;
  view.add(hands);
  player.model=createScout(scout,0);
  player.chest=player.model.scene.getObjectByName('Chest');
  world.add(player.model.scene);
  player.motion=createHandMotion(grip,player.model.motion);
  roster.push(player);
  for(let i=1;i<6;i++) addBot(scout,Math.floor(i/3),i%3);
  reset();
  camera.position.set(12,10,20);
  camera.lookAt(-3,1,0);
  resize();
  window.addEventListener('resize',resize);
  play.disabled=false;
  play.textContent='Vào trận';
} catch(error) {
  console.error(error);
  const message=stage==='webgl'
    ? 'Không khởi tạo được WebGL. Trong Cốc Cốc, mở Cài đặt → Hệ thống, bật tăng tốc đồ họa rồi khởi động lại trình duyệt.'
    : stage==='models' ? error.message : 'Không dựng được sân. '+error.message;
  $('#message').textContent=message;
  play.textContent='Tải lại';
  play.disabled=false;
  play.onclick=()=>location.reload();
}
