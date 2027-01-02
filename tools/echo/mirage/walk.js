import * as T from '../../../vendor/three.module.min.js';
import {approaches,cart,move,floor,cols,halls} from '../../../src/maps/mirage-layout.js';
import {mapState} from '../../../src/maps/mirage.js';
const $=id=>document.getElementById(id);
const views=[
  ['Sân ga',-4.97,20,-1,11,1.96],['Đầu tàu',-7.45,5.5,-12,13,1.55],
  ['Giếng trời',5.15,-13.82,0,-24,3.46],['A · Bước chân',-17.32,-21.94,-23,-24.13,2],
  ['B · Giọng nói',18.92,-27.44,23,-24,2.06],['C · Điểm mù',-2.21,-41.31,0,-47,2],
  ['Bàn thí nghiệm',-20.12,-27.54,-21.64,-29.54,1.45],['Ba làn',-2.6,-61.49,.45,-72,2.44],
  ['Máy chiếu',1.42,-71.28,-.7,-76,2.41],['Đấu trường',-2.1,-99.27,0,-114,3.43],
  ['Alpha',-.44,-118,-7.35,-123.77,1.32],['Beta',11,-119.5,7.35,-123.77,4.92],
  ['Ban công',-11,-120.41,4,-112,1.9],['Thang NEXUS',0,-136.73,0,-142,1.8]
];
const clamp=T.MathUtils.clamp;
function near(eye,x,z){return Math.hypot(eye.x-x,eye.z-z)}
const phase=z=>z> -7?0:z> -57?1:z> -92?2:z> -133?3:4;
const slide=(v,target,speed)=>v+clamp(Number(target)-v,-speed,speed);
export function start(st,cam,draw){
  const canvas=document.querySelector('canvas'),eye=cam.position,keys=new Set(),joy=new T.Vector2(),panel=$('panel');
  const canReflect=st.reflections;
  let yaw=0,pitch=0,clock=.1,hint='',until=0,point,lastZone=-1,drag,frame=0,prev=0;
  const nav=halls.map(([name],i)=>{
    const el=document.createElement('button');el.innerHTML='<b>0'+(i+1)+'</b>'+name;
    el.onclick=()=>jump(i);$('route').append(el);return el;
  });
  const say=(s,t=3)=>{hint=s;until=clock+t};
  function pose([name,x,z,u,v,y]){
    panel.hidden=true;st.end=-10;st.descent=0;
    if(z< -88){st.door=1;st.unlocked=true}
    eye.set(x,1.65+floor(x,z),z);yaw=Math.atan2(x-u,z-v);
    pitch=Math.atan2(y-eye.y,Math.hypot(u-x,v-z));
    orient();lastZone=-1;keys.clear();joy.set(0,0);
  }
  function orient(){cam.rotation.set(pitch,yaw,0,'YXZ')}
  function jump(i){pose(views[[0,2,7,9,13][i]]);say(halls[i][1],2.4)}
  function tip(){
    if(lastZone===0)return st.on?'Qua cổng soát vé để tới sảnh kính':st.t===1?'Đóng cầu dao bên phải cổng':st.running?'Theo xe nguồn trong vòng 3 m':'Hộp nguồn ở cạnh toa 01';
    if(lastZone===1)return 'A · Bước chân　　 B · Giọng nói　　 C · Lối sang kiểm định';
    if(lastZone===2)return st.unlocked?'Cửa Gemini đã mở':'Van sương bên phải mỗi làn · Đầu đọc thẻ ở cửa cuối';
    if(lastZone===3)return 'Thử bàn kiểm định và hai trụ sáng màu';
    return 'Thử bảng điều khiển thang NEXUS';
  }
  function nearest(){
    let best,dist=2.48;
    for(const o of approaches){
      const d=near(eye,o.x,o.z);
      if(o.id==='power'&&Math.abs(eye.z-17)>1.13)continue;
      if(d>=dist||lastZone!==phase(o.z))continue;
      if(o.id==='power'&&st.running||o.id==='breaker'&&st.on||o.id==='card'&&st.unlocked)continue;
      if(o.id==='end'&&clock-st.end<5)continue;
      best=o;dist=d;
    }
    return best;
  }
  function act(){
    const o=nearest();if(!o)return;
    const id=o.id,i=Number(id.slice(-1));
    if(id==='power'){st.running=true;say('Theo xe trong vòng 3 m · Có thể đổi ghi trước ngã rẽ',5)}
    if(id==='route'){
      if(st.t>.2)return say('Xe đã qua ghi');
      st.branch*=-1;say(st.branch===1?'Ray phải · Sảnh chính':'Ray trái · Hành lang kỹ thuật');
    }
    if(id==='breaker'){
      if(st.t<1)return say('Đưa xe nguồn tới bệ trước');
      st.on=clock;say('Đã cấp điện cho sân ga');
    }
    if(['A','B','C'].includes(id)){
      const j='ABC'.indexOf(id);st.open[j]=!st.open[j];
      say((st.open[j]?'Mở':'Đóng')+' vỏ lõi '+id+' và cầu tắt về sảnh');
    }
    if(id.startsWith('mist')){
      const left=12-(clock-st.fog[i]);if(left>0)return say('Van sẽ sẵn sàng sau '+Math.ceil(left)+' giây');
      st.fog[i]=clock;say('Xả sương · Làn 0'+(i+1));
    }
    if(id.startsWith('gate')){
      if(Math.abs(eye.z+81)<.68&&!st.closed[i])return say('Rời khung cửa để hạ cửa');
      st.closed[i]=!st.closed[i];
    }
    if(id==='card'){st.unlocked=true;say('Đã mở cửa Gemini')}
    if(id==='pair'){st.pair=!st.pair;say(st.pair?'Mở hai buồng Gemini':'Niêm phong hai buồng Gemini')}
    if(id.startsWith('lift')){
      const [x,z]=cols[i+2];
      if(st.lowered[i]&&near(eye,x,z)<1.65)return say('Rời vị trí trụ để nâng lên');
      st.lowered[i]=!st.lowered[i];
    }
    if(id==='end'){st.end=clock;say('NEXUS · Thử chuyển động thang',4)}
  }
  function tick(dt){
    clock+=dt;
    const speed=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?7.25:4.14);
    let f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))-joy.y;
    let r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joy.x;
    const m=speed/Math.max(1,Math.hypot(f,r));
    const d=clock-st.end;
    st.descent=d<4.8&&eye.z< -136.4?1.16*Math.sin(Math.PI*d/4.8)**2:0;
    move(eye,(r*Math.cos(yaw)-f*Math.sin(yaw))*m,(-r*Math.sin(yaw)-f*Math.cos(yaw))*m,st);
    eye.y=floor(eye.x,eye.z)+1.65-st.descent;
    if(st.running&&st.t<1){
      const [x,z]=cart(st.t,st.branch),v=Math.min(1,st.t+dt*(st.t>=.8?.254:.071));
      const [u,b]=cart(v,st.branch);
      if(near(eye,x,z)<3&&near(eye,u,b)>1.35)st.t=v;
    }
    for(let i=0;i<3;i++){
      st.gate[i]=slide(st.gate[i],st.closed[i],dt*1.35);
      st.armour[i]=slide(st.armour[i],st.open[i],dt*1.3);
      if(i<2)st.post[i]=slide(st.post[i],st.lowered[i],dt*.84);
    }
    st.door=slide(st.door,st.unlocked,dt*1.17);st.pods=slide(st.pods,st.pair,dt*.84);
    const j=phase(eye.z);
    if(j!==lastZone){
      lastZone=j;nav.forEach((el,n)=>el.classList.toggle('sel',n===j));if(clock>until)say(tip(),4.1);
    }
    const o=nearest();
    const msg=o?'F　'+('ABC'.includes(o.id)?'Thử vỏ lõi '+o.id+' · ':'')+o.label:'';
    if(msg!==point){point=msg;$('action').textContent=point}
    const note=clock<until?hint:st.running&&st.t<1&&j===0?'Xe nguồn  '+Math.floor(st.t*100)+'%    ·    Đi bên cạnh xe trong vòng 3 m':st.t===1&&!st.on&&j===0?'Cầu dao ở bên phải cổng soát vé':'';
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
      add('Đặt lại map',()=>{Object.assign(st,mapState());jump(0)});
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
  pose(views[2]);say('Kéo để nhìn quanh · Chọn khu vực bên dưới để di chuyển',5);tick(0);
  if(!CHECK)requestAnimationFrame(render);
  return {eye,act,jump,tick,keys,pose,views};
}
