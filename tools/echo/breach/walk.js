import * as T from '../../../vendor/three.module.min.js';
import {slide} from '../../../src/maps/breach-shutters.js';
import {buildBreach} from '../../../src/maps/breach.js';
import {walls,movable,level,devices,doors,stops,yard,truckX} from '../../../src/maps/breach-layout.js';
import {breachTiming} from '../../../src/modes/campaign/echo-breach.js';
const $=s=>document.querySelector(s),dom=$('#scene'),fx=$('#fx'),pen=fx.getContext('2d'),radar=$('#radar').getContext('2d');
const clamp=T.MathUtils.clamp,el=id=>document.getElementById(id);
const byId=Object.fromEntries(devices.map(a=>[a[0],a]));
const labels=['Cổng an ninh','Sân liên lạc','Phòng điều khiển','Bãi hàng'];
const scene=new T.Scene(),cam=new T.PerspectiveCamera(67,1,.055,440);
let renderer,map,W,H,player=new T.Vector3(),yaw=0,pitch=0,wide=false,orbit=1.12,zoom=1,focus=0,clock=0,last=0,phase=0,manual=false;
const state={},keys=new Set(),pad={x:0,y:0};
let goals=[],active=null,timeout=0,open={},boxes=[];
function dimensions(){
  W=innerWidth;H=innerHeight;fx.width=W;fx.height=H;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2450000/(W*H))));renderer.setSize(W,H,false);
  cam.aspect=W/H;cam.updateProjectionMatrix();
}
function notify(msg){el('status').textContent=msg;el('status').hidden=false;timeout=clock+3.2}
function header(){
  el('hint').textContent=wide?'Kéo để xoay  ·  Cuộn để phóng to  ·  Chọn khu vực để đi thử  ·  M để quay lại':
    'W A S D di chuyển    ·    Kéo chuột để nhìn    ·    Shift chạy    ·    F tương tác    ·    1 – 4 đổi khu    ·    H ẩn giao diện';
  $('h1').textContent=wide?'Tổng thể căn cứ':labels[phase];
  for(const [i,b] of [...document.querySelectorAll('nav button')].entries())b.classList.toggle('selected',!wide&&i===phase);
  el('map').textContent=wide?'Trở về · M':'Bản đồ · M';
  el('radar').hidden=wide;el('dot').hidden=wide;el('stick').hidden=wide;
}
function start(i){
  const p=stops[i];player.set(p.x,level(p.x,p.z)+1.64,p.z);
  cam.position.copy(player);cam.lookAt(...p.look);cam.rotation.reorder('YXZ');yaw=cam.rotation.y;pitch=cam.rotation.x;
  phase=i;wide=false;manual=false;
  Object.assign(state,{side:i>0,drive:i>0?1:0,driving:false,A:i>1,B:i>1,
    link:i===3,west:true,shift:0,down:i===3,move:0,lift:i===3?1:0,tunnel:false});
  open={};el('status').hidden=true;header();simulate(0,true);guide();
}
function toggle(){wide=!wide;orbit=W<H?.17:1.12;focus=-3;zoom=1;header()}
function simulate(dt,immediate=false){
  if(state.driving)state.drive=clamp(state.drive+dt/8,0,1);
  const z=67-22*state.drive;
  map.truck.position.z=z;
  if(state.shift>0)state.shift=Math.max(0,state.shift-dt);
  if(state.move>0){
    state.move=Math.max(0,state.move-dt);
    const u=clamp((4.8-state.move)/3.6,0,1),s=u*u*(3-2*u);
    state.lift=state.down?s:1-s;
    if(!state.move){player.z=-26;phase=state.down?3:2;header()}
  }
  map.elevator.position.y=yard*state.lift;
  const target={main:state.driving||state.drive>0,side:state.side,control:state.A&&state.B,
    west:state.shift>0||!state.west,east:state.shift>0||state.west,
    front:state.link&&!state.move&&!state.down,rear:state.down&&!state.move,tunnel:state.tunnel};
  const closed=[];
  for(const [id,value] of Object.entries(target)){
    const door=map.shutters[id],dim=doors[id],h=dim[4];
    // Do not close a shutter through a person crossing the opening.
    if(!immediate&&!value&&open[id]>.45&&Math.abs(player.x-dim[0])<dim[2]/2+.36&&Math.abs(player.z-dim[1])<dim[3]/2+.36)continue;
    if(immediate)open[id]=+value;
    else open[id]=clamp(open[id]+dt*(value?1:-1)*.93,0,1);
    slide(door,open[id],h,id==='rear'||id==='tunnel'?yard:0);
    if(open[id]*h<1.96)closed.push(id);
  }
  boxes=movable({closed,truck:z});
}
function act(){
  if(!active||wide)return;
  const id=active[0];
  if(id==='truck'){state.driving=true;notify('Barie đang mở · Đi theo sau xe tải')}
  if(id==='post')state.side=true;
  if(id==='A'||id==='B'){state[id]=true;notify(state.A&&state.B?'Hai trạm đã ngắt · Cửa CONTROL mở':id==='A'?'Đã tắt đèn quét':'Đã cắt liên lạc')}
  if(id==='link'){state.link=true;notify('Đã kết nối · Cửa thang nâng mở')}
  if(id==='shutter'&&!state.shift){state.west=!state.west;state.shift=breachTiming.shutter;notify('Đang chuyển tấm chắn sang phía '+(state.west?'tây':'đông'))}
  if(id==='lift'&&!state.move){state.down=!state.down;state.move=4.8;player.z=-26;player.x=0;pitch=0;yaw=state.down?0:Math.PI}
  if(id==='tunnel'){state.tunnel=true;notify('Đã mở đường tới nhà ga TRANSIT')}
  guide();
}
function guide(){
  const z=player.z;
  if(!state.move){
    const i=z>38?0:z>2?1:z<-30||state.down?3:2;
    if(i!==phase){phase=i;header()}
  }
  let msg='',ids=[];
  if(!phase){
    if(z<51){msg='Qua kho kiểm tra tới sân liên lạc';ids=[]}
    else if(!state.side&&!state.driving&&!state.drive){msg='Đi sau xe tải hoặc mở cửa phụ';ids=['truck','post']}
    else {msg=state.side?'Qua cửa phụ bên phải':'Theo xe qua cổng kiểm soát';if(!state.side)ids=['post']}
  }else if(phase===1){
    ids=['A','B'].filter(k=>!state[k]);msg=ids.length?'Vô hiệu hóa trạm báo động  ·  '+(2-ids.length)+'/2':'Vào phòng CONTROL giữa hai tháp';
  }else if(phase===2){
    ids=state.link?['lift','shutter']:['link','shutter'];
    msg=state.link?'Dùng thang nâng xuống bãi hàng':'Kết nối máy trạm phía sau vách kính';
  }else{
    ids=state.tunnel?[]:['tunnel'];msg=state.tunnel?'Khảo sát đường hầm TRANSIT':'Đi vòng qua Sentinel tới cửa hầm';
    if(state.down&&z>=-30)msg='Rời thang nâng về phía bãi hàng';
  }
  if(state.move){msg='Thang nâng đang di chuyển';ids=[]}
  if(wide)msg='Từ đèo tuyết xuống hầm nhà ga · Đã ẩn mái';
  el('task').textContent=msg;
  goals=ids.map(id=>byId[id]);
  if(state.down&&z< -30&&!state.move)goals.push(byId.lift);
  if(state.down&&z>=-30&&!state.move)goals=[byId.lift];
  const near=g=>Math.hypot(player.x-g[2],z-g[3]);
  active=wide?null:goals.slice().sort((a,b)=>near(a)-near(b)).find(g=>near(g)<(g[0]==='lift'?2.6:2.16)&&!(g[0]==='shutter'&&state.shift)&&!(g[0]==='lift'&&z< -30));
  el('action').hidden=!active;
  if(active)el('action').textContent='F  ·  '+(active[0]==='lift'?(state.down?'Đi lên':'Đi xuống'):active[1]);
}
function can(x,z){
  const hit=([a,b,w,d])=>Math.abs(a-x)<w*.5+.33&&Math.abs(b-z)<d*.5+.33;
  return Math.abs(x)<30&&Math.abs(z)<88&&!walls.some(hit)&&!boxes.some(hit);
}
function walk(dt){
  const key=(a,b)=>Number(keys.has('Key'+a)||keys.has('Arrow'+b));
  let dx=key('D','Right')-key('A','Left')+pad.x,dz=key('S','Down')-key('W','Up')+pad.y;
  const s=Math.min(dt,.13)*(keys.has('ShiftLeft')||keys.has('ShiftRight')?7.4:4.8)/Math.max(1,Math.hypot(dx,dz));
  const mx=(dx*Math.cos(yaw)+dz*Math.sin(yaw))*s,mz=(dz*Math.cos(yaw)-dx*Math.sin(yaw))*s;
  if(!state.move){
    const n=Math.max(1,Math.ceil(s/.14));
    for(let i=0;i<n;i++){
      const x=player.x+mx/n;
      if(can(x,player.z))player.x=x;
      const z=player.z+mz/n;
      if(can(player.x,z))player.z=z;
    }
    const truckZ=map.truck.position.z;
    if(state.driving&&state.drive<1&&Math.abs(player.x-truckX)<1.82&&Math.abs(player.z-truckZ)<4.06){
      player.z=truckZ-4.08;
    }
  }
  player.y=1.64+level(player.x,player.z,map.elevator.position.y);
}
function draw(){
  pen.clearRect(0,0,W,H);
  if(wide){
    for(let i=0;i<4;i++){
      const q=new T.Vector3(0,4,[61,20,-11,-54][i]).project(cam);
      const x=W*(q.x+1)/2,y=H*(1-q.y)/2;
      pen.font='600 13px Be';pen.fillStyle='#0a1729e8';pen.fillRect(x-16,y-13,33,26);pen.fillStyle='#9efbef';pen.textAlign='center';pen.fillText('0'+(i+1),x,y+4);
    }
    return;
  }
  radar.clearRect(0,0,400,400);
  radar.save();radar.translate(200,200);radar.beginPath();radar.arc(0,0,192,0,Math.PI*2);radar.clip();radar.fillStyle='#061323d9';radar.fillRect(-205,-205,410,410);
  radar.save();radar.rotate(yaw);radar.scale(6.3,6.3);radar.translate(-player.x,-player.z);
  for(const [x,z,w,d,h,id] of [...walls,...boxes]){
    radar.fillStyle=['gate','console'].includes(id)?'#ff9753':id==='boss'?'#eb6549':'#7e95ac';
    radar.fillRect(x-w/2,z-d/2,Math.max(.32,w),Math.max(.32,d));
  }
  for(const [id,txt,x,z] of goals){
    const dist=Math.hypot(x-player.x,z-player.z),p=new T.Vector3(x,level(x,z,map.elevator.position.y)+2.5,z).project(cam);
    const txtpin=['A','B'].includes(id)?id+'  ·  ':'';
    const dir=clamp(26/Math.max(dist,.01),0,1);
    radar.fillStyle='#84ffec';radar.beginPath();radar.arc(player.x+dir*(x-player.x),player.z+dir*(z-player.z),1.14,0,Math.PI*2);radar.fill();
    if(p.z>1||p.z< -1||dist<2.6||dist>65||id==='lift'&&phase===3)continue;
    const px=W*(1+p.x)/2,py=H*(1-p.y)/2;
    pen.save();pen.translate(px,py);pen.rotate(Math.PI*.25);
    pen.fillStyle='#0d2234ce';pen.fillRect(-6,-6,12,12);pen.strokeStyle='#90ffe8';pen.lineWidth=1.7;pen.strokeRect(-6,-6,12,12);
    pen.rotate(-Math.PI*.25);pen.font='600 12px Be';pen.fillStyle='#edffff';pen.shadowColor='#0c1329';pen.shadowBlur=3;pen.textAlign='center';
    const str=txtpin+Math.round(dist)+' m';pen.fillText(str,0,-15);pen.restore();
  }
  radar.restore();radar.fillStyle='#9efbec22';radar.beginPath();radar.moveTo(0,0);radar.arc(0,0,186,-2.23,-.91);radar.fill();
  radar.fillStyle='#fff';radar.beginPath();radar.moveTo(0,-17);radar.lineTo(13,13);radar.lineTo(0,7);radar.lineTo(-13,13);radar.fill();radar.restore();
  radar.strokeStyle='#c6f1f4ad';radar.lineWidth=3;radar.beginPath();radar.arc(200,200,190,0,Math.PI*2);radar.stroke();
}
function hud(off){for(const e of document.querySelectorAll('header,#right,nav,#hint,#dot,#fx,#action,#status,#stick'))e.style.visibility=off?'hidden':''}
let hidden=false;
function frame(now){
  const dt=Math.min(.12,(now-last)*.001||0);last=now;
  if(!manual){
    clock+=dt;
    if(wide){
      const portrait=W<H;
      const f=zoom*(portrait?1.49:1.29)*Math.max(1,(portrait?.53:1.21)*H/W);
      cam.position.set(75*Math.sin(orbit)*f,107*f,focus+75*Math.cos(orbit)*f);cam.lookAt(0,0,focus);
    }else{simulate(dt);walk(dt);cam.position.copy(player);cam.rotation.set(pitch,yaw,0,'YXZ')}
    guide();map.update(clock,cam.position,wide,wide,state);renderer.render(scene,cam);draw();
    if(timeout<clock)el('status').hidden=true;
  }
  requestAnimationFrame(frame);
}
function listen(){
  window.addEventListener('resize',dimensions);
  for(const [i,name] of labels.entries()){
    const b=document.createElement('button');b.innerHTML='<em>0'+(i+1)+'</em>'+name;
    b.onclick=()=>start(i);$('nav').append(b);
  }
  window.addEventListener('keydown',e=>{
    keys.add(e.code);if(e.repeat)return;
    if(e.code==='KeyM')toggle();
    if(e.code==='KeyF')act();
    if(e.code==='KeyH'){hidden=!hidden;hud(hidden)}
    if(/^Digit[1234]$/.test(e.code))start(+e.code.slice(-1)-1);
    if(e.code==='Escape'&&wide)toggle();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();pad.x=pad.y=0});
  el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Dùng chế độ toàn màn hình của trình duyệt')}};
  el('map').onclick=toggle;el('action').onclick=act;
  let drag=null;
  dom.onpointerdown=e=>{dom.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
  dom.onpointermove=e=>{
    if(!drag&&!document.pointerLockElement)return;
    const dx=document.pointerLockElement?e.movementX:e.clientX-drag[0],dy=document.pointerLockElement?e.movementY:e.clientY-drag[1];
    if(wide){orbit-=dx*.006;focus=clamp(focus+dy*.175,-75,75)}
    else {yaw-=dx*.004;pitch=clamp(pitch-dy*.004,-1.46,1.46)}
    if(drag)drag=[e.clientX,e.clientY];
  };
  dom.onlostpointercapture=()=>{drag=null};
  dom.ondblclick=()=>{if(dom.requestPointerLock&&!wide)dom.requestPointerLock()?.catch(()=>{})};
  dom.onwheel=e=>{if(wide)zoom=clamp(zoom*Math.exp(e.deltaY*.001),.18,2)};
  const stick=el('stick');
  stick.onpointerdown=e=>stick.setPointerCapture(e.pointerId);
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return;
    const rect=stick.getBoundingClientRect(),x=e.clientX-rect.left-47,y=e.clientY-rect.top-47,f=Math.max(31,Math.hypot(x,y));
    pad.x=x/f;pad.y=y/f;stick.firstChild.style.transform='translate('+31*pad.x+'px,'+31*pad.y+'px)';
  };
  stick.onlostpointercapture=()=>{pad.x=pad.y=0;stick.firstChild.style.transform='none'};
}
async function boot(){
  renderer=new T.WebGLRenderer({canvas:dom,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  await Promise.all([400,600,800].map(i=>document.fonts.load(i+' 90px Be')));
  map=await buildBreach(scene,k=>MEDIA[k],MEDIA.tank);
  listen();dimensions();start(0);el('load').hidden=true;document.body.dataset.ready=1;
  if(DEV_EXPORT){
    window.lab={map,scene,cam,start,simulate,act,guide,player,walk,keys,state,can,step(t){simulate(t);guide()},
      get stats(){return {...renderer.info.render}},get active(){return active?.[0]},
      shot(i,pos,look,t=0,cut=false){
        if(i>=0)start(i);manual=true;hud(true);
        cam.position.set(...pos);cam.lookAt(...look);map.update(t,cam.position,cut,cut,state);
        renderer.render(scene,cam);
      },
      image(){return dom.toDataURL('image/jpeg',.93).split(',')[1]}
    };
    await import('./export.js').then(m=>m.enable(window.lab));
  }
  requestAnimationFrame(frame);
}
boot().catch(e=>{console.error(e);el('progress').textContent='Không dựng được cảnh. '+e.message});
