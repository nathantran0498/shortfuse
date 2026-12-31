import * as T from '../../vendor/three.module.min.js';
import {createQuarters} from '../../src/maps/quarters.js';
import {createArena} from '../../src/maps/arena.js';
import {jump,advanceJump,gait} from '../../src/core/movement.js';
import {streets,cover} from '../../src/maps/quarters-plan.js';

const $=selector=>document.querySelector(selector);
const home=$('#home'),hud=$('#hud'),view=$('#view'),walk=$('#walk');
const places=[['Sân Lụa',20.12,15.62,25.9,25.2],['Vòm Cầu',-3.27,-2.82,-.67,8],
  ['Chợ Thiếc',-25.47,14.72,-22.78,26.9],['Đầu Phố',.3,-34.88,0,-22],
  ['Sân Sau',0,37.98,0,27],['Nhà Ống',7.2,14.6,10.1,15.6,.73],
  ['Xe máy',-3.65,-.65,-5.55,.55,-.394],['Lụa phơi',23.25,18.26,31,21.1,.406],
  ['Phố Trà',0,-23.35,0,-14.45],['Vòm Cầu',0,-.22,0,-10.75]];
const assets=__INLINE_ASSETS__;
let place=1;
for(const b of document.querySelectorAll('[data-team]'))b.onclick=()=>{
  for(const t of document.querySelectorAll('[data-team]'))t.setAttribute('aria-pressed',t===b);
  $('#fight').href='./play.html?side='+b.dataset.team;
};
async function init(){
  const renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:false});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const world=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.03,175);
  const {scene}=await createQuarters(file=>assets[file]||'assets/'+file);
  const layout=scene.userData,arena=createArena(layout);
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
  layout.illuminate(world,sky,sun);
  sun.position.multiplyScalar(1.5);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:.5,far:125});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.025;sun.shadow.bias=-.00016;
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  scene.traverse(m=>{if(m.isMesh){m.castShadow=!m.userData.unlit;m.receiveShadow=true;}});
  world.add(sky,sun,scene);
  const player={hp:100,duck:0,duckTime:0};
  let yaw=0,pitch=0,dirty=false,exploring=false,drag=false,last=0,lastPaint=0;
  const keys=new Set();
  const radar=$('#compass').getContext('2d');
  function locate(){
    const x=34-player.x,y=42-player.z;
    radar.setTransform(5.2,0,0,5.2,10,12);
    radar.clearRect(-2,-3,74,90);radar.fillStyle='#bfcdc2';radar.beginPath();
    for(const ring of streets){radar.moveTo(...ring[0]);for(const p of ring)radar.lineTo(...p);radar.closePath();}
    radar.fill('evenodd');radar.fillStyle='#486468';
    for(const [a,b,c,d] of cover)radar.fillRect(a,b,c-a,d-b);
    for(const [u,v,t,color] of [[11.5,21,'A','#bc4829'],[56.5,23,'B','#155d65']]){
      radar.fillStyle=color;radar.fillRect(u-3.75,v-3.75,7.5,7.5);
      radar.fillStyle='white';radar.textAlign='center';radar.font='bold 5px sans-serif';radar.fillText(t,u,v+1.7);
    }
    radar.save();radar.translate(x,y);radar.rotate(pi-yaw);
    radar.beginPath();radar.moveTo(0,-3.55);radar.lineTo(2.34,2.3);radar.lineTo(0,1.3);radar.lineTo(-2.34,2.3);radar.closePath();
    radar.fillStyle='#ffd95d';radar.strokeStyle='#112e2e';radar.lineWidth=.62;radar.stroke();radar.fill();radar.restore();
    const label=y>67?'Đầu Phố':y<12?'Sân Sau':x<21&&y<31?'Sân Lụa':x>46&&y<32?'Chợ Thiếc':
      y<32?(x<32?'Nhà Ống':x>42?'Cửa Xưởng':'Ngõ Gạch'):
      x<18?'Phố Vải':x>48?'Ngõ Chảo':x<24&&y>48?'Ngách May':x>40&&y>48?'Ngách Hàn':y>46?'Phố Trà':'Vòm Cầu';
    if($('#current').textContent!==label)$('#current').textContent=label;
  }
  const pi=Math.PI;
  let windVisible=false;
  function render(t=performance.now()){
    lastPaint=t;
    camera.position.set(player.x,1.63+player.ground+player.height-player.duck*.44,player.z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.setViewOffset(innerWidth,innerHeight,exploring||innerWidth<innerHeight?0:-innerWidth*.182,0,innerWidth,innerHeight);
    windVisible=layout.animate(t*.001,camera);
    renderer.render(world,camera);
    if(exploring)locate();
    dirty=false;
  }
  function warp(i){
    const [,x,z,tx,tz,tilt]=places[i];
    Object.assign(player,{x,z,ground:arena.ground(x,z),height:0,headroom:arena.ceiling(x,z)-1.88,rise:0,duck:0,duckTime:0});
    yaw=Math.atan2(x-tx,z-tz);pitch=tilt??(exploring?.045:[.135,.157,.114][i]??.094);
    render();
  }
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;render();
  }
  function update(t){
    requestAnimationFrame(update);
    // Redraw stationary views only while a fabric is in the camera frustum.
    if(!exploring){
      if(windVisible&&t-lastPaint>=40)render(t);
      return;
    }
    const dt=Math.min(.05,Math.max(0,(t-last)*.001));last=t;
    const moving=player.rise||player.height||player.duck;
    const speed=gait(player,keys,dt);
    advanceJump(player,dt);
    const dx=+keys.has('KeyD')-keys.has('KeyA'),dz=+keys.has('KeyS')-keys.has('KeyW');
    const d=dt*speed/(Math.hypot(dx,dz)||1);
    arena.move(player,(dx*Math.cos(yaw)+dz*Math.sin(yaw))*d,(dz*Math.cos(yaw)-dx*Math.sin(yaw))*d);
    if(moving||player.duck||dirty||dx||dz||(windVisible&&t-lastPaint>=30))render(t);
  }
  function lock(){
    try{view.requestPointerLock?.()?.catch(()=>{});}catch{}
  }
  function leave(){
    if(!exploring)return;exploring=false;drag=false;keys.clear();
    if(document.pointerLockElement)document.exitPointerLock();
    home.hidden=false;hud.hidden=true;warp(place);
  }
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement) leave();});
  document.addEventListener('pointerdown',e=>{if(exploring&&e.target===view){drag=true;lock();}});
  document.addEventListener('pointerup',()=>drag=false);
  document.addEventListener('mousemove',e=>{
    if(!exploring||(!drag&&!document.pointerLockElement))return;
    dirty=true;yaw-=.0026*e.movementX;pitch=T.MathUtils.clamp(pitch-.0026*e.movementY,-1.54,1.54);
  });
  document.addEventListener('keydown',e=>{
    if(!exploring)return;
    if(e.code==='Escape'){leave();return;}
    if(e.metaKey||e.altKey)return;
    if(['KeyW','KeyA','KeyS','KeyD','Space','ControlLeft','ShiftLeft'].includes(e.code)){
      e.preventDefault();keys.add(e.code);
      if(e.code==='Space'&&!e.repeat)jump(player);
    }
    if(/^Digit[0-9]$/.test(e.code))warp((Number(e.code.at(-1))+9)%10);
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
  for(const b of document.querySelectorAll('[data-spot]'))b.onclick=()=>{
    place=+b.dataset.spot;
    for(const n of document.querySelectorAll('[data-spot]'))n.setAttribute('aria-pressed',b===n);
    warp(place);
  };
  window.addEventListener('resize',resize);resize();warp(place);requestAnimationFrame(update);
  walk.textContent='Đi xem bản đồ';walk.disabled=false;
  walk.onclick=()=>{
    exploring=true;home.hidden=true;hud.hidden=false;warp(place);lock();
    last=performance.now();
  };
}
init().catch(e=>{
  console.error(e);$('#status').hidden=false;
  $('#status').textContent='Không mở được sân 3D. Kiểm tra WebGL và tải lại trang. '+e.message;
});
