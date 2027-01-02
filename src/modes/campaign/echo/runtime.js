import {actionCode} from '../../../core/controls.js';
import {campaignXP} from '../../../core/career.js';
import {rankSquad,campaignReward} from '../campaign-payout.js';
import {campaign,attach,advance as advanceRun,draft,maps,levels,boundary,defeat} from '../echo-campaign.js';
import {agents} from '../../../agents/agents.js';
import {kit,guide} from '../echo-kit.js';
import {teamBanter} from '../scenario-voices.js';
import {playScene} from './scene.js';
import {battle,areas as baseAreas} from '../breach-combat.js';
import {drawHUD} from './overlay.js';
import {clearHUD} from './hud.js';
const stages=[null,()=>import('./transit.js'),()=>import('./mirage.js'),()=>import('./nexus.js')];
export async function launch(session){
let stage,areas,arrival;
let run=session.run||campaign(session.team,session.level);
const $=id=>document.getElementById(id),panel=$('echoPanel'),field=$('field'),hud=$('echoOverlay'),touch=$('echoTouch');
const keys=new Set(),isTouch=matchMedia('(pointer:coarse)').matches;
let g,view,mode='load',prev=0,watch=0,held=false,press=false,alt=false,drag,pausedFrom,knock=false,ending=0;
const pad={x:0,z:0};
function trigger(e){
  view.event(e);
  if(e.type==='impact'&&e.who===g.me){g.hitUntil=g.time+.16;g.hitZone=e.zone}
  if(e.type==='hurt'&&e.p===g.me)g.hitBy=e.src;
  if(e.type==='kill'&&e.who===g.me){g.killUntil=g.time+1.8;g.kill=e.e.type}
}
function reset(){
  clearHUD();
  g=stage?stage.battle(view.map.blocks,trigger,run.level):battle(trigger);attach(g,run);view.reset(g);prev=performance.now();watch=ending=0;knock=false;
}
function clear(){
  held=press=alt=false;drag=null;keys.clear();pad.x=pad.z=0;
  $('echoStick').firstChild.style.transform='none';
}
function show(key,html='',wide=false){
  mode=key;document.body.dataset.echoState=key;clear();
  if(['pause','shop','results','draft'].includes(key))clearHUD();
  panel.hidden=!html;panel.className=wide?'sheet':'';
  if(!html)panel.replaceChildren();
  touch.hidden=key!=='live'||!isTouch;
  if((html||key==='shop'||key==='draft'||key==='load')&&document.pointerLockElement)document.exitPointerLock();
  if(html){
    panel.innerHTML='<article class="'+(wide?'wide':'')+'">'+html+'</article>';
    panel.scrollTop=0;
  }
}
const button=(key,title,main=false)=>'<button data-do="'+key+'" class="'+(main?'main':'')+'">'+title+'</button>';
const actions=(...items)=>'<div class="actions">'+items.join('')+'</div>';
const controls='<div class="line"><kbd>WASD</kbd> Di chuyển　<kbd>Shift</kbd> Chạy　<kbd>Ctrl</kbd> Ngồi<br><kbd>1 2 3</kbd> Đổi vũ khí　<kbd>R</kbd> Nạp đạn　<kbd>F</kbd> Giữ để dùng<br><kbd>4</kbd> Lựu đạn'+' · Chuột trái ném, phải cất'+'　<kbd>5</kbd> Cứu thương　<kbd>Esc</kbd> Tạm dừng</div>';
function skills(hero){
  return 'QCEX'.split('').map((k,i)=>'<div><b>'+k+'　'+agents[hero][k].name+(i===3?' · '+agents[hero].X.max+' điểm':'')+'</b><br>'+guide[kit[hero][i]]+'</div>').join('');
}
function route(n){
  return '<div class="route">'+maps.map((m,i)=>'<span class="'+(i<n?'past':i===n?'now':'')+'">'+(i<n?'✓':'0'+(i+1))+'　'+m+'</span>').join('')+'</div>';
}
function table(g){
  return '<table><tr><th>Đặc vụ</th><th>Hạ gục</th><th>Sát thương</th></tr>'+
    [...rankSquad(g.party)].map(p=>'<tr><td>'+p.hero+(p.id?'':'　•　Bạn')+'</td><td>'+p.kills+'</td><td>'+Math.round(p.damage).toLocaleString('vi-VN')+'</td></tr>').join('')+'</table>';
}
function lock(){
  if(!isTouch&&!document.pointerLockElement)try{field.requestPointerLock?.()?.catch(()=>{})}catch{}
}
function play(key='live'){
  const start=mode==='shop';
  show(key);view.audio.resume();lock();prev=performance.now();
  if(start){
    g.banter??=teamBanter(g.party);
    const line=g.banter();
    if(line)view.audio.voice(line.p,line.name);
  }
}
function pause(){
  if(!['live','intro','ending'].includes(mode))return;
  pausedFrom=mode;view.audio.mute();
  show('pause','<small>ECHO　 /　 0'+g.s.phase+'　 '+areas[g.s.phase-1]+'</small><h2>Tạm dừng</h2>'+controls+actions(button('resume','Tiếp tục',true),button('help','Kỹ năng'),button('retry','Chơi lại màn'),button('suspend','Lưu mốc và rời')));
}
function help(){
    show('help','<small>'+g.me.hero+'</small><h2>Hướng dẫn tác chiến</h2>'+controls+
      '<p>Chuột trái bắn, chuột phải ngắm hoặc đâm dao. Space để nhảy, Tab xem đội, F để cứu đồng đội.</p>'+
      '<div class="abilities">'+skills(g.me.hero)+'</div>'+(stage?.tips||'<p>Theo xe tải hoặc mở cửa phụ. Giữ kho, lấy thẻ rồi quét ở cửa ra sân.</p>')+
      actions(button('resume','Quay lại',true)));
}
function shop(){
  show('shop');
  const phase=g.s.phase+Number(!arrival);
  if(!arrival&&run.resume?.phase!==phase){run.resume=boundary(g,phase);session.save(run)}
  session.shop(g,areas,phase,()=>{
    run.resume=boundary(g,phase);
    session.save(run);
    g.leaveShop(arrival);
    play(arrival&&g.s.phase===1?'intro':'live');arrival=false;
  },()=>{view.audio.resume();view.audio.play('seat')});
}
function choose(opening){
  const offers=draft(opening?run:g);
  show('draft');
  session.cards(g.me.hero,run.stage,!opening,offers[0],i=>{
    run=advanceRun(run,opening?run:g,offers,i);
    session.save(run);
    if(opening){reset();ready()}
    else enter();
  });
}
function scores(){
  view.audio.stop();
  const win=g.mode==='won',n=run.stage;
  if(win&&n<3){choose(false);return}
  if(win)session.settle(g,true);
  else if(!run.defeat){run.defeat=defeat(g);session.save(run)}
  const count=win?4:n,place=rankSquad(g.party).indexOf(g.me)+1;
  const sum=campaignReward(g.me.damage,place,count),xp=campaignXP(g.me.damage,place,count);
  show('results',route(win?4:n)+'<small>ECHO　/　'+levels[run.level]+'</small><h2>'+(win?'Hoàn thành chiến dịch':g.s.status==='timeout'?'Hết thời gian tự hủy':'Tổ đội đã bị hạ')+'</h2>'+
      '<p>'+(win?stage.outcome(g):'Chơi lại sẽ khôi phục đội hình và trang bị lúc bắt đầu '+maps[n]+'.')+'</p>'+table(g)+
      '<p><b>'+(win?'Hoàn thành':'Nếu kết thúc')+'　·　'+sum.total+' xu　·　'+xp+' XP</b></p>'+
      actions(...(win?[]:[button('restart','Chơi lại '+maps[n],true)]),button('finish',win?'Về chiến dịch':'Kết thúc lượt',win))+'<p>Thống kê của cả chiến dịch</p>',true);
}

panel.onclick=e=>{
  switch(e.target.closest('button')?.dataset.do){
    case 'help':help();break;
    case 'resume':play(pausedFrom);break;
    case 'retry':case 'restart':
      delete run.resume;delete run.defeat;session.save(run);arrival=true;reset();ready();break;
    case 'suspend':session.save(run);release();session.exit();break;
    case 'finish':
      if(g.mode!=='won')session.settle(g,false);
      release();session.exit();break;
  }
};
function key(code){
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
  if(!['live','intro','ending','pause','help'].includes(mode))return;
  if(mode==='help'&&e.code==='Escape'){play(pausedFrom);return}
  e.preventDefault();
  if(!e.repeat)key(actionCode(e.code));
});
window.onkeyup=e=>keys.delete(actionCode(e.code));
window.onblur=()=>{clear();pause()};
document.onvisibilitychange=()=>{if(document.hidden)pause()};
document.onpointerlockchange=()=>{if(!document.pointerLockElement)pause()};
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
  const stick=$('echoStick');
  stick.onpointerdown=e=>stick.setPointerCapture(e.pointerId);
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return;
    const b=stick.getBoundingClientRect(),x=e.clientX-b.left-50,y=e.clientY-b.top-50,l=Math.max(34,Math.hypot(x,y));
    pad.x=x/l;pad.z=-y/l;stick.firstChild.style.transform='translate('+32*pad.x+'px,'+-32*pad.z+'px)';
  };
  stick.onlostpointercapture=()=>{pad.x=pad.z=0;stick.firstChild.style.transform='none'};
  for(const [txt,k,x,y] of [['Bắn','fire',15,74],['F','KeyF',73,95],['R','KeyR',133,80],['Nhắm','aim',30,134],['II','KeyP',10,205],['Cúi','ControlLeft',86,160],['Q','KeyQ',0,12],['C','KeyC',56,12],['E','KeyE',112,12],['X','KeyX',168,12],['4','Digit4',224,12],['5','Digit5',280,12]]){
    const b=document.createElement('button');b.textContent=txt;touch.append(b);
    if(['Q','C','E','X','4','5'].includes(txt))b.classList.add('touchKey');
    else {b.style.right=x+'px';b.style.bottom='calc('+y+'px + min(12vh, 70px))'}
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);if(k==='fire')held=press=true;else if(k==='aim')alt=true;else key(k)};
    b.onlostpointercapture=()=>{if(k==='fire')held=false;else if(k==='aim')alt=false;else keys.delete(k)};
  }
}
const has=k=>+keys.has(k);
function advance(dt){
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
  if(['live','intro','ending'].includes(mode)){advance(dt);paint(dt)}
  requestAnimationFrame(frame);
}
window.onresize=()=>{if(view&&g)paint(0)};
function release(){
  clearHUD();view?.dispose();view=g=null;
  hud.getContext('2d').clearRect(0,0,hud.width,hud.height);
}
function ready(){
  g.mode='shop';g.openStore(true);shop();paint(.016);
}
async function enter(){
  show('load');release();arrival=true;
  const n=run.stage,phase=run.resume?.phase??1;
  session.loading(n,phase);
  try{
    stage=n?(await stages[n]()).stage:null;
    areas=stage?.areas||baseAreas;
    session.loading(n,phase,areas[phase-1]);
    view=await playScene(field,session.progress,stage,run.party.map(p=>p.hero),n,session);
    reset();
    await session.loaded();
    if(!run.party[0].chips.length){choose(true);return}
    session.save(run);
    if(run.defeat){
      g.party.forEach((p,i)=>{for(const k of ['damage','kills','saves'])p[k]=run.defeat.scores[i][k]});
      g.mode='failed';g.s.status=run.defeat.status;scores();
    }else ready();
  }catch(err){
    console.error(err);release();session.failure(err,enter);
  }
}
hud.hidden=false;
requestAnimationFrame(frame);
await enter();
}
