import * as T from '../../../vendor/three.module.min.js';
import {free,mobile,stepBlocks,mapState} from '../../../src/maps/nexus-layout.js';
const $=id=>document.getElementById(id);
const views=[
 ['Thang MIRAGE',-.56,18.51,0,-4,2.7],
 ['Cầu dẫn quang',-2.1,13.71,.4,-3,3.21],
 ['Khóa gốm',1.83,-4.9,3,-6.45,1.34],
 ['Kho A',-9.37,-24.7,.62,-31.8,3.47],
 ['Kho B',7.12,-34.69,12.87,-30.82,1.52],
 ['Dây chuyền',1.36,-50.7,0,-59,2.59],
 ['Phòng in',-3.88,-74.51,.51,-88.5,2.49],
 ['Buồng Replica',4.57,-88.48,2.58,-92,1.98],
 ['Bàn xóa dữ liệu',-1,-104,-2,-106.1,1.32],
 ['The Architect',1.74,-118.10,0,-131,3.64],
 ['Lõi ruby',3.12,-125.6,0,-131,2.37],
 ['Vòm quỹ đạo',-7.8,-120.65,1,-130,8.88],
 ['Trạm A',-11.94,-129.6,-14,-131,1.26],
 ['Lối thoát',.61,-150.32,0,-153,2.31],
 ['Toàn cảnh in',0,-82.04,0,-92,2.54],
 ['Góc giữ chéo',-2.69,-30.67,9,-31,1.36]
];
const halls=[['Cầu dẫn','Thử laser và cầu xoay'],['Kho A/B','Đổi cửa chớp giữa hai kho'],['Replica','Quét dọc cả bốn buồng in'],['Architect','Thử khóa cửa, chuyển vách và mở giáp'],['Thoát','Lối thoát lên đèo tuyết']];
const clamp=T.MathUtils.clamp;
const phase=z=>z> -16?0:z> -48?1:z> -99?2:z> -149?3:4;
const slide=(v,target,speed)=>v+clamp(Number(target)-v,-speed,speed);
export function start(st,cam,draw){
 const canvas=document.querySelector('canvas'),eye=cam.position,keys=new Set(),joy=new T.Vector2(),panel=$('panel');
 const canReflect=st.reflections;
 let yaw=0,pitch=0,clock=.1,hint='',until=0,point,lastZone=-1,drag,frame=0,prev=performance.now();
 let timer=-10,beam=-10,rotate=-10,seal=false,hot=false,pause=false,bank=0;
 const nav=halls.map(([name],i)=>{
   const el=document.createElement('button');el.innerHTML='<b>0'+(i+1)+'</b>'+name;
   el.onclick=()=>jump(i);$('route').append(el);return el;
 });
 function orient(){cam.rotation.set(pitch,yaw,0,'YXZ')}
 const say=(s,t=3)=>{hint=s;until=clock+t};
 function pose([name,x,z,u,v,y]){
   if(name==='Toàn cảnh in'){cam.fov=69}else cam.fov=65;cam.updateProjectionMatrix();
   panel.hidden=true;
   seal=hot=false;timer=rotate=-10;st.lock=st.printLock=st.override=st.shield=st.swing=0;st.scan=-1;st.slides.fill(0);
   eye.set(x,1.65,z);yaw=Math.atan2(x-u,z-v);pitch=Math.atan2(y-eye.y,Math.hypot(u-x,v-z));
   orient();lastZone=-1;keys.clear();zone();
 }
 function zone(){
   lastZone=phase(eye.z);
   nav.forEach((el,n)=>el.classList.toggle('sel',n===lastZone));
 }
 function jump(i){
   pose(views[[1,3,14,9,13][i]]);
   say(halls[i][1],2.9);
 }
 function option(){
   const z=eye.z;
   if(z> -10)return z> -4?'Thử laser':'Xoay cầu';
   if(z> -16)return '';
   if(z> -48)return 'Đổi cửa chớp A/B';
   if(z> -65)return pause?'Chạy dây chuyền':'Hãm dây chuyền';
   if(z> -97)return clock-timer<6?'Dừng quét':'Thử quét Replica';
   if(z> -113)return 'Mở góc nhìn đấu trường';
   if(z< -149)return 'Trở về thang MIRAGE';
   if(Math.abs(Math.abs(eye.x)-14)<2.25&&Math.abs(z+131)<1.86){
     const a=eye.x<0?0:1;return (st.relay[a]?'Bật trạm ':'Ngắt trạm ')+(a?'B':'A');
   }
   return seal?hot?'Mở lại đấu trường':'OVERRIDE · Mở giáp':'Khóa cửa và dịch vách';
 }
 function act(){
   const z=eye.z,what=option();if(!what)return;
   if(z> -4){beam=clock;st.side=eye.x<0?-1:1;say('Bám mục tiêu',1.8)}
   else if(z> -10){if(z< -8.16)return say('Lùi khỏi mép cầu để thử');rotate=clock;say('Cầu sẽ tự trở lại sau 4 giây')}
   else if(z> -48){bank=1-bank;say('Đang đổi hướng yểm trợ')}
   else if(z> -65){pause=!pause;say(pause?'Đã hãm bộ cấp điện':'Bộ cấp điện đang chạy')}
   else if(z> -97){
    if(clock-timer<6){timer=-10;say('Đã dừng chu kỳ');return}
    if(Math.abs(z+81)<.89||Math.min(z+97,-65-z)<1.26)return say('Rời mép vách kính và cửa trước khi quét');
    timer=clock;say('Khóa phòng · Quét từ trên xuống trong 2,7 giây',3.5);
   }else if(z> -113)jump(3);
   else if(z< -149)jump(0);
   else if(what.endsWith(' A')||what.endsWith(' B')){
    const id=eye.x<0?0:1;st.relay[id]=!st.relay[id];say(st.relay.filter(Boolean).length+' / 2 trạm đã ngắt')
   }else if(!seal){
    if(z> -114||z< -148)return say('Vào sâu hơn để đóng cửa');
    seal=true;say('Hai lối đã khóa · Vách thu vào vòng trong')
   }else if(!hot){hot=true;say('OVERRIDE · Lõi ruby lộ diện')}
   else{seal=hot=false;say('Khôi phục sân và mở cửa')}
 }
 function tick(dt){
   clock+=dt;
   const age=clock-timer,sweep=age>=0&&age<6;
   st.shield=slide(st.shield,sweep&&age<3.6,dt*1.33);
   st.printLock=slide(st.printLock,sweep,dt*1.48);
   st.scan=age>=.8&&age<3.5?age-.8:-1;
   st.lock=slide(st.lock,seal,dt*1.32);st.override=slide(st.override,hot,dt*(hot?.25:.66));
   st.swing=slide(st.swing,clock-rotate<2.7,dt*.84);
   st.shutters[0]=slide(st.shutters[0],!bank,dt*.68);st.shutters[1]=1-st.shutters[0];
   if(!pause)st.press+=dt*1.21;
   const a=clock-beam;st.beam=a<2.72?a+.01:0;
   stepBlocks(st,dt,[eye]);
   const speed=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?7.25:4.14);
   const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))-joy.y;
   const r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joy.x;
   if(f||r){
    const n=Math.max(1,Math.ceil(speed/.12)),m=speed/Math.max(1,Math.hypot(f,r))/n,extra=mobile(st);
    const dx=(r*Math.cos(yaw)-f*Math.sin(yaw))*m,dz=(-r*Math.sin(yaw)-f*Math.cos(yaw))*m;
    for(let i=0;i<n;i++){
     if(free(eye.x+dx,eye.z,extra))eye.x+=dx;
     if(free(eye.x,eye.z+dz,extra))eye.z+=dz;
    }
   }
   if(phase(eye.z)!==lastZone){zone();say(halls[lastZone][1])}
   const name=option(),msg=name?'F　'+name:'';
   if(msg!==point){point=msg;$('action').textContent=point}
   const note=a>=1.8&&a<2.7?'Đã khóa · Né ngang!':clock<until?hint:'';
   if($('note').textContent!==note)$('note').textContent=note;
 }
  function openMenu(kind,force=false){
    if(!force&&!panel.hidden&&panel.dataset.kind===kind){panel.hidden=true;return}
    panel.dataset.kind=kind;panel.hidden=false;panel.replaceChildren();
    const title=document.createElement('small');title.textContent=kind==='views'?'ĐIỂM QUAN SÁT':'TÙY CHỌN HIỂN THỊ';panel.append(title);
    function add(name,cb,flag){
      const el=document.createElement('button');el.textContent=name;el.onclick=cb;
      if(flag!==undefined)el.setAttribute('aria-pressed',String(flag));panel.append(el);
    }
    if(kind==='views')for(const v of views)add(v[0],()=>{pose(v);say(v[0],1.5)});
    else{
      add('Phản chiếu',()=>{st.reflections=!st.reflections&&canReflect;openMenu(kind,true);if(!canReflect)say('Máy này hỗ trợ chế độ kính cơ bản')},st.reflections);
      add('Nhân vật',()=>{st.show=st.show===false;openMenu(kind,true)},st.show!==false);
      add('Ẩn HUD · H',()=>{panel.hidden=true;$('ui').hidden=true;document.getElementById('restore').hidden=false});
      add('Đặt lại map',()=>{Object.assign(st,mapState());bank=0;pause=false;beam=-10;jump(0)});
    }
  }
  function ui(){
    $('ui').hidden=!$('ui').hidden;$('restore').hidden=!$('ui').hidden;
  }
  $('restore').onclick=ui;$('views').onclick=()=>openMenu('views');$('gear').onclick=()=>openMenu('gear');$('action').onclick=act;
  $('lock').onclick=async()=>{try{await canvas.requestPointerLock()}catch{say('Kéo chuột trên khung hình để nhìn quanh')}};
  document.addEventListener('pointerlockchange',()=>{$('lock').textContent=document.pointerLockElement?'Esc · Thả chuột':'Khóa chuột';keys.clear()});
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    keys.add(e.code);
    if(e.code==='KeyF')act();
    if(e.code==='KeyH')ui();
    if(e.code==='Escape')panel.hidden=true;
    if(/^Digit[1-5]$/.test(e.code))jump(Number(e.code.slice(-1))-1);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{keys.clear();joy.set(0,0);drag=null});
  function pan(x,y){
    yaw-=x*.00335;pitch=clamp(pitch-y*.00335,-1.47,1.47);orient();
  }
  canvas.onpointerdown=e=>{
    panel.hidden=true;if(document.pointerLockElement)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId];
  };
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag[2]||document.pointerLockElement)return;
    pan(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY,e.pointerId];
  };
  canvas.onlostpointercapture=()=>drag=null;
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)pan(e.movementX,e.movementY)});
  const stick=$('stick');
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return;
    const r=stick.getBoundingClientRect();
    joy.set((e.clientX-r.left-46)/31,(e.clientY-r.top-46)/31).clampLength(0,1);
    stick.firstChild.style.transform='translate('+joy.x*30+'px,'+joy.y*30+'px)';
  };
  stick.onlostpointercapture=()=>{joy.set(0,0);stick.firstChild.style.transform='none'};
  function render(now){
    tick(Math.min(.08,(now-prev)/1000));prev=now;draw(clock);
    if(!frame++)$('waiting').hidden=true;
    requestAnimationFrame(render);
  }
 pose(views[9]);say('Kéo để nhìn quanh · Chọn 01 để đi từ thang MIRAGE',5);tick(0);
 if(!CHECK)requestAnimationFrame(render);
 return {eye,act,jump,tick,keys,pose,views,option};
}
