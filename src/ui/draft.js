import {roundSide} from '../modes/pvp/rounds.js';
import {mapArt} from './map-art.js';
import {keyLabel} from '../core/controls.js';
import {rolePaths} from './agent-symbols.js';
import {menuMusic} from '../audio/music.js';
import {agentCard,agentIcon,avatar} from './avatars.js';
import {agents,heroes,available,keys} from '../agents/agents.js';
import {agentRoster} from '../core/agent-access.js';
import {readCareer} from '../core/career-account.js';
import {confirmUnlock,unlockCost} from './agent-unlock.js';
import {skillIcon} from './skill-icons.js';
import {nextBots} from './profile.js';

const random=list=>list[Math.floor(Math.random()*list.length)];
const label=hero=>agents[hero].label||hero;
const pad=n=>String(n).padStart(2,'0');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const icons={
  ...rolePaths,
  lock:'M7 10V8a5 5 0 0 1 10 0v2h2v11H5V10zm2 0h6V8a3 3 0 0 0-6 0zm2 4v4h2v-4z',
  check:'M2 12l2.6-2.6 5 5L19.6 4l2.6 2.6-12.6 13z',
  grid:'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  hidden:'M2 12a13 13 0 0 1 20 0 13 13 0 0 1-20 0zm5 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0zm3 0a2 2 0 1 1 4 0 2 2 0 1 1-4 0z',
  arrow:'M2 12 11 3l2 2-5.5 5.5H22v3H7.5L13 19l-2 2z',
  attack:'M3 3l5 1 11 12-3 3L4 8zm18 0-1 5-5 5-3-4 4-5zM3 16l2-2 5 5-2 2-1-1-3 3-3-3 3-3zm11 3 5-5 2 2-1 1 3 3-3 3-3-3z',
  pin:'M12 1a8 8 0 0 0-8 8c0 5 8 14 8 14s8-9 8-14a8 8 0 0 0-8-8zm0 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z'
};
function icon(key) {
  return `<svg class="draftIcon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${icons[key]||icons.grid}"/></svg>`;
}
function skill(hero,key,defuse) {
  const a=agents[hero][key];
  const text=!defuse && key==='E' && agents[hero].role==='Vanguard'?
    a.text.replace(' Hạ địch để hồi chiêu.',''):a.text;
  return `<div class="skillCopy"><b>${a.name}</b><p>${text}</p></div>`;
}
export const teamSize=defuse=>defuse?5:3;
export const autoPickPool=(picks,owned)=>available(picks,0).filter(h=>owned.has(h));

// Do not put an opponent's identity, portrait or role in draft markup.
export function draftSlot(picks,side,slot,selected) {
  const pick=picks[side][slot];
  return {locked:!!pick,hero:side?null:pick||(slot===0?selected:null)};
}

function loadingScreen(view,{names,picks,team,defuse,mode,map}) {
  const start=performance.now();
  const solo=!picks[1].length;
  // Warm only the portraits needed for the HUD, once both sides are public.
  for(const hero of new Set(picks.flat())) new Image().src=agentIcon(hero);
  const formation=(side)=>{
    const red=side!==team;
    const title=defuse?(red?'Tấn công':'Phòng thủ'):(red?'Đội đỏ':'Đội xanh');
    return `<div class="formation ${red?'red':'blue'} ${side?'away':'home'}">
      <div class="sideHeading">${icon(defuse&&red?'attack':'Defender')}<b>${title}</b><span>${side?'Đối thủ':'Đội bạn'}</span></div>
      ${picks[side].map((hero,i)=>`<div class="matchCard" style="--index:${i}">
        <img src="${agentCard(hero)}" alt="">
        <div><b></b><span>${icon(agents[hero].role)}${label(hero)}</span></div>
        ${!side&&!i?'<small>Bạn</small>':''}
      </div>`).join('')}</div>`;
  };
  view.classList.add('revealed');
  view.innerHTML=`<div id="loading" class="${solo?'alone':''}">
    <img class="loadBrand" src="shortfuse.png" alt="Shortfuse">
    <div class="matchup">
      ${formation(0)}
      <div class="mapTitle"><span>${mode}</span><h1></h1>
        ${solo?'':'<div class="versus">VS</div>'}
      </div>
      ${solo?'':formation(1)}
    </div>
    <div class="loadMeter"><div><span role="status"></span><strong></strong></div>
      <progress aria-label="Tiến độ tải trận" max="100" value="0"></progress>
    </div>
  </div>`;
  view.querySelector('h1').textContent=map;
  view.querySelectorAll('.matchCard b').forEach((b,i)=>b.textContent=names[i]);
  const meter=view.querySelector('progress'),stage=view.querySelector('.loadMeter span');
  function progress(value,text) {
    if(value<meter.value) return;
    meter.value=value;
    view.querySelector('.loadMeter strong').textContent=value+'%';
    if(text) stage.textContent=text;
  }
  progress(0,'Khởi tạo trận đấu');
  return {
    progress,
    async finish() {
      // Give both lineups time to appear even with a warm cache.
      await wait(Math.max(0,2300-(performance.now()-start)));
      progress(100,'Sẵn sàng');
      await wait(450);
    },
    close:()=>view.remove()
  };
}

