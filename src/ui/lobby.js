import '../cloud/start.js';
import {configured} from '../cloud/config.js';
import {uid,cacheKey} from '../cloud/storage.js';
import {setupAccount} from './account.js';
import {showCollection} from './collection.js';
import {updateWallet} from './storefront.js';
import {missionPanel} from './mission-panel.js';
import {walletKey} from '../weapons/skin-choice.js';
import {createSettings} from './settings.js';
import {menuMusic} from '../audio/music.js';
import {currentRank} from '../core/player-save.js';
import {ranks} from '../modes/pvp/ranked.js';
import {rankBadge,crest} from './crests.js';
import {setupSaves,showHistory} from './history.js';
import {nameField,savedName} from './profile.js';
const el=id=>document.getElementById(id);
const input=el('nickname'),confirm=nameField(input);
const nav=document.querySelector('nav');
const refreshMissions=missionPanel(el('missionButton'),el('missionPanel'));
let music;
const settings=createSettings({onMusic:()=>music?.settings()});
el('sfGear').onclick=()=>settings.open();
function welcome(edit=false) {
  const name=savedName();
  const returning=!!name && !edit;
  nav.hidden=el('choices').hidden=el('collection').hidden=el('matchHistory').hidden=true;
  el('importError').hidden=true;
  document.body.removeAttribute('data-page');
  document.title='Shortfuse · Hồ sơ người chơi';
  el('welcome').hidden=false;
  el('editor').hidden=returning;
  input.disabled=returning;
  if(configured){
    el('uploadSave').hidden=!!uid;
    el('online').hidden=edit;
    el('editor').querySelector('p').textContent=uid?'Tên này sẽ được đồng bộ với tài khoản.':'Chơi khách · Tên và tiến trình được lưu trên trình duyệt này.';
  }
  el('edit').hidden=!returning;
  el('greeting').textContent=returning?'Chào mừng trở lại':'Hồ sơ người chơi';
  el('headline').textContent=returning?name:edit?'Đổi tên':'Bạn tên gì?';
  el('enter').textContent=returning?'Tiếp tục':edit?'Lưu tên':'Vào sảnh';
  if(configured && !uid && !edit)el('enter').textContent=returning?'Tiếp tục chơi khách':'Chơi khách';
  if(returning) el('enter').focus();
  else {input.value=name;input.select();}
}
function enter(name) {
  if(!music) {
    music=menuMusic(nav,'lobby');
    nav.append(el('downloadSave'));
  }
  el('profile').textContent=name;
  el('profile').setAttribute('aria-label',(configured?'Tài khoản ':'Đổi tên ')+name);
  nav.hidden=false;
  el('welcome').hidden=true;
  selectMode();
}
setupSaves(name=>{
  music?.settings();
  input.value=name;
  input.setCustomValidity('');
  history.replaceState(null,'','#modes');
  enter(name);
});
el('edit').onclick=()=>welcome(true);
el('profile').onclick=configured?setupAccount(()=>welcome(true)):el('edit').onclick;
function refreshProfile(){
  music?.settings();
  if(nav.hidden && !el('editor').hidden)return;
  if(nav.hidden)welcome();
  else enter(savedName());
}
window.addEventListener('shortfuse:refresh',refreshProfile);
el('welcome').onsubmit=event=>{
  event.preventDefault();
  const name=input.disabled?savedName():confirm();
  if(name) enter(name);
};
const modes=document.querySelector('#modes'),maps=document.querySelector('#maps');
const map=document.querySelector('#map');
const ladder=el('ladder');
el('rankInfo').onclick=()=>ladder.showModal();
ladder.onclick=e=>{
  if(e.target!==ladder) return;
  const box=ladder.getBoundingClientRect();
  if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) ladder.close();
};
function selectMode() {
  if(ladder.open) ladder.close();
  if(nav.hidden) return;
  const key=location.hash.slice(1);
  const [section,...parts]=key.split('/');
  const id=parts[0];
  const page=['agents','inventory','store','history'].includes(section)?section:'play';
  document.body.dataset.page=page;
  for(const link of nav.querySelectorAll('[data-page]')) {
    if(link.dataset.page===page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  el('choices').hidden=page!=='play';
  el('collection').hidden=page==='play' || page==='history';
  refreshMissions();
  updateWallet();
  el('matchHistory').hidden=page!=='history';
  if(page==='history') {
    showHistory(el('matchHistory'),id);
    return;
  }
  if(page!=='play') {
    showCollection(el('collection'),page,page==='store'?parts.join('/'):id);
    return;
  }
  const profile=currentRank();
  el('myRank').innerHTML=rankBadge(profile);
  el('season').textContent=el('ladderSeason').textContent='Mùa '+profile.season;
  el('divisions').innerHTML=ranks.map((rank,i)=>`<div>${crest(i*300)}${rank}</div>`).join('');
  const mode=[...modes.querySelectorAll('[data-map]')].find(card=>card.hash==='#'+key);
  maps.hidden=!mode;
  modes.hidden=!!mode;
  if(!mode) {document.title='Shortfuse · Chọn chế độ';return;}
  const {name}=mode.dataset;
  const defuse=key==='defuse';
  document.title='Shortfuse · '+(defuse?'Đặt Bom 5v5':name);
  el('lab').hidden=el('bank').hidden=el('temple').hidden=!defuse;
  el('mapChoices').classList.toggle('options',defuse);
  map.href=defuse?'defuse.html':'deathmatch.html';
  map.querySelector('img').src=mode.dataset.map;
  map.querySelector('img').alt=name;
  map.querySelector('.tag').textContent=defuse?'Đặt Bom 5v5':'TDM 3v3';
  map.querySelector('h2').textContent=name;
  map.querySelector('p').textContent=defuse?
    'Băng qua đường ray tới A, luồn dưới mái nhà kho tới B hoặc đánh từ Mid qua trạm điều hành.':
    'Chọn súng miễn phí trong nhà hồi sinh. Qua rào chắn, dùng các dãy container để áp sát đối thủ.';
  maps.querySelector('h1').focus({preventScroll:true});
}
// Render shop links immediately. Native hash navigation still handles
// deep links, modified clicks and browser Back/Forward.
el('collection').addEventListener('click',event=>{
  if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const link=event.target.closest('.showcase a[href^="#store"]');
  if(!link) return;
  if(link.hash!==location.hash) history.pushState(null,'',link.hash);
  event.preventDefault();
  selectMode();
  window.scrollTo(0,0);
});
window.addEventListener('hashchange',selectMode);
window.addEventListener('storage',event=>{
  if(uid && event.key===cacheKey(uid))refreshProfile();
  else if(!uid && (event.key===walletKey || event.key===null)) selectMode();
});
window.addEventListener('pageshow',event=>{if(event.persisted) selectMode();});
if(location.hash && savedName()) enter(savedName());
else welcome();
