import {missionXP} from '../core/career.js';
import {missions,missionReward} from '../core/missions.js';
import {currentMissions} from '../core/mission-account.js';
import {formatCoins} from '../weapons/skin-choice.js';

const paths={
  kills:'M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .01 0M12 11v2m-1-1h2',
  ultimate:'M14 2 4 14h7l-1 8 10-12h-7z',
  assists:'M7 4a3 3 0 1 0 .01 0M2 19v-2a5 5 0 0 1 10 0v2M16 5a3 3 0 1 1 0 6m-1 2h2a5 5 0 0 1 5 5v1',
  spend:'M4 7h16v12H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v3m5 4h-6a2 2 0 0 0 0 4h6zm-5 2h.2',
  wins:'M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5m-5 2v5m-4 2h8',
  bomb:'M6 6h12l2 4v10H4V10zM9 6V3h6v3M9 10h6v6H9zM4 13h2m12 0h2'
};

export function missionPanel(button,panel) {
  let timer,pinned=false;
  function refresh() {
    const body=panel.querySelector('.missionRows');
    try {
      const tasks=currentMissions();
      body.innerHTML=tasks.map(({id,progress})=>{
        const {label,goal,unit}=missions[id];
        const fmt=n=>(id==='spend'?'$':'')+formatCoins(n);
        return `<div class="missionRow">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>
          <div class="missionTask">
            <div><strong>${label}</strong><span>+${missionReward}<img src="coin.svg" alt=" xu"> +${missionXP} XP</span></div>
            <progress aria-label="${label}" value="${progress}" max="${goal}"></progress>
            <small><b>${fmt(progress)}</b> / ${fmt(goal)} ${unit||''}</small>
          </div>
        </div>`;
      }).join('');
    } catch {
      body.textContent='Không đọc được nhiệm vụ trên trình duyệt này.';
    }
  }
  function position() {
    if(panel.hidden) return;
    const box=button.getBoundingClientRect();
    panel.style.left=Math.max(10,Math.min(innerWidth-panel.offsetWidth-10,box.left+box.width/2-panel.offsetWidth/2))+'px';
    panel.style.top=(box.bottom+10)+'px';
    panel.style.maxHeight=Math.max(80,innerHeight-box.bottom-22)+'px';
  }
  function show() {
    clearTimeout(timer);
    refresh();
    panel.hidden=false;
    button.setAttribute('aria-expanded','true');
    position();
  }
  function hide() {
    clearTimeout(timer);
    pinned=false;
    panel.hidden=true;
    button.setAttribute('aria-expanded','false');
  }
  function leave() {
    if(!pinned) timer=setTimeout(hide,160);
  }
  button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch') show();});
  panel.addEventListener('pointerenter',()=>clearTimeout(timer));
  for(const node of [button,panel]) node.addEventListener('pointerleave',leave);
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible')) show();});
  button.addEventListener('click',()=>{if(pinned) hide();else {pinned=true;show();}});
  for(const type of ['pointerdown','focusin']) document.addEventListener(type,e=>{
    if(!panel.hidden && !button.contains(e.target) && !panel.contains(e.target)) hide();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape') hide();});
  window.addEventListener('resize',position);
  window.addEventListener('scroll',hide);
  window.addEventListener('hashchange',hide);
  return refresh;
}
