import {uid,cacheKey} from '../cloud/storage.js';
import {showCollection} from './collection.js';
import {gildedSpring,springActive} from '../weapons/skin-choice.js';
import {updateWallet} from './storefront.js';
import {missionPanel} from './mission-panel.js';
import {createSettings} from './settings.js';
import {menuMusic} from '../audio/music.js';
import {currentRank} from '../core/player-save.js';
import {showCareer} from './career.js';
import {ranks,seasonNote,seasonTwoStart} from '../modes/pvp/ranked.js';
import {rankBadge,crest} from './crests.js';
import {showHistory} from './history.js';
import {savedName} from './profile.js';
const el=id=>document.getElementById(id);
const nav=document.querySelector('nav');
const refreshMissions=missionPanel(el('missionButton'),el('missionPanel'));
const music=menuMusic(nav,'lobby');
const settings=createSettings({onMusic:()=>music.settings()});
el('sfGear').onclick=()=>settings.open();
function refreshProfile(){
  const name=savedName();
  el('profile').textContent=name;
  el('profile').setAttribute('aria-label','Tài khoản '+name);
  music.settings();
  selectMode();
}
window.addEventListener('shortfuse:refresh',refreshProfile);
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
  const page=['agents','inventory','store','history','profile'].includes(section)?section:'play';
  document.body.dataset.page=page;
  for(const link of nav.querySelectorAll('[data-page]')) {
    if(link.dataset.page===page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  el('choices').hidden=page!=='play';
  el('collection').hidden=!['agents','inventory','store'].includes(page);
  el('career').hidden=page!=='profile';
  refreshMissions();
  updateWallet();
  el('matchHistory').hidden=page!=='history';
  if(page==='profile'){
    showCareer(el('career'),el('matchHistory'),parts[0],parts[1]);
    return;
  }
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
  el('seasonEnd').textContent=seasonNote(profile.season);
  el('seasonEnd').hidden=!el('seasonEnd').textContent;
  el('divisions').innerHTML=ranks.map((rank,i)=>`<div>${crest(i*300)}${rank}</div>`).join('');
  const mode=[...modes.querySelectorAll('[data-map]')].find(card=>card.hash==='#'+key);
  maps.hidden=!mode;
  modes.hidden=!!mode;
  if(!mode) {document.title='Shortfuse · Chọn chế độ';return;}
  const {name}=mode.dataset;
  const defuse=key==='defuse';
  document.title='Shortfuse · '+(defuse?'Đặt Bom 5v5':name);
  for(const option of maps.querySelectorAll('#mapChoices .card:not(#map)'))option.hidden=!defuse;
  el('mapChoices').classList.toggle('options',defuse);
  map.href=defuse?'defuse.html':'deathmatch.html';
  map.querySelector('img').src=mode.dataset.map;
  map.querySelector('img').alt=name;
  map.querySelector('.tag').textContent=defuse?'Đặt Bom 5v5':'TDM 3v3';
  map.querySelector('h2').textContent=name;
  map.querySelector('p').textContent=defuse?
    'Chuyến tàu cuối rời cảng lúc nửa đêm. Từ đó, mỗi khi thủy triều lên, đài điều hành lại nhận được tín hiệu xin cập bến của chính con tàu ấy.':
    'Hai nhà kho đối diện từng thuộc về hai anh em chủ bến. Đêm họ mất tích, cả hai đội bảo vệ cùng nhận được lệnh giữ bằng được một container rỗng.';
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
  if(event.key===cacheKey(uid) && event.newValue)refreshProfile();
});
window.addEventListener('pageshow',event=>{if(event.persisted)selectMode();});
nav.hidden=false;
refreshProfile();

// The lobby can stay open across midnight. Cap the timeout at a day.
function checkSeason(){
  const remaining=seasonTwoStart-Date.now();
  if(remaining<=0)return;
  setTimeout(()=>{if(Date.now()>=seasonTwoStart)selectMode();else checkSeason();},Math.min(remaining,86400000));
}
checkSeason();

// Rebuild the open storefront at the deadline, including suspended tabs.
// Limit each timeout to a day because the sale can outlast a browser timer.
let springVisible=springActive(),springTimer;
function checkSpring(){
  clearTimeout(springTimer);
  const now=Date.now(),active=springActive(now);
  if(active!==springVisible){
    springVisible=active;
    if(document.body.dataset.page==='store'){
      el('collection').querySelector('dialog[open]')?.close();
      selectMode();
    }
  }
  const next=now<gildedSpring.start?gildedSpring.start:gildedSpring.end;
  if(now<next)springTimer=setTimeout(checkSpring,Math.min(next-now,86400000));
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSpring();});
checkSpring();
