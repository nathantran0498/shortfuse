import {playerStorage} from '../cloud/storage.js';
import {campaignName} from '../core/game-labels.js';
import {fullscreenControls} from '../core/game-keyboard.js';
import {groups,controls,limits,optionsKey,readOptions,keyLabel,rebind,resetKeys,defaultSight} from '../core/controls.js';

function read(key,initial) {
  try {return playerStorage.getItem('shortfuse.'+key)??initial;} catch {return initial;}
}
function preferences() {
  const number=(key,initial,max,min=0)=>Math.max(min,Math.min(max,Number(read(key,initial))));
  return {volume:number('volume',65,100),mouse:number('mouse',100,300,10),music:read('music','on')!=='off'};
}
function renderSight(el) {
  if(!el) return;
  el.classList.add('sfSight');
  if(!el.children.length) el.innerHTML='<i></i><i></i><i></i><i></i><b></b>';
  const {dot,...pixels}=controls.sight;
  for(const [key,n] of Object.entries(pixels)) el.style.setProperty('--'+key,n+'px');
  el.lastElementChild.hidden=!dot;
}
export function createSettings({menu,reticle,audio,onMusic}={}) {
  let prefs=preferences(),listening,resume;
  // Slot 4 is shared with the bomb in PvP. Only show the action for this mode.
  const sections={...groups};
  if(document.body.dataset.mode==='scenario'){
    const {Digit4,...equipment}=groups['Trang bị'];
    sections['Trang bị']=equipment;
    sections[campaignName]={Digit4:'Lựu đạn bộc phá',...groups[campaignName]};
  }
  const modal=document.createElement('dialog');
  modal.id='sfSettings';
  modal.setAttribute('aria-labelledby','sfTitle');
  const slider=(name,label,[min,max]=[0,100],step=1)=>`<label class="sfRow"><span>${label}</span>
    <input type="range" data-opt="${name}" aria-label="${label}" min="${min}" max="${max}" step="${step}"><output></output></label>`;
  const toggle=(name,label)=>`<label class="sfRow"><span>${label}</span><input type="checkbox" data-opt="${name}"></label>`;
  modal.innerHTML=`
    <div class="sfHead"><div><strong id="sfTitle">Cài đặt</strong><div id="sfContext"></div></div>
      <button class="sfClose" aria-label="Đóng cài đặt">×</button></div>
    <div class="sfTabs"><button data-pane="sound">Âm thanh</button><button data-pane="keys">Điều khiển</button><button data-pane="sight">Tâm ngắm</button></div>
    <div class="sfScroll">
      <div data-page-id="sound">
        <div class="sfCaption">Âm lượng</div>
        ${slider('volume','Âm lượng tổng')}${slider('effects','Hiệu ứng trong trận')}${slider('voices','Đặc vụ và thông báo')}
        <div class="sfCaption">Sảnh và chọn đặc vụ</div>
        ${toggle('music','Bật nhạc nền')}${slider('musicLevel','Nhạc nền')}
      </div>
      <div data-page-id="keys" hidden>
        ${slider('mouse','Độ nhạy chuột',[10,300],5)}
        <div class="sfBind sfFullscreen" hidden><span>Chặn thêm phím tắt khi chơi</span><button type="button"></button></div>
        <div class="sfNote" role="status"></div>
        <div class="sfGrid">${Object.entries(sections).map(([title,items])=>`<div><div class="sfCaption">${title}</div>
          ${Object.entries(items).map(([code,name])=>`<div class="sfBind">${name}<button aria-label="Đổi phím ${name}" data-bind="${code}"></button></div>`).join('')}</div>`).join('')}</div>
      </div>
      <div data-page-id="sight" hidden>
        <div class="sfDemo"><div class="sfSight"></div><span>Xem trước · 1×</span></div>
        ${slider('offset','Khoảng cách tâm',limits.offset)}${slider('thickness','Độ dày nét',limits.thickness)}${slider('length','Chiều dài nét',limits.length)}
        ${toggle('dot','Chấm tròn giữa tâm')}${slider('size','Kích thước chấm',limits.size)}
      </div>
    </div>
    <div class="sfBottom"><button class="sfReset">Đặt lại mục này</button><span role="status"></span>
      <a href="./#modes">Về sảnh</a><button class="sfDone">Xong</button></div>`;
  document.body.append(modal);
  const find=s=>modal.querySelector(s),all=s=>modal.querySelectorAll(s);
  const status=find('.sfBottom span'),note=find('.sfNote');
  if(menu) fullscreenControls(find('.sfFullscreen'),status);
  let pane='sound';
  function mix() {audio?.mix(prefs.volume,controls.effects,controls.voices,prefs.music?controls.musicLevel:0);}
  mix();renderSight(reticle);
  for(const el of document.querySelectorAll('[data-key-code]')) el.textContent=keyLabel(el.dataset.keyCode);
  function syncKeys() {
    for(const b of all('[data-bind]')) {
      b.textContent=b===listening?'…':keyLabel(b.dataset.bind);
      b.setAttribute('aria-pressed',String(b===listening));
    }
    note.textContent=listening?'Nhấn phím mới hoặc Esc để hủy.':'Chọn thao tác rồi nhấn phím mới. Phím đã dùng sẽ hoán đổi với phím cũ.';
  }
  function sync() {
    const values={...controls,...controls.sight,...prefs};
    for(const input of all('[data-opt]')) {
      const key=input.dataset.opt;
      if(input.type==='checkbox') input.checked=values[key];
      else {
        input.value=values[key];
        input.nextElementSibling.value=values[key]+(key in limits?' px':'%');
        input.disabled=(key==='size' && !values.dot)||(key==='musicLevel' && !values.music);
      }
    }
    renderSight(find('.sfSight'));renderSight(reticle);syncKeys();
  }
  function save() {
    try {
      playerStorage.setItem(optionsKey,JSON.stringify(controls));
      for(const key of ['volume','mouse','music']) playerStorage.setItem('shortfuse.'+key,key==='music'?prefs.music?'on':'off':prefs[key]);
      status.textContent='Đã lưu';
    } catch {status.textContent='Chỉ áp dụng lần này';}
    sync();mix();
    if(pane==='sound') onMusic?.();
    for(const el of document.querySelectorAll('[data-key-code]')) el.textContent=keyLabel(el.dataset.keyCode);
  }
  modal.oninput=e=>{
    const key=e.target.dataset.opt;
    if(!key) return;
    const target=key in prefs?prefs:key in controls.sight?controls.sight:controls;
    target[key]=e.target.type==='checkbox'?e.target.checked:e.target.valueAsNumber;
    save();
  };
  function select(id) {
    pane=id;listening=null;syncKeys();
    for(const b of all('[data-pane]')) b.setAttribute('aria-pressed',String(b.dataset.pane===pane));
    for(const page of all('[data-page-id]')) page.hidden=page.dataset.pageId!==pane;
    find('.sfScroll').scrollTop=0;
  }
  for(const b of all('[data-pane]')) b.onclick=()=>select(b.dataset.pane);
  for(const b of all('[data-bind]')) b.onclick=()=>{listening=b===listening?null:b;syncKeys();};
  find('.sfReset').onclick=()=>{
    listening=null;
    if(pane==='keys') {resetKeys();prefs.mouse=100;}
    if(pane==='sight') controls.sight={...defaultSight};
    if(pane==='sound') {
      Object.assign(prefs,{volume:65,music:true});
      Object.assign(controls,{effects:100,voices:100,musicLevel:100});
    }
    save();
  };
  function close() {
    modal.close();listening=null;
    const done=resume;resume=null;done?.();
  }
  find('.sfClose').onclick=find('.sfDone').onclick=close;
  modal.oncancel=e=>{e.preventDefault();if(listening){listening=null;syncKeys();}else close();};
  modal.onkeydown=e=>{
    e.stopPropagation();
    if(!listening) return;
    e.preventDefault();
    if(e.repeat) return;
    if(e.code==='Escape') {listening=null;syncKeys();return;}
    if(!rebind(listening.dataset.bind,e.code)) {note.textContent='Phím này không dùng được. Hãy chọn phím khác.';return;}
    listening=null;save();
  };
  function open(done,context) {
    if(modal.open) return;
    resume=done;
    prefs=preferences();Object.assign(controls,readOptions());
    status.textContent='';
    find('#sfTitle').textContent=done?'Tạm dừng':'Cài đặt';
    find('#sfContext').textContent=context||'Shortfuse';
    find('.sfDone').textContent=done?'Tiếp tục':'Xong';
    find('a').hidden=!done;
    select(pane);sync();modal.showModal();
  }
  if(menu) {
    const button=document.createElement('button');
    button.type='button';button.className='sfLaunch';button.textContent='Cài đặt';
    menu.querySelector('details').replaceWith(button);
    button.onclick=()=>open();
  }
  return {open,mouseScale:()=>prefs.mouse/100};
}
