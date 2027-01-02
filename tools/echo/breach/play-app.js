import {teamBanter} from '../../../src/modes/campaign/scenario-voices.js';
import {playScene} from './play-scene.js';
import {battle,supply,areas as baseAreas} from '../../../src/modes/campaign/breach-combat.js';
import {drawHUD} from './play-hud.js';
import {clearHUD} from './campaign-hud.js';
export function launch(stage=null,createFlow=null){
let areas=stage?.areas||baseAreas;
const $=id=>document.getElementById(id),panel=$('panel'),field=$('field'),hud=$('hud'),touch=$('touch');
const keys=new Set(),isTouch=matchMedia('(pointer:coarse)').matches;
let g,view,mode='load',prev=0,watch=0,manual=false,held=false,press=false,alt=false,drag,pausedFrom,knock=false,ending=0;
const pad={x:0,z:0};
function trigger(e){
  view.event(e);
  if(e.type==='impact'&&e.who===g.me){g.hitUntil=g.time+.16;g.hitZone=e.zone}
  if(e.type==='hurt'&&e.p===g.me)g.hitBy=e.src;
  if(e.type==='kill'&&e.who===g.me){g.killUntil=g.time+1.8;g.kill=e.e.type}
}
function reset(){
  clearHUD();
  g=stage?stage.battle(view.map.blocks,trigger):battle(trigger);link?.attach(g);view.reset(g);prev=performance.now();watch=ending=0;knock=false;
}
function clear(){
  held=press=alt=false;drag=null;keys.clear();pad.x=pad.z=0;
  $('stick').firstChild.style.transform='none';
}
function show(key,html='',wide=false){
  mode=key;clear();
  panel.hidden=!html;panel.className=wide?'sheet':'';
  touch.hidden=key!=='live'||!isTouch;
  if(html){
    if(document.pointerLockElement)document.exitPointerLock();
    panel.innerHTML='<article class="'+(wide?'wide':'')+'">'+html+'</article>';
    panel.scrollTop=0;
  }
}
const button=(key,title,main=false)=>'<button data-do="'+key+'" class="'+(main?'main':'')+'">'+title+'</button>';
const actions=(...items)=>'<div class="actions">'+items.join('')+'</div>';
const controls='<div class="line"><kbd>WASD</kbd> Di chuyển　<kbd>Shift</kbd> Chạy　<kbd>Ctrl</kbd> Ngồi<br><kbd>1 2 3</kbd> Đổi vũ khí　<kbd>R</kbd> Nạp đạn　<kbd>F</kbd> Giữ để dùng<br><kbd>4</kbd> Lựu đạn'+(createFlow?' · Chuột trái ném, phải cất':'')+'　<kbd>5</kbd> Cứu thương　<kbd>Esc</kbd> Tạm dừng</div>';
const link=createFlow?.({show,button,actions,load,reset,play,shop,paint,release});
function title(){
  show('title',(stage?stage.intro:'<small>Shortfuse　/　ECHO　 ·　 01</small><h1>BREACH</h1><p><b>HAI TIẾNG GÕ</b>　　 HELIOS　 /　 Đèo tuyết</p><p>Đột nhập trạm kiểm soát. Cắt liên lạc, tìm nhật ký vận chuyển và mở đường xuống nhà ga.</p>')+
    '<div class="crew">'+g.party.map(p=>'<div><img src="'+MEDIA[p.hero]+'">'+p.hero+'</div>').join('')+'</div>'+
    (stage?.settings?.()||'')+actions(button('start','VÀO CHIẾN DỊCH　 →',true),button('help','Điều khiển'))+
    '<div class="line">Bạn chơi Myth cùng 3 đồng đội AI　 ·　 Bản thử ngoại tuyến</div>');
}
function lock(){
  if(!isTouch&&!document.pointerLockElement)try{field.requestPointerLock?.()?.catch(()=>{})}catch{}
}
function play(key='live'){
  const start=mode==='shop';
  show(key);view.audio.resume();lock();prev=performance.now();
  if(start&&link){
    g.banter??=teamBanter(g.party);
    const line=g.banter();
    if(line)view.audio.voice(line.p,line.name);
  }
}
function pause(){
  if(!['live','intro','ending'].includes(mode))return;
  pausedFrom=mode;view.audio.mute();
  show('pause','<small>ECHO　 /　 0'+g.s.phase+'　 '+areas[g.s.phase-1]+'</small><h2>Tạm dừng</h2>'+controls+actions(button('resume','Tiếp tục',true),button('help','Kỹ năng'),button('retry',link?'Chơi lại màn':'Chơi lại'),link?button('suspend','Lưu mốc và rời') : ''));
}
function help(){
  const back=mode;
  if(link){
    show('help','<small>'+g.me.hero+'</small><h2>Hướng dẫn tác chiến</h2>'+controls+
      '<p>Chuột trái bắn, chuột phải ngắm hoặc đâm dao. Space để nhảy, Tab xem đội, F để cứu đồng đội.</p>'+
      '<div class="abilities">'+link.skills(g.me.hero)+'</div>'+(stage?.tips||'<p>Theo xe tải hoặc mở cửa phụ. Giữ kho, lấy thẻ rồi quét ở cửa ra sân.</p>')+
      actions(button(back==='title'?'title':'resume','Quay lại',true)));
    return;
  }
  show('help','<small>MYTH　 /　 Vanguard</small><h2>Hướng dẫn tác chiến</h2>'+controls+
    '<p>Chuột trái để bắn, chuột phải để ngắm hoặc đâm dao. Phím cách để nhảy. Giữ F để thao tác hoặc cứu đồng đội. Nhấn Tab để xem đội hình.</p>'+
    '<p><b>Q　Hành Cước</b>　Tăng tốc chạy trong 6 giây.<br><b>C　Bom Choáng</b>　Ném flash, quay đi để tránh chói.<br><b>E　Phi Bộ</b>　Bật cao, hồi lại khi hạ địch.<br><b>X　Găng Tay Tăng Lực</b>　Khi đủ 7 điểm, tăng tốc bắn và hồi máu đến hết phase.</p>'+
    (stage?stage.tips:'<p>Mũi tên xanh hướng đến mục tiêu. Theo xe tải hoặc mở cửa phụ. Giữ kho qua 3 đợt, lấy thẻ chỉ huy rồi quét ở cửa ra sân. Tiếp tế sau mỗi phase. Dự trữ đạn vô hạn.</p>')+actions(button(back==='title'?'title':'resume','Quay lại',true)));
}
function shop(){
  if(link){const top=mode==='shop'?panel.scrollTop:0;show('shop',link.store(),true);panel.scrollTop=top;return}
  show('shop','<small>'+(link?.arrival?'CHUẨN BỊ　 /　 '+(stage.name||'TRANSIT'):'PHASE 0'+g.s.phase+'　 /　 HOÀN THÀNH')+'</small><h2>Tiếp tế　　 <b>$'+g.me.money+'</b></h2>'+
    '<p>HP '+Math.ceil(g.me.hp)+'　•　Giáp '+Math.ceil(g.me.armor)+'　•　Lựu đạn '+g.me.frag+'/1　•　Túi cứu thương '+g.me.med+'/3　•　Nòng '+g.me.barrel+'/3</p>'+
    '<div class="grid">'+supply.map(([k,name,cost,desc])=>'<button data-buy="'+k+'" '+(g.available(k,cost)?'':'disabled')+'><span>'+(g.me.gun===k?'Đang cầm':'$'+cost)+'</span>'+name+'<em>'+desc+'</em></button>').join('')+'</div>'+
    actions(button('next',link?.arrival?'Vào trận':'0'+(g.s.phase+1)+'　/　'+areas[g.s.phase]+'　→',true))+'<div class="line">Đạn dự trữ vô hạn. Súng mới sẽ thay súng chính.</div>',true);
}
function scores(){
  if(link){view.audio.stop();link.result(g);return}
  const win=g.mode==='won';
  show('results','<small>ECHO　 /　 '+(stage?stage.name||'TRANSIT':'BREACH')+'</small><h2>'+(win?stage?stage.result||'Đã đến ga MIRAGE':'Đã mở đường tới TRANSIT':g.s.status==='timeout'?'Hết thời gian tự hủy':'Tổ đội đã bị hạ')+'</h2>'+
    '<p>'+(win?stage?stage.outcome?.(g)||stage.summary||'Tổ đội đã bẻ tuyến. Tín hiệu HELIOS phát ra từ ga số 0.':'Máy chủ đang trên đoàn tàu. Hai tiếng gõ vừa rồi… đến từ phía bên kia cánh cửa.':'Có thể thử lại từ đầu màn với cả đội.')+'</p><table><tr><th>Đặc vụ</th><th>Hạ gục</th><th>Sát thương</th></tr>'+
    g.party.slice().sort((a,b)=>b.damage-a.damage).map(p=>'<tr><td>'+p.hero+(p.id?'':'　•　Bạn')+'</td><td>'+p.kills+'</td><td>'+Math.round(p.damage).toLocaleString('vi-VN')+'</td></tr>').join('')+'</table>'+
    actions(button('retry',stage?'Chơi lại '+(stage.name||'TRANSIT'):'Chơi lại BREACH',true),button('home','Kết thúc'))+'<p>Bản thử kết thúc tại đây. Không ghi vào hồ sơ chính thức.</p>',true);
}
panel.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(link?.click(b))return;
  if(b.dataset.level){stage.level(+b.dataset.level);reset();title();return}
  if(b.dataset.buy){g.buy(b.dataset.buy);view.audio.play('seat');shop();return}
  switch(b.dataset.do){
    case 'start':play('intro');break;
    case 'retry':reset();play('live');break;
    case 'help':help();break;
    case 'resume':play(pausedFrom);break;
    case 'next':g.leaveShop();play();break;
    case 'home':reset();title();paint(.15);break;
    case 'title':title();paint(.15);break;
  }
};
function key(code){
  if(mode==='shop'&&code==='KeyB'){$('panel').querySelector('[data-do=next]')?.click();return}
  if(code==='Escape'||code==='KeyP'){if(mode==='pause')play(pausedFrom);else pause();return}
  if(mode==='intro'&&['Space','Enter'].includes(code)){play();return}
  if(mode==='ending'&&code==='Space'){g.film=stage?stage.duration||16:14;return}
  if(mode!=='live')return;
  if(/^Digit[123]$/.test(code))g.swap(+code.at(-1));
  if(['KeyQ','KeyE','KeyC','KeyX','Digit4','Digit5'].includes(code))g.skill(code.at(-1));
  if(code==='KeyR')g.reload();
  if(code==='KeyJ')press=true;
  keys.add(code);
}
window.addEventListener('keydown',e=>{
  if(['live','intro','ending'].includes(mode))e.preventDefault();
  if(!e.repeat)key(e.code);
});
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{clear();if(!manual)pause()};
document.onvisibilitychange=()=>{if(document.hidden&&!manual)pause()};
document.onpointerlockchange=()=>{if(!document.pointerLockElement&&!manual)pause()};
field.oncontextmenu=e=>e.preventDefault();
field.onpointerdown=e=>{
  if(mode!=='live')return;
  if(!document.pointerLockElement){
    drag=[e.clientX,e.clientY];field.setPointerCapture(e.pointerId);lock();
    if(isTouch)return;
  }
  if(e.button===0)held=press=true;
  if(e.button===2)alt=true;
};
window.onpointerup=e=>{if(e.target===field)drag=null};
window.onmouseup=e=>{if(e.button===0)held=false;if(e.button===2)alt=false};
window.onmousedown=e=>{
  if(document.pointerLockElement&&mode==='live'){if(!e.button)held=press=true;if(e.button===2)alt=true}
};
function look(e){
  if(mode!=='live'||!g.me.hp||keys.has('Tab'))return;
  let dx,dy;
  if(document.pointerLockElement){dx=e.movementX;dy=e.movementY}
  else if(drag){dx=e.clientX-drag[0];dy=e.clientY-drag[1];drag=[e.clientX,e.clientY]}
  else return;
  const s=alt?(g.me.gun==='m700'?.00065:.0016):isTouch?.0055:.00255;
  g.me.yaw-=dx*s;g.me.pitch=Math.max(-1.48,Math.min(1.48,g.me.pitch-dy*s));
}
window.onmousemove=e=>{if(document.pointerLockElement)look(e)};
field.onpointermove=e=>{if(!document.pointerLockElement)look(e)};
if(isTouch){
  const stick=$('stick');
  stick.onpointerdown=e=>stick.setPointerCapture(e.pointerId);
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return;
    const b=stick.getBoundingClientRect(),x=e.clientX-b.left-50,y=e.clientY-b.top-50,l=Math.max(34,Math.hypot(x,y));
    pad.x=x/l;pad.z=-y/l;stick.firstChild.style.transform='translate('+32*pad.x+'px,'+-32*pad.z+'px)';
  };
  stick.onlostpointercapture=()=>{pad.x=pad.z=0;stick.firstChild.style.transform='none'};
  for(const [txt,k,x,y] of [['Bắn','fire',15,74],['F','KeyF',73,95],['R','KeyR',133,80],['Nhắm','aim',30,134],['Ⅱ','KeyP',10,205],...(stage||link?[['Cúi','ControlLeft',86,160]]:[]),['Q','KeyQ',0,12],['C','KeyC',56,12],['E','KeyE',112,12],['X','KeyX',168,12],['4','Digit4',224,12],['5','Digit5',280,12]]){
    const b=document.createElement('button');b.textContent=txt;touch.append(b);
    b.style.right=x+'px';b.style.bottom=y+'px';
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);if(k==='fire')held=press=true;else if(k==='aim')alt=true;else key(k)};
    b.onlostpointercapture=()=>{if(k==='fire')held=false;else if(k==='aim')alt=false;else keys.delete(k)};
  }
}
const has=k=>+keys.has(k);
function advance(dt){
  link?.refresh();
  if(mode==='intro'){
    if(stage&&watch===0)view.audio.event({type:'knock'});
    watch+=dt;if(watch>=4.8)show('live');
  }else if(mode==='live'||mode==='ending'){
    const input={x:has('KeyD')-has('KeyA')+pad.x,z:has('KeyW')-has('KeyS')+pad.z,run:has('ShiftLeft')||has('ShiftRight'),duck:has('ControlLeft')||has('ControlRight'),jump:has('Space'),use:has('KeyF'),trigger:press||held||has('KeyJ'),press,heavy:alt,ads:alt};
    press=false;
    for(let a=dt;a>0;a-=1/60){g.tick(Math.min(a,1/60),input);input.press=false;input.trigger=held||has('KeyJ')}
    if(g.mode==='shop')shop();
    if(g.mode==='failed'||g.mode==='won')scores();
    if(g.mode==='ending'){
      if(mode!=='ending')show('ending');
      if(!stage&&g.film>=2&&!knock){view.audio.event({type:'knock'});knock=true}
      if(!stage&&g.film>=8&&!ending){view.audio.play('stationDoors');ending=1}
    }
  }
}
function paint(dt){
  view.render(g,dt,mode,alt,watch);drawHUD(hud,g,view.cam,mode,watch,alt,has('Tab'),isTouch,stage);
}
function frame(now){
  const dt=Math.min(.15,Math.max(.0001,(now-prev)*.001));prev=now;
  if(!manual&&['live','intro','ending'].includes(mode)){advance(dt);paint(dt)}
  requestAnimationFrame(frame);
}
window.onresize=()=>{if(view&&g)paint(0)};
function release(){
  document.body.dataset.ready='';
  clearHUD();view?.dispose();view=g=null;
  hud.getContext('2d').clearRect(0,0,hud.width,hud.height);
}
async function load(next,roster,assets){
  release();
  stage=next;areas=stage?.areas||baseAreas;
  await assets();
  view=await playScene(field,(n,name,total)=>{
    $('percent').style.width=n/total*97+'%';
    $('progress').textContent='Đang tải đội hình　'+n+' / '+total+'　·　'+name;
  },stage,roster);
  reset();
}
async function boot(){
  await Promise.all([400,600,800].map(w=>document.fonts.load(w+' 16px Be')));
  if(link){
    if(PLAY_CHECK)window.check={get g(){return g},get view(){return view},get mode(){return mode},manual(){manual=true;show('live')},paint,advance,reset,show,shop,scores};
    link.select();requestAnimationFrame(frame);return;
  }
  view=await playScene(field,(n,name,total)=>{$('percent').style.width=n/total*97+'%';$('progress').textContent='Đang tải đội hình　'+n+' / '+total+'　·　'+name},stage);
  reset();title();paint(.016);document.body.dataset.ready=1;
  if(PLAY_CHECK)window.check={get g(){return g},view,manual(){manual=true;show('live')},paint,advance,reset,show,shop,scores};
  requestAnimationFrame(frame);
}
boot().catch(e=>{console.error(e);if($('progress'))$('progress').textContent='Lỗi tải bản thử · '+e.message});
}
