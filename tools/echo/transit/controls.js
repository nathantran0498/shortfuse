import * as T from '../../../vendor/three.module.min.js';
import {missions,cars,center,allowed,ground,roofAccess,roof,ladders,phaseIndex,phaseStart,entrances} from '../../../src/maps/transit-layout.js';
const clamp=T.MathUtils.clamp,$=id=>document.getElementById(id);
const places=['Bẻ ghi','Cắt đuôi','Giải mã','Cầu cạn','MIRAGE'];
const titles=['Ga kiểm tra','Hầm xuyên núi','Toa dữ liệu','Cầu tuyết','Ga số 0'];
const str=(el,v)=>{if(el.textContent!==v)el.textContent=v};
const off=(el,v)=>{if(el.hidden!==v)el.hidden=v};
const A=new T.Vector3(),eye=new T.Vector3(),keys=new Set(),joy={x:0,y:0};
const tap=()=>matchMedia('(pointer:coarse)').matches;
export function survey(map,cam,renderer,scene){
  const canvas=renderer.domElement;
  let mode='home',previous='home',step=0,clock=0,local=0,time=0,dist=0,split=0,up=false,duck=false,crouch=false,
    yaw=0,pitch=0,free=0,saveDist=0,angle=2.52,tilt=.32,radius=21,cut=false,paused=false,until=0,canAct=false,ladder=false,look=null;
  const nav=places.map((name,i)=>{
    const btn=document.createElement('button');
    btn.innerHTML='<small>'+(i===4?'00':'0'+(i+1))+'</small><span>'+name+'</span>';
    btn.onclick=()=>jump(i);btn.title=name;$('phases').append(btn);return btn;
  });
  const focus=Array.from({length:7},(_,i)=>{
    const btn=document.createElement('button');btn.textContent=i?'0'+i+'  '+cars[i]:'Toàn tàu';
    btn.onclick=()=>{free=i;tilt=cut?1.19:i?.32:.39;radius=i?19:76;angle=i?2.35:1.2;sync()};
    $('coach').append(btn);return btn;
  });
  const lid=document.createElement('button');lid.onclick=()=>{cut=!cut;tilt=cut?1.26:.34;sync()};$('coach').append(lid);
  function toast(s,duration=2.6){str($('toast'),s);until=clock+duration}
  function sync(){
    const home=mode==='home',orbit=mode==='orbit',walk=mode==='walk',phase=phaseIndex(step);
    $('hud').classList.toggle('home',home);
    for(const id of ['home','orbit','hint'])off($(id),home);
    off($('intro'),!home);off($('coach'),!orbit);
    for(const id of ['target','reticle','pad','duck'])off($(id),!walk);
    off($('info'),home);off($('fbar'),true);off($('warn'),true);
    if(!walk){until=0;off($('toast'),true)}
    str($('orbit'),orbit?'Trở lại':'Đoàn tàu');
    $('freeze').classList.toggle('stopped',paused);
    $('freeze').setAttribute('aria-label',paused?'Tiếp tục chuyển động':'Dừng chuyển động');
    str(lid,cut?'Lắp mái · X':'Ẩn mái · X');
    lid.classList.toggle('on',cut);
    focus.forEach((b,i)=>b.classList.toggle('on',free===i));
    nav.forEach((b,i)=>b.classList.toggle('on',walk&&i===phase));
    str($('zone'),orbit?'HELIOS   /   HLX 7749':(phase===4?'00':'0'+(phase+1))+'   /   '+titles[phase]);
    str($('objective'),orbit?(free?'0'+free+'   '+cars[free]:'Đoàn tàu sáu toa'):missions[step][4]);
    str($('tip'),orbit?(tap()?'Vuốt để xoay · Chụm để thu phóng':'Kéo để xoay · Cuộn để thu phóng'):missions[step][5]);
    str($('hint'),orbit?'Chọn toa để xem gần    ·    X ẩn mái    ·    M trở lại    ·    H ẩn giao diện':
      'WASD di chuyển   ·   Shift chạy   ·   Kéo để nhìn   ·   F tương tác   ·   C cúi   ·   M xem tàu   ·   H ẩn giao diện');
    renderer.shadowMap.needsUpdate=true;
  }
  function release(){
    if(document.pointerLockElement)document.exitPointerLock();
    keys.clear();look=null;joy.x=joy.y=0;$('pad').firstChild.style.transform='none';
  }
  function jump(i){
    release();mode='walk';step=phaseStart[i];up=duck=crouch=paused=false;split=time=dist=local=until=0;
    $('duck').classList.remove('on');off($('hud'),false);
    const [x,y,z,...to]=entrances[i];
    eye.set(x,y+1.64,z);cam.position.copy(eye);cam.lookAt(...to);
    cam.rotation.reorder('YXZ');yaw=cam.rotation.y;pitch=cam.rotation.x;
    sync();
  }
  function toggle(){
    release();
    if(mode==='orbit'){mode=previous;dist=saveDist}
    else{saveDist=dist;previous=mode;mode='orbit';free=1;angle=2.48;radius=20;tilt=.32;cut=false}
    sync();
  }
  function inspect(){
    if(mode!=='walk')return;
    const [id,x,y,z]=missions[step];
    const height=ground(eye.x,eye.z,step,up);
    ladder=step>=4&&step<=5&&roofAccess(eye.x,eye.z);
    const near=Math.hypot(x-eye.x,z-eye.z);
    canAct=ladder||step===11||!up&&Math.abs(eye.y-y)<1.9&&near<2.19&&
      !(step===2&&local<5)&&!(step===3&&(eye.x< -1.95||local<1.6));
    off($('fbar'),!canAct);
    if(canAct)str($('verb'),ladder?(up?'Xuống khoang':'Leo lên nóc'):missions[step][4]);
    let aim=[x,y,z];
    if(up)aim=[0,roof+.17,68];
    if(step===0&&height<3.11){
      const start=eye.z>=79?1:-1;
      aim=Math.abs(eye.x+20)>1.57||Math.abs(eye.z-79)>13.19?[-20,.41,79+13.39*start]:[-20,3.5,79+4.7*start];
      if(eye.x<-24&&eye.z<94&&eye.z>66){
        aim=[-25.58,.41,66];str($('tip'),'Qua hầm rồi lên cầu thang phía bắc');
      }else str($('tip'),'Theo cầu thang lên buồng kính');
    }else if(step===1&&height>0){
      aim=[-20,.56,92.64];str($('tip'),'Xuống cầu thang rồi tới cần ghi');
    }else if(step===2&&local<5)str($('tip'),'Đoàn tàu đang vào ga');
    else if(step===3&&local<1.6)str($('tip'),'Đang hạ cầu');
    else if(step===4)str($('tip'),'Lối trong toa hoặc leo thang lên nóc');
    else if(step===8)str($('tip'),'Theo đèn tam giác ở đầu toa');
    else str($('tip'),missions[step][5]);
    const dz=(40+eye.z%40-dist%40)%40;
    const low=up&&(dz<19||dz>39.4);
    off($('warn'),!low);
    if(low)str($('warn'),crouch?'Đã cúi · Giữ thấp người':'⚠   Dầm thấp · Cúi người');
    off($('target'),canAct&&!ladder||step===11);
    const distance=Math.hypot(aim[0]-eye.x,aim[2]-eye.z);
    A.set(...aim).applyMatrix4(cam.matrixWorldInverse);
    const behind=A.z>=0;
    A.applyMatrix4(cam.projectionMatrix);
    const xx=behind?(A.x>0?-.89:.89):clamp(A.x,-.89,.89),yy=behind?0:clamp(A.y,-.57,.55);
    $('target').style.left=(50+50*xx)+'%';$('target').style.top=(50-50*yy)+'%';
    str($('arrow'),behind||Math.abs(A.x)>.89?(xx<0?'‹':'›'):A.y<-.57?'↓':A.y>.55?'↑':'•');
    str($('distance'),Math.ceil(distance)+' m');
  }
  function act(){
    if(mode!=='walk')return;
    inspect();if(!canAct)return;
    if(ladder){
      const z=ladders.find(z=>Math.abs(z-eye.z)<1.21);
      up=!up;eye.set(0,up?roof+1.64:1.64,z-.32);pitch=up?-.15:0;
      toast(up?'Cúi khi gặp dầm có đèn vàng':'Đã xuống khoang');return;
    }
    if(step===11){jump(0);return}
    step++;local=0;
    if(step===2)toast('Đã bẻ ghi · Đường 02');
    if(step===4){dist=0;yaw=pitch=0;toast('Tàu rời ga · Có thể leo thang ở toa 06')}
    if(step===6){paused=false;split=1;yaw=Math.PI;pitch=-.1;toast('Khớp nối đã nhả · Hai toa cuối tách khỏi tàu',3.4)}
    if(step===8)toast('Loa trần  /  “Cuối toa! Gạt cầu dao tròn!”',3.35);
    if(step===10)toast('Cầu cạn · Griffin đang bay bên phải');
    if(step===11){yaw=pitch=0;toast('MIRAGE   /   GA 00')}
    sync();
  }
  function move(dt){
    const key=(...codes)=>codes.some(c=>keys.has(c));
    const low=up&&Math.min((40+eye.z%40-dist%40)%40,(40+dist%40-eye.z%40)%40)<.89;
    crouch=duck||key('ControlLeft','ControlRight','KeyC')||low;
    const speed=(crouch?2.46:key('ShiftLeft','ShiftRight')?7.46:4.91)*dt;
    const a=+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+joy.x,b=+key('KeyS','ArrowDown')-key('KeyW','ArrowUp')+joy.y;
    const amount=speed/Math.max(1,Math.hypot(a,b));
    const dx=(Math.cos(yaw)*a+Math.sin(yaw)*b)*amount,dz=(Math.cos(yaw)*b-Math.sin(yaw)*a)*amount;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));
    for(let j=0;j<n;j++){
      const ok=(x,z)=>allowed(x,z,step,up,map.blocks)&&
        Math.abs(ground(x,z,step,up)-ground(eye.x,eye.z,step,up))<.17&&
        !(step===3&&local<1.6&&x> -5.3);
      if(ok(eye.x+dx/n,eye.z))eye.x+=dx/n;
      if(ok(eye.x,eye.z+dz/n))eye.z+=dz/n;
    }
    const base=ground(eye.x,eye.z,step,up);
    eye.y=low?base+1.02:T.MathUtils.damp(eye.y,base+(crouch?1.02:1.64),18,dt);
    cam.position.copy(eye);cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld();
    inspect();
  }
  function draw(dt){
    clock+=dt;
    const moving=mode!=='walk'||step>=4&&step<11;
    if(!paused){
      time+=dt;
      if(moving)dist+=dt*(mode==='home'?6:mode==='orbit'?9:13);
    }
    if(mode==='walk'){
      local+=dt;
      if(mode==='walk'&&split>0){split=Math.max(0,split-dt/4.7);if(!split)renderer.shadowMap.needsUpdate=true}
      move(dt);
    }else if(mode==='home'){
      const vertical=cam.aspect<1;
      cam.position.set(vertical?11.2:9.32,vertical?4.38:3.22,vertical?-22.7:-17.9);
      cam.lookAt(vertical?1.41:-2.44,vertical?-1.44:.48,vertical?-3.59:-2.3);
    }else{
      const z=free?center(free)-(free===1?1:0):44;
      const r=radius*Math.max(1,.94/cam.aspect);
      cam.position.set(r*Math.sin(angle)*Math.cos(tilt),1.3+r*Math.sin(tilt),z+r*Math.cos(angle)*Math.cos(tilt));
      cam.lookAt(0,1.22,z);
    }
    const fov=mode==='home'?cam.aspect<1?65:55:mode==='orbit'?55:68;
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    map.update({step,time,local,dist,view:cam.position,hero:mode!=='walk',split,cut:mode==='orbit'&&cut});
    off($('toast'),clock>=until);
    if(step===2&&local>=5&&local-dt<5||step===3&&local>=1.6&&local-dt<1.6)renderer.shadowMap.needsUpdate=true;
  }
  $('home').onclick=()=>{release();paused=false;mode='home';sync()};
  $('start').onclick=()=>jump(0);$('orbit').onclick=$('train').onclick=toggle;
  $('freeze').onclick=()=>{paused=!paused;sync()};$('fbar').onclick=act;
  $('duck').onclick=()=>{duck=!duck;$('duck').classList.toggle('on',duck)};
  $('screen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>toast('Trình duyệt đang giới hạn toàn màn hình'))};
  if(!document.fullscreenEnabled)off($('screen'),true);
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey)return;
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
    keys.add(e.code);if(e.repeat)return;
    if(/^Digit[1-5]$/.test(e.code))jump(+e.code.at(-1)-1);
    if(e.code==='KeyH')off($('hud'),!$('hud').hidden);
    if(e.code==='KeyF')act();
    if(e.code==='KeyM')toggle();
    if(e.code==='KeyX'&&mode==='orbit')lid.click();
    if(e.code==='Space')$('freeze').click();
    if(e.code==='Escape')off($('hud'),false);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',release);
  const fingers=new Map();let lastD=0;
  canvas.onpointerdown=e=>{
    if(mode==='home')return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,[e.clientX,e.clientY]);look=e.pointerId;lastD=0;
  };
  canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId);if(e.pointerId===look)look=null;lastD=0};
  canvas.ondblclick=()=>{if(mode==='walk'&&!tap())canvas.requestPointerLock?.()};
  const zoom=a=>{radius=clamp(radius*a,free?5.8:32,free?50:140)};
  canvas.onwheel=e=>{if(mode==='orbit')zoom(Math.exp(e.deltaY*.0012))};
  canvas.onpointermove=e=>{
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if(fingers.size===2&&mode==='orbit'){
      const [a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(d&&lastD)zoom(lastD/d);lastD=d;return;
    }
    if(look!==e.pointerId&&document.pointerLockElement!==canvas)return;
    if(mode==='orbit'){angle-=e.movementX*.006;tilt=clamp(tilt+e.movementY*.006,-.05,1.55)}
    if(mode==='walk'){
      const k=tap()?.005:.0036;
      yaw-=e.movementX*k;pitch=clamp(pitch-e.movementY*k,-1.48,1.48);
    }
  };
  const pad=$('pad');
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)};
  pad.onpointermove=e=>{
    if(!pad.hasPointerCapture(e.pointerId))return;
    const t=pad.getBoundingClientRect(),x=e.clientX-t.left-t.width/2,y=e.clientY-t.top-t.height/2;
    const size=Math.max(t.width*.36,Math.hypot(x,y));joy.x=x/size;joy.y=y/size;
    pad.firstChild.style.transform='translate('+joy.x*29+'px,'+joy.y*29+'px)';
  };
  pad.onlostpointercapture=()=>{joy.x=joy.y=0;pad.firstChild.style.transform='none'};
  sync();off($('hud'),false);off($('loading'),true);
  return {jump,draw,act,toggle,eye,keys,get state(){return {mode,step,up,canAct,ladder,dist,local}}};
}
