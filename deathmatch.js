import {createScope} from './scope.js';
import {bindArsenal} from './armory-models.js';
import {createShop} from './shop.js';
import {createMarks} from './surface-marks.js';
import {createWeaponAudio} from './weapon-audio.js?v=armory1';
import {sensitivityControl} from './sensitivity.js';
import {fireGun,advanceWeapon,reload} from './inventory.js?v=armory1';
import {freshGun,currentGun,guns,store,money,newAccount,purchase,applyDamage,rewardKill,settleRound} from './loadout.js?v=armory1';
import {createDrops} from './drops.js?v=armory1';
import {loadModel} from './game-assets.js?v=armory1';
import {createSparks,incoming} from './reactions.js';
import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {createHandMotion} from './hand-motion.js?v=armory1';
import {createScout,colors} from './scout.js?v=armory1';
import {createArena,distance} from './arena.js';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas'), play=$('#play'), keys=new Set();
const mouseScale=sensitivityControl($('#menu'));
let library;
let held=false,drops,marks,architecture,toast='',toastTime=0,round=0,frameId;
function notify(text) {toast=text;toastTime=1.9;}
const world=new T.Scene(), view=new T.Scene();
const sparks=createSparks(world), closeSparks=createSparks(view);
let flinch=0,tilt=0,ending=0;
const camera=new T.PerspectiveCamera(68,1,.025,125);
const scope=createScope(camera,canvas);
const audio=createWeaponAudio($('#menu'),camera);
const viewCamera=new T.PerspectiveCamera(60,1,.02,3);
const roster=[], score=[0,0], limit=15;
const player={name:'Bạn',team:0,slot:0};
const remaining=()=>Math.max(0,180-elapsed);
const wallBoxes=[];
let arena, renderer, hands, state='ready', previous=0, elapsed=0;
let thirdPerson=false;
let yaw=0,pitch=0,step=0,bob=0,drag=false,hit=0,hurt=0,feed=0,deaths=0;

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
  const bot={team,slot,name:(team?'Cam ':'Xanh ')+(slot+1),group,mark,shadow,model,motion:model.motion};
  bindArsenal(bot,library,model.scene);
  audio.bind(bot.motion,bot);
  roster.push(bot);
}

function spawn(p) {
  const side=p.team?-1:1;
  const goal={x:side*[4.25,-14.85,14.85][p.slot],z:-side*5};
  Object.assign(p,arena.spawn(p.team,p.slot),{
    hp:100,cooldown:0,shield:1.25,goal,target:null,waypoint:null,plan:0,dead:0
  });
  p.model.reaction.reset();
  p.motion.reset();
  p.guns[2]??=freshGun('usp');
  p.motion.equip(p.guns[1]!==undefined?1:2,true);
  if(p===player) {
    yaw=pitch=bob=step=hurt=hit=flinch=tilt=0;
    closeSparks.clear();
    hands.rotation.set(0,0,0);
    syncCamera();
  } else {
    p.mark.visible=p.shadow.visible=true;
    p.group.position.set(p.x,0,p.z);
    p.group.rotation.y=p.team?Math.PI:0;
    p.model.update(0,0);
  }
}

function reset() {
  score.fill(0);
  elapsed=deaths=feed=toastTime=0;
  drops.clear();
  marks.clear();
  sparks.clear();
  ending=0;
  round++;
  for(const p of roster) {
    p.kills=0;
    if(p!==player) {
      if(!p.guns[1]) purchase(p,['ak','mp5','acr'][p.slot]);
      if(round===1||p.guns[1]!==undefined) {
        if(!purchase(p,'heavy')) purchase(p,'light');
      }
    }
  }
  $('#feed').textContent='';
  roster.forEach(spawn);
  hud();
}

