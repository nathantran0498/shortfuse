import {menuMusic} from '../audio/music.js';
import {cacheKey,uid} from '../cloud/storage.js';
import {readCareer} from '../core/career-account.js';
import {levelOf} from '../core/career.js';
import {catalog,refreshLook,starterLook} from '../core/cosmetics.js';
import {currentRank,maps} from '../core/player-save.js';
import {seasonTwoStart} from '../modes/pvp/ranked.js';
import {crest} from './crests.js';
import {mapArt} from './map-art.js';
import {savedName} from './profile.js';

export function pvpParty(defuse,ranked,map,size){
  if(ranked)return {mode:'ranked',size,title:'Xếp hạng',format:'5v5',detail:'Bản đồ ngẫu nhiên',
    art:'squad',back:'./#modes',backLabel:'Đổi chế độ'};
  const art=!defuse?'port':map!=='port'&&Object.hasOwn(maps,map)?map:'quay';
  const mode=defuse?'defuse':'tdm';
  return {mode,size,title:defuse?'Đặt bom':'TDM',format:defuse?'5v5':'3v3',art,detail:maps[art],
    back:'./#'+mode,backLabel:'Đổi bản đồ'};
}

const leaderSeat=size=>Math.floor((size-1)/2);
// Member zero is still the leader in draft order. Only the display order changes.
export function partySeats(size,members){
  const center=leaderSeat(size);
  return Array.from({length:size},(_,i)=>members[i===center?0:i<center?i+1:i]??null);
}

export function playerCard(source,now=Date.now()){
  const look=source?.owned?refreshLook({...source,owned:{...source.owned}},now):starterLook();
  const selected=kind=>{
    const id=look[kind];
    if(Object.hasOwn(catalog[kind],id)&&look.owned[kind].includes(id))return catalog[kind][id];
  };
  return {avatar:selected('avatar')??catalog.avatar.shortfuse,frame:selected('frame')};
}

const symbols={
  back:'M21 12H3m7-7-7 7 7 7',
  squad:'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM17 4a3.5 3.5 0 0 1 0 7m1 4a5 5 0 0 1 4 5v1',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c2-2 3-3 5-3h2m-3-3 3 3-3 3',
  crown:'M3 6l5 4 4-7 4 7 5-4-2 11H5zM6 20h12',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2 6 6 6',
  plus:'M4 12h16M12 4v16'
};
const icon=name=>'<svg class="partyIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[name]+'"/></svg>';

function seat(member,index,leader,ranked){
  const slot=document.createElement('li');
  if(!member){
    slot.className='vacant';
    slot.setAttribute('aria-label','Vị trí '+(index+1)+' trống');
    slot.innerHTML='<span>'+icon('plus')+'</span>';
    return slot;
  }
  const {avatar,frame}=playerCard(member.look);
  slot.className='playerCard';
  slot.innerHTML=`
    <img class="partyBanner" src="${avatar.banner}" alt="">
    <div class="partyLevel">${leader?icon('crown'):''} Cấp ${levelOf(member.xp).level}</div>
    ${ranked?crest(member.points,{iconOnly:true}):''}
    <div class="partyIdentity">
      <div class="partyPortrait">
        <img class="partyAvatar" data-logo="${avatar===catalog.avatar.shortfuse}" src="${avatar.image}" alt="${avatar.name}">
        ${frame?'<img class="partyFrame" src="'+frame.image+'" alt="">':''}
      </div>
      <b></b>
      <span>Sẵn sàng</span>
    </div>`;
  const name=slot.querySelector('b');
  name.textContent=name.title=member.name;
  return slot;
}

// Nothing in the draft (including bot selection and its timer) runs until
// this promise resolves. Empty seats only describe capacity, not accounts.
export function enterParty({mode,title,format,detail,art,back,backLabel,size}){
  const ranked=mode==='ranked';
  const root=document.createElement('main');
  root.id='partyLobby';
  root.dataset.mode=mode;
  root.style.setProperty('--party-art',mapArt(art));
  root.innerHTML=`
    <div class="partyTop">
      <a>${icon('back')}<span></span></a>
      <div class="partyCount">${icon('squad')}Tổ đội <strong></strong></div>
      <div class="partyBrand"><img src="shortfuse.png" alt="Shortfuse"></div>
    </div>
    <div class="partyStage">
      <div class="partyHeading">
        <h1></h1>
        <div>${icon(ranked?'shuffle':'pin')}<span></span></div>
      </div>
      <ol class="partyRow" aria-label="Thành viên tổ đội"></ol>
      <div class="partyActions">
        <button type="button" id="findMatch">${icon('search')} Tìm trận</button>
        <p>Bot sẽ vào các vị trí còn trống.</p>
      </div>
    </div>`;
  const link=root.querySelector('a');
  link.href=back;
  link.querySelector('span').textContent=backLabel;
  const heading=root.querySelector('h1'),tag=document.createElement('span');
  tag.textContent=format;
  heading.append(title,tag);
  root.querySelector('.partyHeading div span').textContent=detail;
  const row=root.querySelector('.partyRow');
  const center=leaderSeat(size);
  row.style.setProperty('--size',size);
  row.style.setProperty('--left',center);
  row.style.setProperty('--right',size-center-1);
  const before=document.title;
  document.title='Shortfuse · Tổ đội · '+title;
  const events=new AbortController(),options={signal:events.signal};
  let timer;
  function refresh(){
    const {xp=0,look}=readCareer()??{};
    const members=[{name:savedName(),xp,look,points:ranked?currentRank().points:null}];
    root.querySelector('.partyCount strong').textContent=members.length+' / '+size;
    row.replaceChildren(...partySeats(size,members).map((m,i)=>seat(m,i,m===members[0],ranked)));
    clearTimeout(timer);
    const now=Date.now();
    const expiry=Math.min(ranked&&now<seasonTwoStart?seasonTwoStart:Infinity,
      ...Object.values(look?.expires??{}).filter(t=>Number.isFinite(t)&&t>now));
    if(Number.isFinite(expiry))timer=setTimeout(refresh,Math.min(expiry-now+1,86400000));
  }
  refresh();
  document.body.append(root);
  const music=menuMusic(root.querySelector('.partyBrand'),'lobby');
  window.addEventListener('shortfuse:refresh',refresh,options);
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();},options);
  window.addEventListener('storage',e=>{if(e.key===cacheKey(uid))refresh();},options);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();},options);
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.defaultPrevented)link.click();
  },options);
  const find=root.querySelector('#findMatch');
  return new Promise(resolve=>{
    find.addEventListener('click',()=>{
      events.abort();
      clearTimeout(timer);
      music.stop();
      root.remove();
      document.title=before;
      resolve();
    },{once:true});
  });
}