export function chooseRoster(name,defuse,solo,audio,coop=null,checkpoint=null,trial=false) {
  const size=coop?.size??teamSize(defuse);
  const oneSide=solo||!!coop;
  const copy=(h,k)=>coop?coop.description(h,k):skill(h,k,defuse);
  const {map,mapId}=document.body.dataset;
  const background=mapId??(defuse||coop?'quay':'port');
  const mode=coop?coop.mode:solo?'Tập một mình':document.body.hasAttribute('data-ranked')?'Xếp hạng 5v5':defuse?'Đặt Bom 5v5':'TDM 3v3';
  const view=document.createElement('main');
  view.id='draft';
  if(coop)view.classList.add('coop');
  view.style.setProperty('--map-art',mapArt(background));
  document.body.append(view);
  if(checkpoint){
    const team=checkpoint.party[0].team??0;
    const sides=[checkpoint.party.filter(p=>(p.team??0)===team),checkpoint.party.filter(p=>(p.team??0)!==team)];
    const names=sides.flat().map(p=>p.name),picks=sides.map(players=>players.map(p=>p.hero));
    const side=defuse?roundSide(team,checkpoint.round,checkpoint.mode==='ranked',checkpoint.score):team;
    const loading=loadingScreen(view,{names,picks,team:side,defuse,mode:'Đang kết nối lại · '+mode,map});
    loading.progress(1,'Đang khôi phục trận đấu');
    return Promise.resolve({team,names,picks,...loading});
  }
  const names=[name,...(solo?[]:nextBots(name,(oneSide?size:2*size)-1))];
  const picks=[[],[]];
  let selected=null,locked=false;
  let {order,owned}=agentRoster(trial?{unlockedAgents:heroes}:readCareer());
  let purchase;
  const start=performance.now();
  const times=names.map((_,i)=>i?(trial?0:2+i*1.2+Math.random()*3):60);
  const roles=['',...new Set(heroes.map(h=>agents[h].role))];
  const lineup=side=>`<div class="lineups ${side?'other':'ours'}">
    <div class="teamLabel">${icon(side?'hidden':'Defender')}<b>${side?'Đối thủ':'Đội bạn'}</b><span></span></div>
    <div class="teamSlots"></div></div>`;
  view.innerHTML=`
    <div class="pickTop">
      <a href="${coop?.back??'./#modes'}">${icon('arrow')} ${coop?.back?'Đổi độ khó':'Chọn chế độ'}</a>
      <div class="pickMap">${icon('pin')}<b></b><span>${mode}</span></div>
      <div class="pickBrand"><img src="shortfuse.png" alt="Shortfuse"></div>
    </div>
    <div class="pickHeading"><small>Chọn đặc vụ</small><div class="clockLine"><strong id="count">60</strong></div></div>
    <div class="pickBody">
      ${lineup(0)}
      <div class="pickCenter">
        <div class="roleFilters" role="group" aria-label="Lọc theo vai trò">
          ${roles.map(r=>`<button data-role="${r}" aria-pressed="${!r}">${icon(r||'grid')}${r||'Tất cả'}</button>`).join('')}
        </div>
        <div class="cards" aria-label="Danh sách đặc vụ">
          ${order.map(h=>`<button data-hero="${h}" style="--color:${agents[h].color}">
            <img loading="lazy" src="${agentCard(h)}" alt=""><span>${label(h)}${icon(agents[h].role)}</span>
            <i></i><small class="heroPrice">${unlockCost}</small></button>`).join('')}
        </div>
        <div class="pickDock">
          <div class="choice"><b>Chưa chọn</b><span></span></div>
          <div class="skillKeys"></div>
          <button id="lock" disabled>${icon('lock')}<span>Khóa</span></button>
        </div>
      </div>
      ${oneSide?'':lineup(1)}
    </div>`;
  const el=s=>view.querySelector(s);
  el('.pickMap b').textContent=map;
  const music=menuMusic(el('.pickBrand'),'pick');
  const sides=view.querySelectorAll('.lineups');
  const rows=names.map((n,i)=>{
    const side=+(i>=size);
    const row=document.createElement('div');
    row.className='pickRow'+(i?'':' self');
    row.innerHTML=`<div class="pickIcon"></div><div class="who"><b></b><span></span></div><div class="pickState"></div>`;
    row.querySelector('b').textContent=side?'Đối thủ '+pad(i-size+1):n;
    if(!i) row.querySelector('b').append(Object.assign(document.createElement('small'),{textContent:'Bạn'}));
    sides[side].querySelector('.teamSlots').append(row);
    return row;
  });
  const buttons=view.querySelectorAll('[data-hero]');
  const events=new AbortController();
  function refreshAccess(){
    if(trial||locked)return;
    const next=agentRoster(readCareer());
    if(next.owned.size===owned.size && next.order.every((id,i)=>id===order[i]))return;
    ({order,owned}=next);
    for(const hero of order)el('.cards').append(el('[data-hero="'+hero+'"]'));
    if(selected && !owned.has(selected)){
      selected=null;
      el('.choice b').textContent='Chưa chọn';
      el('.choice span').textContent='';
      el('.skillKeys').replaceChildren();
      el('#lock').disabled=true;
      el('#lock span').textContent='Khóa';
    }
    updateTeams();
  }
  for(const event of ['storage','shortfuse:refresh'])window.addEventListener(event,refreshAccess,{signal:events.signal});
  function updateTeams() {
    sides.forEach((side,t)=>side.querySelector('.teamLabel span').textContent=picks[t].filter(Boolean).length+' / '+(solo?1:size));
    rows.forEach((row,i)=>{
      const side=+(i>=size);
      const {hero,locked}=draftSlot(picks,side,i%size,selected);
      row.classList.toggle('picked',locked);
      row.querySelector('.pickIcon').replaceChildren(hero?avatar(hero):'?');
      row.querySelector('.who span').textContent=hero?label(hero):locked?'Đã khóa':'Đang chọn…';
      row.querySelector('.pickState').innerHTML=locked?icon(side?'lock':'check'):'';
    });
    if(locked) return;
    for(const button of buttons) {
      const h=button.dataset.hero,requiresUnlock=!owned.has(h);
      button.disabled=picks[0].includes(h);
      button.classList.toggle('unowned',requiresUnlock);
      button.querySelector('.heroPrice').hidden=button.disabled||!requiresUnlock;
      button.setAttribute('aria-label',label(h)+' · '+agents[h].role+(button.disabled?' · Đồng đội đã chọn':requiresUnlock?' · Mở khóa '+button.querySelector('.heroPrice').textContent+' xu':''));
      button.setAttribute('aria-pressed',h===selected);
      button.querySelector('i').innerHTML=button.disabled?icon('check'):requiresUnlock?icon('lock'):h===selected?icon('check'):'';
    }
  }
  function choose(hero) {
    if(locked||!owned.has(hero)||picks[0].includes(hero))return;
    selected=hero;
    const info=agents[hero];
    view.style.setProperty('--accent',info.color);
    el('.choice b').textContent=label(hero);
    el('.choice span').textContent=info.role;
    el('.skillKeys').innerHTML=keys.map(key=>`<button aria-label="${key} · ${info[key].name}">
      ${skillIcon(hero,key)}<kbd>${keyLabel('Key'+key)}</kbd>${copy(hero,key)}</button>`).join('');
    el('#lock').disabled=false;
    el('#lock span').textContent='Khóa '+label(hero);
    audio.preloadAnnouncement('lock/'+hero.toLowerCase());
    updateTeams();
  }
  function lockPlayer() {
    refreshAccess();
    if(locked || !selected || !owned.has(selected) || picks[0].includes(selected)) return;
    purchase?.close();
    events.abort();
    locked=true;
    picks[0][0]=selected;
    audio.start();
    audio.play('pickLock');
    music.lock(audio.announce('lock/'+selected.toLowerCase(),.94));
    const info=agents[selected];
    el('.pickCenter').innerHTML=`<div class="heroScene">
      <div class="portrait"><img src="${agentCard(selected)}" alt="${label(selected)}"></div>
      <div class="kitInfo"><small>${icon(info.role)}${info.role}</small><h1>${label(selected)}</h1>
        <div class="abilities" tabindex="0">${keys.map(k=>`<article>
          <div>${skillIcon(selected,k)}<kbd>${keyLabel('Key'+k)}</kbd></div>${copy(selected,k)}</article>`).join('')}</div>
      </div></div>
      <div class="lockStatus">${icon('check')} Đã khóa ${label(selected)}</div>`;
    el('.pickHeading small').textContent=coop?'Chờ đồng đội khóa':'Chờ các đội khóa';
  }
  for(const b of buttons) b.onclick=()=>{
    if(b.disabled||locked) return;
    const hero=b.dataset.hero;
    if(!owned.has(hero)){
      purchase=confirmUnlock(hero,()=>{
        refreshAccess();
        choose(hero);
        b.scrollIntoView({block:'nearest'});
      });
      purchase.dataset.hero=hero;
      return;
    }
    audio.start();
    audio.play('pick');
    choose(hero);
  };
  const filters=view.querySelectorAll('[data-role]');
  for(const filter of filters) filter.onclick=()=>{
    const role=filter.dataset.role;
    for(const f of filters) f.setAttribute('aria-pressed',f===filter);
    for(const card of buttons) card.hidden=!!role && agents[card.dataset.hero].role!==role;
    el('.cards').scrollTop=0;
  };
  // A replay can leave the pointer resting over a card as the page reloads.
  view.addEventListener('pointermove',()=>view.classList.add('pointerMoved'),{once:true});
  updateTeams();
  return new Promise(resolve=>{
    let end=0,lastCount=0;
    function update() {
      const now=(performance.now()-start)/1000;
      let changed=false;
      for(let i=0;i<names.length;i++) {
        // In a map trial let the player test any kit before bots fill the team.
        if(trial && i && !locked)continue;
        const t=+(i>=size),slot=i%size;
        if(!picks[t][slot] && now>=times[i]) {
          if(i) {
            const reserved=purchase?.open?purchase.dataset.hero:null;
            const pool=available(picks,t).filter(h=>t || (h!==selected && h!==reserved));
            const filled=coop?[...picks[t],selected].filter(Boolean).map(h=>agents[h].role):[];
            const missing=pool.filter(h=>!filled.includes(agents[h].role));
            picks[t][slot]=random(missing.length?missing:pool);
          }
          else {
            refreshAccess();
            selected??=random(autoPickPool(picks,owned));
            lockPlayer();
          }
          changed=true;
        }
      }
      if(changed) updateTeams();
      if(!end && picks.flat().length===names.length) {
        end=now+(trial?1:5);
        lastCount=0;
        music.countdown();
        el('.pickHeading small').textContent='Vào trận sau';
      }
      const count=Math.ceil(Math.max(0,(end||60)-now-1e-8));
      if(count!==lastCount) {
        lastCount=count;
        el('#count').textContent=pad(count);
        view.style.setProperty('--remaining',100*count/(end?5:60)+'%');
        if(end && count) {
          if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
            el('#count').animate([{transform:'scale(1.22)',color:'var(--accent)'},{transform:'scale(1)',color:'#fff'}],
              {duration:310,easing:'ease-out'});
          audio.play(count===1?'countdownLast':'countdown');
        }
      }
      if(end && now>=end) {
        clearInterval(timer);
        music.stop();
        const team=coop?0:solo?1:trial?Number(new URLSearchParams(location.search).get('side')!=='defense'):Math.floor(Math.random()*2);
        const loading=loadingScreen(view,{names,picks,team,defuse,mode,map});
        resolve({team,names,picks,...loading});
      }
    }
    const timer=setInterval(update,100);
    el('#lock').onclick=()=>{
      lockPlayer();
      updateTeams();
      update();
    };
  });
}
