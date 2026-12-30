import {previewPlatform} from './platform.js';
import * as T from 'three';
import {paint} from '../../src/modes/campaign/scenario-scenery.js';
import {finishes} from '../../src/modes/campaign/station-materials.js';
import {buildCar} from '../../src/modes/campaign/station-train.js';
import {buildCourier} from '../../src/modes/campaign/station-drone.js';

const $=s=>document.querySelector(s),canvas=$('canvas');
const renderer=(()=>{
  try{return new T.WebGLRenderer({canvas,antialias:true});}
  catch(e){$('#failure').hidden=false;throw e;}
})();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.018,300);
scene.background=new T.Color(0x07131e);
scene.fog=new T.FogExp2(0x071322,.022);
scene.add(new T.HemisphereLight(0xdcedff,0x8697a6,1.4));
function light(x,y,z,color,power){
  const sun=new T.DirectionalLight(color,power);sun.position.set(x,y,z);scene.add(sun);
}
light(-4,8,5,0xfff1d8,2.06);light(4,4,-6,0x93edff,2.18);light(2,2,5,0xffffff,.69);

const mats=finishes(),drone=buildCourier(scene,mats);
drone.root.position.y=.71-2.68;
const trains=[buildCar(scene,mats),buildCar(scene,mats,{parked:true})];
const deck=new T.Group();
scene.add(deck);
function ground(size,y,map,transparent=false){
  const base=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent}));
  base.position.y=y;base.rotation.x=-Math.PI/2;deck.add(base);return base;
}
ground(12,0,paint(1536,1536,(c,w,h)=>{
  c.translate(w/2,h/2);
  const g=c.createRadialGradient(0,0,0,0,0,w/2);
  g.addColorStop(0,'#354955');g.addColorStop(.33,'#1b3243');g.addColorStop(.86,'#07131e');
  c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
  c.strokeStyle='#96d3ea1a';c.lineWidth=1;
  for(let i=-18;i<=18;i++){
    c.beginPath();c.moveTo(i*32,-580);c.lineTo(i*32,580);c.moveTo(-580,i*32);c.lineTo(580,i*32);c.stroke();
  }
  const fade=c.createRadialGradient(0,0,218,0,0,580);
  fade.addColorStop(0,'#07131e00');fade.addColorStop(1,'#07131e');
  c.fillStyle=fade;c.fillRect(-w/2,-h/2,w,h);
  for(const r of [165,184]){
    c.strokeStyle='#9ee8f253';c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  for(let i=0;i<120;i++){
    c.fillStyle=i%30===0?'#7ffde5':i%5===0?'#8eacb6':'#8eacb650';
    c.fillRect(-1,166,2,i%5?4:10);c.rotate(Math.PI/60);
  }
}));
const shadow=ground(2.74,.001,paint(512,512,(c,w,h)=>{
  const g=c.createRadialGradient(256,256,0,256,256,256);
  g.addColorStop(0,'#000816f6');g.addColorStop(.44,'#010713ad');g.addColorStop(1,'#00000000');
  c.fillStyle=g;c.fillRect(0,0,w,h);
}),true);

const platform=previewPlatform(scene);
const state={escorting:true},tabs=[...document.querySelectorAll('nav button')];
const orbit=$('#orbit'),detail=$('#detail'),motion=$('#motion'),cab=$('#cab');
const walk=$('#walk'),seat=$('#seat');
const v={az:0,el:0,x:0,y:0,z:0,d:0},goal={...v};
let dirty=true,index=1,auto=false,open=false,spinning=true,clock=0,door=0,previous=0;
let view='outside',sitting=false;
const clamp=T.MathUtils.clamp;

function preset(immediate=false){
  dirty=true;
  const inside=view==='aisle'||view==='cab';
  platform.visible=inside;
  document.body.classList.toggle('interior',inside);
  $('#inside').hidden=!inside;
  walk.hidden=$('label[for=walk]').hidden=view!=='aisle';
  seat.hidden=view!=='cab';
  if(inside){
    // Look from a fixed eye position instead of orbiting around the seat.
    const [x,y,z,az,el]=view==='aisle'?[0,2.089,Number(walk.value),Math.PI,-.113]
      :sitting?[0,2.028,5.029,Math.PI,-.257]:[-.935,2.264,4.462,-2.464,-.385];
    const fov=camera.aspect<1?91:75;
    Object.assign(goal,{x,y,z,az,el,d:fov});
    Object.assign(v,goal);
  }else{
    const close=view==='cell';
    const fit=Math.max(1,(index?1.54:1.29)/camera.aspect);
    const [az,el,y,d]=index?[-.88,.23,1.73,16.4]:close?[.44,.02,.51,1.65]:[-2.45,.38,.64,3.23];
    Object.assign(goal,{x:0,y,z:0,d:d*fit,el,az:az+Math.round((v.az-az)/(Math.PI*2))*Math.PI*2});
    if(immediate)Object.assign(v,goal);
  }
}
function labels(){
  const name=['PWR 02','GREENHOUSE','DOCK 07'][index];
  $('small').textContent=platform.visible?name:['Drone hộ tống','Tàu cứu hộ','Tàu đỗ tại ga'][index];
  $('h1').textContent=view==='aisle'?'KHOANG KHÁCH':view==='cab'?'BUỒNG LÁI':name;
  cab.hidden=!index;
  cab.textContent=view==='cab'?'Toàn cảnh':'Buồng lái';
  detail.textContent=view==='aisle'||view==='cell'?'Toàn cảnh':index?'Khoang khách':'Xem pin';
  seat.textContent=sitting?'Rời ghế lái':'Ngồi ghế lái';
  motion.textContent=index?(open?'Đóng cửa':'Mở cửa'):(spinning?'Dừng cánh quạt':'Chạy cánh quạt');
}
function rotate(on){
  auto=on;orbit.setAttribute('aria-pressed',String(auto));
}
function change(next){
  const animate=!index&&(view==='cell'||next==='cell');
  rotate(false);view=next;sitting=false;
  if(view==='aisle'){walk.value=-3.53;open=true;}
  preset(!animate);labels();
}
function select(i){
  index=i;
  tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',String(j===i)));
  drone.root.visible=i===0;
  deck.scale.setScalar(i?5.75:1);
  shadow.scale.set(i?.42:.84,1,1);
  scene.fog.density=i?.006:.034;
  door=0;open=false;
  trains.forEach(({car,open},j)=>{car.visible=j===i-1;open(0);});
  change('outside');
}
tabs.forEach((button,i)=>button.onclick=()=>select(i));
$('#reset').onclick=()=>change('outside');
orbit.onclick=()=>rotate(!auto);
detail.onclick=()=>change(view==='aisle'||view==='cell'?'outside':index?'aisle':'cell');
cab.onclick=()=>change(view==='cab'?'outside':'cab');
seat.onclick=()=>{rotate(false);sitting=!sitting;preset();labels();};
walk.oninput=()=>{goal.z=Number(walk.value);};
motion.onclick=()=>{
  if(index)open=!open;else spinning=!spinning;
  labels();
};
function resize(){
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  preset(true);
}
window.addEventListener('resize',resize);
resize();select(1);

function zoom(factor){
  goal.d=platform.visible?clamp(goal.d*factor,35,100):clamp(goal.d*factor,index?3.2:.85,index?85:16);
}
function turn(dx,dy){
  goal.az-=dx*.007;goal.el=clamp(goal.el+dy*.006,-1.4,1.45);
}
function move(dx,dy){
  if(platform.visible)return turn(dx,dy);
  const unit=goal.d*.63/innerHeight;
  goal.x-=dx*unit*Math.cos(goal.az);
  goal.z+=dx*unit*Math.sin(goal.az);
  goal.y+=dy*unit;
}
const pointers=new Map();
function separation(){
  const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);
}
canvas.onpointerdown=e=>{
  rotate(false);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);
};
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId);
  if(!old)return;
  const pinch=pointers.size===2?separation():0;
  pointers.set(e.pointerId,e);
  if(pinch)zoom(pinch/Math.max(1,separation()));
  else if(pointers.size===1)(e.buttons===2||e.shiftKey?move:turn)(e.x-old.x,e.y-old.y);
};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-200,200)*.0014));};
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'){change('outside');return;}
  if(view==='aisle'&&(e.code==='KeyW'||e.code==='KeyS')){
    walk.value=clamp(Number(walk.value)+(e.code==='KeyW'?.18:-.18),-3.75,3.75);
    walk.oninput();
  }
});
canvas.onkeydown=e=>{
  const steps={ArrowRight:[20,0],ArrowLeft:[-20,0],ArrowUp:[0,18],ArrowDown:[0,-18]};
  if(steps[e.key]){rotate(false);turn(...steps[e.key]);}
  if(e.key==='+'||e.key==='=')zoom(.9);
  if(e.key==='-')zoom(1.11);
};
renderer.setAnimationLoop(ms=>{
  const dt=Math.min(.08,(ms-previous)/1000);previous=ms;
  if(auto)goal.az+=dt*.31;
  for(const key in v){
    const delta=goal[key]-v[key];
    if(delta!==0)dirty=true;
    v[key]=Math.abs(delta)<.0001?goal[key]:v[key]+delta*(1-Math.exp(-dt*10));
  }
  if(!dirty&&(index?door===Number(open):!spinning))return;
  dirty=false;
  if(!index){
    if(spinning)clock+=dt;
    drone.update(clock,state);
  }else{
    door=clamp(door+dt*(open?1:-1)*1.65,0,1);
    trains[index-1].open(door);
  }
  deck.visible=!platform.visible&&v.y+v.d*Math.sin(v.el)>.02;
  const fov=platform.visible?v.d:35;
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  if(platform.visible){
    camera.position.set(v.x,v.y,v.z);
    camera.rotation.set(v.el,v.az,0,'YXZ');
    renderer.render(scene,camera);
    return;
  }
  const horizontal=v.d*Math.cos(v.el);
  // Account for perspective enlargement of the nearest end of a 14 m car.
  const offset=index?-22*Math.sin(2*v.az)*Math.cos(v.el)/v.d*T.MathUtils.smoothstep(v.d,9,16):0;
  const x=v.x+offset*Math.cos(v.az),z=v.z-offset*Math.sin(v.az);
  camera.position.set(x+horizontal*Math.sin(v.az),v.y+v.d*Math.sin(v.el),z+horizontal*Math.cos(v.az));
  camera.lookAt(x,v.y,z);
  renderer.render(scene,camera);
});