// Shorten the chase camera arm near cover. In a tight corner use the eye camera.
const eye=new T.Vector3(), boom=new T.Vector3(), focus=new T.Vector3();
function syncCamera() {
  scope.update(state==='play' && player.hp && currentGun(player)?.id==='m700' && !player.motion.busy);
  const kick=player.motion.kick;
  eye.set(player.x,1.63,player.z);
  camera.position.copy(eye);
  camera.rotation.set(pitch+kick*.021,yaw,0,'YXZ');
  const avatar=player.model.scene;
  avatar.position.set(player.x,0,player.z);
  avatar.rotation.y=yaw;
  player.chest.rotation.x=pitch*.7;
  avatar.visible=false;
  if(thirdPerson && player.hp && !scope.active) {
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
  if(state!=='play' && !(end && state==='finishing')) return;
  scope.update(false);
  state=end?'end':'paused';
  keys.clear();
  drag=held=false;
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  const title=score[0]===score[1]?'Hòa':score[0]>score[1]?'Chiến thắng':'Thất bại';
  $('h1').textContent=end?title:'Tạm dừng';
  let reward=0;
  if(end) {
    for(const p of roster) {
      const cash=settleRound(p,score[p.team]-score[1-p.team]);
      if(p===player) reward=cash;
    }
  }
  $('#message').textContent='Xanh '+score[0]+' – '+score[1]+' Cam · '+player.kills+' hạ gục · '+deaths+' lần bị hạ.'+
    (end?' Thưởng round +'+money(reward)+'. Số dư '+money(player.cash)+'.':'');
  play.textContent=end?'Round tiếp theo':'Tiếp tục';
  $('dialog').open=true;
  $('#hud').hidden=true;
}

// Choose a clear diagonal view, with a higher angle in tight corners.
const deathBoom=new T.Vector3();
function startDeathCamera() {
  scope.update(false);
  player.model.scene.visible=true;
  let best=0;
  for(const offset of [.78,-.78,2.36,-2.36,0,Math.PI,1.57,-1.57]) {
    const x=Math.sin(yaw+offset),z=Math.cos(yaw+offset);
    let d=0;
    while(d<2.6 && arena.clear(player.x+x*(d+.1),player.z+z*(d+.1))) d+=.1;
    if(d>best) {
      best=d;
      deathBoom.set(x*d,2.1+(2.6-d)*.55,z*d);
    }
    if(best>=2.6) break;
  }
  deathCamera();
}
function deathCamera() {
  const t=2.5-player.dead;
  focus.set(player.x,1.02-.68*T.MathUtils.smoothstep(t,.15,.9),player.z);
  camera.position.copy(focus).addScaledVector(deathBoom,.78+.22*T.MathUtils.smoothstep(t,0,.6));
  camera.lookAt(focus);
}

function damage(p,by,value,zone='body',contact=null) {
  if(p.hp<=0||p.shield>0) return;
  applyDamage(p,value);
  const facing=p===player?yaw:p.group.rotation.y;
  const angle=Math.atan2(by.x-p.x,by.z-p.z);
  const side=contact ? (contact.x-p.x)*Math.cos(facing)-(contact.z-p.z)*Math.sin(facing)
    : Math.random()<.5?-.14:.14;
  const clip=zone==='legs'?(side>0?'HitLegR':'HitLegL'):zone==='head'?'HitHead':'HitBody';
  p.model.reaction.play(clip,p.hp?null:incoming(p,by,facing));
  if(p===player) {
    hurt=1;
    flinch=zone==='head'?.14:zone==='body'?.072:-.045;
    tilt=Math.sin(angle-facing)*.09;
    if(p.hp && !player.model.scene.visible) {
      const x=Math.sin(angle-facing)*.21*viewCamera.aspect;
      const y=zone==='head'?.21:zone==='body'?-.095:-.24;
      closeSparks.burst(new T.Vector3(x,y,-.55),zone,0,.14);
    }
  }
  if(p!==player || player.model.scene.visible || !p.hp) {
    const leg=zone==='legs'?side:0;
    const offset=zone==='body'?.25:.17;
    const surface=contact || new T.Vector3(
      p.x+offset*Math.sin(angle)+leg*Math.cos(facing),
      zone==='head'?1.68:zone==='body'?1.25:.47,
      p.z+offset*Math.cos(angle)-leg*Math.sin(facing));
    sparks.burst(surface,zone,angle);
  }
  if(by===player) hit=.19;
  if(p.hp>0) return;
  p.dead=2.5;
  if(p===player) {
    deaths++;
    held=false;
    startDeathCamera();
  } else p.mark.visible=p.shadow.visible=false;
  drops.onDeath(p);
  p.armor=0;
  const bonus=rewardKill(by);
  if(by===player) notify('Hạ gục  +'+money(bonus));
  score[by.team]++;
  $('#feed').textContent=by.name+'  ▸  '+p.name;
  feed=2.3;
  if(score[by.team]>=limit) {
    ending=1.35;
    state='finishing';
    held=drag=false;
    keys.clear();
  }
}

function fire(p,repeat=false) {
  if(!p.hp || !fireGun(p,repeat)) return false;
  p.shield=0;
  if(p!==player) p.cooldown=p.motion.slot===1 ? .24+Math.random()*.23 : .38+Math.random()*.25;
  return true;
}

const surfaceRay=new T.Raycaster();
const ray=surfaceRay.ray, point=new T.Vector3(), targetBox=new T.Box3();
function melee(p,strike) {
  const angle=p===player?yaw:p.group.rotation.y;
  const steep=p===player && Math.abs(pitch)>.95;
  let closest=strike.range, victim;
  for(const q of roster) {
    if(steep||q.team===p.team||!q.hp||q.shield) continue;
    const d=distance(p,q);
    const facing=(p.x-q.x)*Math.sin(angle)+(p.z-q.z)*Math.cos(angle);
    if(d<=closest && facing>=strike.arc*d && arena.open(p,q)) {
      closest=d;
      victim=q;
    }
  }
  if(victim) damage(victim,p,strike.damage);
  else if(p===player) {
    syncCamera();
    // Reach is always measured from the player, even in the chase camera.
    ray.origin.copy(eye);
    ray.direction.set(0,0,-1).applyEuler(new T.Euler(pitch,yaw,0,'YXZ'));
    const hit=surfaceRay.intersectObject(architecture,true)[0];
    if(hit && hit.distance<=strike.range) {
      marks.place(hit,strike.kind,camera);
      audio.play('cut',3);
    }
  }
}

function shoot(heavy=false,repeat=false) {
  if(state!=='play'||!player.hp) return;
  if(player.motion.slot===3) {
    if(player.motion.attack(heavy)) player.shield=0;
    return;
  }
  if(heavy||!fire(player,repeat)) return;
  syncCamera();
  ray.origin.copy(camera.position);
  camera.getWorldDirection(ray.direction);
  const surface=surfaceRay.intersectObject(architecture,true)[0];
  let closest=surface?.distance??Infinity, victim, zone, contact;
  const damageTable=currentGun(player).damage;
  for(const box of wallBoxes) {
    if(ray.intersectBox(box,point)) closest=Math.min(closest,point.distanceTo(ray.origin));
  }
  for(const p of roster) {
    if(p.team===player.team||!p.hp) continue;
    for(const [bottom,top,width,part] of [[1.53,1.86,.18,'head'],[.82,1.53,.29,'body'],[.03,.82,.24,'legs']]) {
      targetBox.min.set(p.x-width,bottom,p.z-width);
      targetBox.max.set(p.x+width,top,p.z+width);
      if(!ray.intersectBox(targetBox,point)) continue;
      const d=point.distanceTo(ray.origin);
      if(d<closest) {closest=d;victim=p;zone=part;contact=point.clone();}
    }
  }
  if(victim && arena.open(player,victim)) damage(victim,player,damageTable[zone],zone,contact);
  else if(surface) marks.place(surface,player.motion.slot,camera);
}

function aim(dx,dy) {
  if(scope.active) {dx*=.25;dy*=.25;}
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
  const strike=advanceWeapon(player,dt);
  if(player.motion.slot===1 && (held||keys.has('Space'))) shoot(false,true);
  if(strike) melee(player,strike);
  const impulse=Math.max(0,(hurt-.38)/.62);
  hands.rotation.set(flinch*impulse,0,tilt*impulse);
  hands.position.set(Math.sin(step)*bob*.012, Math.abs(Math.cos(step))*bob*.009, 0);
  syncCamera();
}

function bot(p,dt) {
  const usable=item=>item && (item.ammo||item.reserve);
  const ranged=usable(p.guns[1])?1:usable(p.guns[2])?2:3;
  const enemies=roster.filter(q=>q.team!==p.team&&q.hp).sort((a,b)=>distance(p,a)-distance(p,b));
  const target=enemies.find(q=>!q.shield && arena.open(p,q));
  const oldX=p.x, oldZ=p.z;
  if(target) {
    p.goal=null;
    p.plan=0;
    if(p.target!==target) p.cooldown=Math.max(p.cooldown,.38+Math.random()*.35);
    const range=distance(p,target);
    if(range<2.2) p.motion.equip(3);
    else if(range>3.6) p.motion.equip(ranged);
    if(p.motion.slot===3) {
      if(range<1.65) p.motion.attack(Math.random()<.48);
      else arena.move(p,(target.x-p.x)*dt*3/range,(target.z-p.z)*dt*3/range);
    } else {
      const advance=range>11 ? 2.8 : 0;
      const strafe=Math.sin(elapsed*2.3+p.slot*2+p.team)*1.18;
      const dx=(target.x-p.x)/range, dz=(target.z-p.z)/range;
      arena.move(p,(dx*advance-dz*strafe)*dt,(dz*advance+dx*strafe)*dt);
    }
    if(range<21 && fire(p)) {
      if(Math.random()<Math.max(.16,.52-range*.016)) {
        const roll=Math.random(), zone=roll<.045?'head':roll<.29?'legs':'body';
        damage(target,p,currentGun(p).damage[zone],zone);
      } else {
        // A missed bot shot continues past the target to the scenery.
        const offset=Math.random()<.5?-.65:.65;
        ray.origin.set(p.x,1.46,p.z);
        ray.direction.set(target.x-p.x,Math.random()-.85,target.z-p.z);
        ray.direction.x+=Math.cos(p.group.rotation.y)*offset;
        ray.direction.z-=Math.sin(p.group.rotation.y)*offset;
        ray.direction.normalize();
        const surface=surfaceRay.intersectObject(architecture,true)[0];
        if(surface) marks.place(surface,p.motion.slot,camera);
      }
    }
  } else {
    if(p.goal&&distance(p,p.goal)<.3) p.goal=null;
    const goal=p.goal||enemies[0];
    if(!goal || distance(p,goal)>4) p.motion.equip(ranged);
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
  const strike=advanceWeapon(p,dt,Math.hypot(oldX-p.x,oldZ-p.z)/dt);
  if(strike) melee(p,strike);
}

function animateHits(dt) {
  for(const p of roster) p.model.reaction.update(dt);
}

function tick(dt) {
  animateHits(dt);
  marks.update(dt);
  if(state==='finishing') {
    drops.update(dt,player);
    if(!player.hp) player.dead=Math.max(0,player.dead-dt);
    hurt=Math.max(0,hurt-dt*2.2);
    hit-=dt;
    ending-=dt;
    if(ending<=0) pause(true);
    return;
  }
  elapsed+=dt;
  if(!remaining()) {pause(true);return;}
  hurt=Math.max(0,hurt-dt*2.2);
  hit-=dt;
  feed-=dt;
  toastTime-=dt;
  const pickup=drops.update(dt,player);
  if(pickup) notify(pickup);
  for(const p of roster) {
    if(!p.hp) {
      p.dead-=dt;
      if(p.dead<=0) spawn(p);
      continue;
    }
    p.cooldown=Math.max(0,p.cooldown)-dt;
    p.shield=Math.max(0,p.shield-dt);
    if(p===player) control(dt);
    else bot(p,dt);

    if(state!=='play') return;
  }
}

function hud() {
  const time=Math.ceil(remaining());
  $('time').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
  $('#blue').textContent=score[0];
  $('#orange').textContent=score[1];
  $('#hp').textContent='+ '+Math.ceil(player.hp);
  $('#armor').textContent='Giáp '+Math.ceil(player.armor);
  $('#cash').textContent=money(player.cash);
  const item=player.hp && drops.hovered(player,camera);
  $('#pickup').textContent=item?'[F]  '+guns[item.id].name+'  ·  '+item.ammo+' / '+item.reserve:'';
  $('#toast').textContent=toastTime>0?toast:'';
  $('meter').value=player.hp;
  const knife=player.motion.slot===3;
  const slot=player.motion.slot;
  $('#weapon').parentElement.hidden=!player.hp;
  $('#weapon').textContent=!player.hp?'':slot+'　/　'+(knife?'DAO GĂM':currentGun(player).name);
  $('#ammo').textContent=!player.hp?'':knife ? ({Stab:'Đâm mạnh',Slash:'Chém nhẹ',KnifeDraw:'Rút dao'}[player.motion.active]||'Sẵn sàng')
    : player.guns[slot].ammo+' / '+player.guns[slot].reserve+
      (player.motion.reloading?' · Đang nạp…':player.bolt?' · Lên đạn…':'');
  $('#cross').classList.toggle('hit',hit>0);
  $('#cross').hidden=!player.hp||scope.active;
  $('#damage').style.opacity=player.hp?hurt*.55:.28;
  if(feed<=0) $('#feed').textContent='';
  $('#notice').textContent=player.hp||state==='finishing'?'':'Hồi sinh sau '+Math.ceil(player.dead)+' giây';
}

const animating=()=>state==='play'||state==='finishing';
function frame(now) {
  const frameTime=T.MathUtils.clamp((now-previous)/1000,0,.5);
  let delta=frameTime;
  previous=now;
  if(animating()) {
    while(delta>0 && animating()) {
      const dt=Math.min(.033,delta);
      tick(dt);
      delta-=dt;
    }
    if(!player.hp) deathCamera();
    // Keep a visible impact frame even when several simulation ticks are due.
    sparks.update(Math.min(frameTime,.09));
    closeSparks.update(Math.min(frameTime,.09));
    hud();
  }
  renderer.clear();
  for(const p of roster) p.model.reaction.apply();
  renderer.render(world,camera);
  for(const p of roster) p.model.reaction.restore();
  if(player.hp && !scope.active && !player.model.scene.visible && state!=='ready') {
    renderer.clearDepth();
    renderer.render(view,viewCamera);
  }
  if(animating()) frameId=requestAnimationFrame(frame);
}

function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  viewCamera.updateProjectionMatrix();
  if(!animating()) frame(performance.now());
}

play.onclick=()=>{
  audio.start();
  if(state==='ready') audio.play('lift',player.motion.slot);
  if(state==='end') reset();
  $('dialog').open=false;
  $('#hud').hidden=false;
  state='play';
  previous=performance.now();
  cancelAnimationFrame(frameId);
  frameId=requestAnimationFrame(frame);
  try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
};
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement) pause();});
document.addEventListener('mousemove',e=>{
  if(state==='play'&&(document.pointerLockElement===canvas||drag)) aim(e.movementX*mouseScale(),e.movementY*mouseScale());
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{if(e.button===0||e.button===2){drag=true;held=e.button===0;shoot(e.button===2);}};
window.onmouseup=()=>drag=held=false;
window.onkeydown=e=>{
  if(state==='shop' && ['KeyB','Escape'].includes(e.code) && !e.repeat) {
    e.preventDefault(); closeShop();return;
  }
  if(state!=='play') return;
  keys.add(e.code);
  if(e.code.startsWith('Arrow')||e.code==='Space') e.preventDefault();
  if(e.repeat) return;
  if(e.code==='Escape') pause();
  if(e.code==='Space') shoot();
  if(!player.hp) return;
  if(e.code==='KeyB') openShop();
  if(e.code==='KeyR') reload(player);
  if(e.code==='KeyG') drops.discard(player,yaw);
  if(e.code==='KeyF') {
    const result=drops.collect(player,drops.hovered(player,camera),true,yaw);
    if(result) notify(result);
  }
  if(e.code==='KeyV') {thirdPerson=!thirdPerson;syncCamera();}
  if(['Digit1','Digit2','Digit3'].includes(e.code)) {
    const slot=Number(e.code.at(-1));
    if(slot===3 || player.guns[slot]!==undefined) player.motion.equip(slot);
    else notify('B  ·  Mua '+(slot===1?'súng chính':'Pistol'));
  }
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>pause();
document.onvisibilitychange=()=>{if(document.hidden) pause();};

const shop=createShop(player,{
  close:closeShop,
  buy(id) {
    const slot=store[id].slot;
    const previous=player.guns[slot];
    if(state!=='shop'||!purchase(player,id)) return false;
    if(slot) {
      if(previous) drops.toss(player,previous,yaw,1.4);
      player.motion.equip(slot,true);
    }
    return true;
  }
});
function openShop() {
  scope.update(false);
  state='shop';
  held=drag=false;
  keys.clear();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  $('#hud').hidden=true;
  shop.open(round);
}
function closeShop() {
  shop.close();
  hud();
  play.onclick();
}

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
  const [port,scout,grip,arsenal]=await Promise.all(['Port','Scout','Hands','Arsenal'].map(n=>loadModel(loader,renderer,n)));
  stage='scene';
  architecture=port.scene;
  setupLights(architecture);
  marks=createMarks(world,grip.animations,architecture);
  arena=createArena(port.scene.getObjectByName('Port').userData);
  for(const b of arena.boxes) wallBoxes.push(new T.Box3(
    new T.Vector3(b.left,0,b.near),new T.Vector3(b.right,b.height,b.far)));
  library=arsenal.scene;
  drops=createDrops(world,grip.scene,arena,audio.play,library);
  hands=grip.scene;
  view.add(hands);
  player.model=createScout(scout,0);
  player.chest=player.model.scene.getObjectByName('Chest');
  world.add(player.model.scene);
  player.motion=createHandMotion(grip,player.model.motion);
  bindArsenal(player,library,hands,player.model.scene);
  audio.bind(player.motion);
  roster.push(player);
  for(let i=1;i<6;i++) addBot(scout,Math.floor(i/3),i%3);
  for(const p of roster) Object.assign(p,newAccount());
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
