import {menuMusic} from './music.js';
import {agentCard,agentIcon,avatar} from './avatars.js';
import {agents,heroes,available,keys} from './agents.js?v=amore1';
import {nextBots} from './profile.js?v=names1';

const random=list=>list[Math.floor(Math.random()*list.length)];

export const teamSize=defuse=>defuse?5:3;
export function chooseRoster(name,defuse,solo,audio) {
  const size=teamSize(defuse);
  for(const hero of heroes) new Image().src=agentIcon(hero);
  const view=document.createElement('main');
  view.id='draft';
  document.body.append(view);
  const names=[name,...(solo?[]:nextBots(name,2*size-1))];
  const picks=[[],[]];
  let selected='Scout',locked=false,loading=false;
  const start=performance.now();
  const times=names.map((_,i)=>i?2+i*1.2+Math.random()*3:60);
  view.innerHTML=`
    <div class="pickTop"><a href="./#modes">←　Chọn chế độ</a>
      <b>${defuse?'Đặt Bom 5v5':'TDM 3v3'}　 /　${document.body.dataset.map}</b><div class="pickBrand"><img src="shortfuse.png" alt="Shortfuse"></div></div>
    <div class="pickHeading"><small>CHỌN NHÂN VẬT</small><strong id="count">60</strong></div>
    <div class="lineups"></div>
    <div class="heroScene"><div class="portrait"><img alt=""></div>
    <div class="kitInfo"><small></small><h1></h1><div class="abilities"></div></div></div>
    <div class="pickDock"><div class="cards">${heroes.map(h=>`<button data-hero="${h}" style="--color:${agents[h].color}"><img src="${agentCard(h)}" alt=""><span>${agents[h].label||h}</span></button>`).join('')}</div>
    <button id="lock">Khoá nhân vật</button></div>
    <div id="loading" hidden><img src="shortfuse.png" alt=""><strong></strong><span>Đang tải sân…</span></div>`;
  const el=s=>view.querySelector(s);
  const music=menuMusic(el('.pickBrand'),'pick');
  const rows=names.map((n,i)=>{
    const row=document.createElement('div');
    row.className='pickRow '+(i>=size?'other':'ours');
    row.innerHTML='<div class="pickIcon">?</div><div><b></b><span></span></div>';
    row.querySelector('b').textContent=n+(i?'':' · Bạn');
    el('.lineups').append(row);
    return row;
  });
  function lockPlayer() {
    locked=true;
    picks[0][0]=selected;
    audio.start();
    audio.play('pickLock');
    music.lock(audio.announce('lock/'+selected.toLowerCase(),.94));
  }
  function draw() {
    const info=agents[selected];
    view.style.setProperty('--accent',info.color);
    el('.portrait img').src=agentCard(selected);
    el('.kitInfo small').textContent=info.role;
    el('h1').textContent=info.label||selected;
    el('.abilities').innerHTML=keys.map(key=>{
      const a=info[key];
      const tag=key==='X'?a.max+' điểm':key==='E'?'Đặc trưng':a.price+'$'+(a.max>1?' × '+a.max:'');
      return `<article><kbd>${key}</kbd><div><b>${a.name}</b> <i>${tag}</i><p>${a.text}</p></div></article>`;
    }).join('');
    rows.forEach((row,i)=>{
      const pick=picks[+(i>=size)][i%size],show=pick||(!i&&selected);
      row.classList.toggle('picked',!!pick);
      row.querySelector('.pickIcon').replaceChildren(show?avatar(show):'?');
      row.querySelector('span').textContent=pick?'✓ '+(agents[pick].label||pick):i>=size?'Chưa khoá':'Đang chọn…';
    });
    for(const button of view.querySelectorAll('[data-hero]')) {
      const h=button.dataset.hero;
      button.disabled=locked || picks[0].includes(h);
      button.setAttribute('aria-pressed',h===selected);
    }
    el('#lock').disabled=locked;
    el('#lock').textContent=(locked?'Đã khoá · ':'Khoá ')+(info.label||selected);
  }
  for(const b of view.querySelectorAll('[data-hero]')) b.onclick=()=>{
    if(!b.disabled) {
      audio.start();
      audio.play('pick');
      selected=b.dataset.hero;
      audio.preloadAnnouncement('lock/'+selected.toLowerCase());
      draw();
    }
  };
  draw();
  return new Promise(resolve=>{
    let end=0,lastCount=0;
    function update() {
      if(loading) return;
      const now=(performance.now()-start)/1000;
      for(let i=0;i<names.length;i++) {
        const t=+(i>=size),slot=i%size;
        if(!picks[t][slot] && now>=times[i]) {
          const free=available(picks,t).filter(h=>t || h!==selected);
          if(i) picks[t][slot]=random(free);
          else lockPlayer();
          draw();
        }
      }
      if(!end && picks.flat().length===names.length) {
        end=now+5;
        music.countdown();
        el('.pickHeading small').textContent='VÀO TRẬN SAU';
      }
      const count=Math.ceil(Math.max(0,(end||60)-now-1e-8));
      el('#count').textContent=count;
      if(end && count && count!==lastCount) {
        lastCount=count;
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          el('#count').animate([{transform:'scale(1.22)',color:'var(--accent)'},{transform:'scale(1)',color:'#fff'}],
            {duration:310,easing:'ease-out'});
        }
        audio.play(count===1?'countdownLast':'countdown');
      }
      if(end && now>=end) {
        music.stop();
        loading=true;
        clearInterval(timer);
        const team=solo?1:Math.floor(Math.random()*2);
        el('#loading').hidden=false;
        el('#loading strong').textContent=solo?'Tập một mình':defuse?(team?'Đỏ · Tấn công':'Xanh · Phòng thủ'):(team?'Đội đỏ':'Đội xanh');
        resolve({team,names,picks,close:()=>view.remove()});
      }
    }
    const timer=setInterval(update,100);
    el('#lock').onclick=()=>{
      if(locked) return;
      lockPlayer();
      draw();update();
    };
  });
}
