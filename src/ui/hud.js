import {keyLabel} from '../core/controls.js';
import {skillIcon} from './skill-icons.js';
import {agents} from '../agents/agents.js';
import {avatar} from './avatars.js';
import {currentGun,guns,magazineSize} from '../weapons/loadout.js';

const el=id=>document.getElementById(id);
export function write(node,value) {
  if(node.textContent!==String(value)) node.textContent=value;
}

// Channeled ultimates finish at release. Persistent fields and devices have
// their own lifetime. Myth's boost lives on the kit until the round resets.
export function ultimateState(p,objects){
  const k=p.kit;
  if(!k)return '';
  if(p.hero==='Myth'&&k.boost)return 'active';
  if(!p.hp)return '';
  if(k.channel>0)return 'active';
  if(objects)for(const o of objects){
    if(o.owner===p&&o.key==='X'&&!o.disabled&&(!o.kit||o.kit===k))return 'active';
  }
  return k.X>=agents[p.hero].X.max?'ready':'';
}

export function createScoreStrip(player,roster) {
  // Squad membership stays fixed, but the attacking side changes between rounds.
  const allies=createTeamPortraits(el('blueMembers'),roster.filter(p=>p.team===player.team));
  const opponents=createTeamPortraits(el('redMembers'),roster.filter(p=>p.team!==player.team));
  return (objective,objects)=>{
    const carrier=player.team===1 && !objective?.site ? objective?.carrier : null;
    allies(carrier,objects);
    opponents(null,objects);
  };
}

export function createTeamPortraits(element,players) {
  const faces=players.map(p=>avatar(p.hero));
  element.replaceChildren(...faces);
  element.hidden=false;
  let lastTeam;
  const living=[],states=[];
  let carrierIndex=-1;
  return (carrier,objects)=>{
    const next=carrier?.hp?players.indexOf(carrier):-1;
    if(next!==carrierIndex){
      carrierIndex=next;
      element.classList.toggle('hasCase',next>=0);
      if(next>=0){
        const slot=element.id==='blueMembers'?players.length-1-next:next;
        element.style.setProperty('--carrier',String((slot+.5)/players.length));
      }else element.style.removeProperty('--carrier');
    }
    const team=players[0].team;
    let changed=team!==lastTeam;
    for(let i=0;i<players.length;i++) {
      const alive=players[i].hp>0;
      const state=ultimateState(players[i],objects);
      if(states[i]!==state){
        faces[i].classList.toggle('ultReady',state==='ready');
        faces[i].classList.toggle('ultActive',state==='active');
        states[i]=state;
      }
      if(living[i]===alive) continue;
      living[i]=alive;
      faces[i].classList.toggle('out',!alive);
      changed=true;
    }
    if(!changed) return;
    lastTeam=team;
    const names=players.filter((p,i)=>living[i]).map(p=>agents[p.hero].label||p.hero);
    const side=team?'Đội đỏ':'Đội xanh';
    element.setAttribute('aria-label',side+' còn '+names.length+' trên '+players.length+' người. '+names.join(', '));
  };
}

export function showClock(time,planted) {
  const clock=document.querySelector('#hud time');
  write(clock,String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0'));
  clock.classList.toggle('planted',planted);
  clock.classList.toggle('urgent',time<=10);
}

export function showVitals(player) {
  for(const id of ['hp','armor']) {
    const number=el(id), value=Math.ceil(player[id]);
    if(number.textContent===String(value)) continue;
    write(number,value);
    number.parentElement.style.setProperty('--fill',value*(id==='hp'?1:2)+'%');
    number.parentElement.classList.toggle('low',id==='hp' && value<=25);
  }
}

export function createWeaponPanel(panel) {
  panel.innerHTML=`
    <div class="weaponTitle"><kbd id="slot"></kbd><span id="weapon"></span></div>
    <div class="weaponArt" aria-hidden="true">
      <img alt="" hidden>
      <svg viewBox="0 0 80 28" class="blade"><path d="m1 16 10-6 33-3 1-5h3l1 6 24-2 5 2-1 7-28 1-1 6h-3l-1-5-30 3z"/></svg>
      <svg viewBox="0 0 80 30" class="device"><path d="M32 6V2h16v4M26 7h28v21H26zM32 13h16m-16 5h4m2 0h4m2 0h4m-16 5h4m2 0h4m2 0h4" stroke="currentColor" stroke-width="2.5" fill="none"/></svg>
    </div>
    <div id="ammo"><b id="mag"></b><span id="reserve"></span></div>
    <div class="bar"></div>`;
  const image=panel.querySelector('img');
  let lastSize;
  return (p,concealed=false)=>{
    const hidden=concealed || p.hp===0;
    if(panel.hidden!==hidden) panel.hidden=hidden;
    if(panel.hidden) return;
    const slot=p.motion.slot, gun=currentGun(p), item=p.guns[slot];
    const fan=slot===3 && p.motion.warFan,axe=slot===3 && p.motion.hatchet,keris=slot===3 && p.motion.keris;
    const id=gun?.id || (slot===4?'bomb':fan?'warfan':axe?'hatchet':keris?'keris':'knife');
    write(el('slot'),keyLabel('Digit'+slot));
    if(panel.dataset.id!==id) {
      panel.dataset.id=id;
      write(el('weapon'),gun?.name || (slot===4?'BOM':fan?'Gilded Spring - War Fan':axe?'Goldsmith - Hatchet':keris?'The Hive - Keris':'Dao găm'));
      image.hidden=!gun && !fan && !axe && !keris;
      if(fan) image.src='assets/textures/Gilded-Spring-War-Fan.webp';
      else if(keris) image.src='assets/textures/The-Hive-Keris.webp';
      else if(axe) image.src='assets/textures/Goldsmith-Hatchet.webp';
      else if(gun) image.src='assets/textures/'+id+'.webp?v=black1';
    }
    const size=gun?magazineSize(p,gun):1;
    if(size!==lastSize){
      lastSize=size;
      panel.style.setProperty('--cell',100/size+'%');
    }
    const status=p.motion.reloading?'Đang nạp':p.bolt?'Lên đạn':'';
    const action=slot===4?'Giữ '+keyLabel('Digit4')+' đặt · '+keyLabel('KeyG')+' thả':({Stab:axe?'Bổ mạnh':'Đâm mạnh',Slash:'Chém nhẹ',KnifeDraw:axe?'Rút rìu':'Rút dao'}[p.motion.active]||'Sẵn sàng');
    write(el('mag'),gun?(item.infinite?'∞':item.ammo):'');
    write(el('reserve'),item?.infinite?'':gun?(status||' / '+(item.reserve===Infinity?'∞':item.reserve)):action);
    panel.classList.toggle('loading',!!status);
    panel.classList.toggle('low',!!gun && item.ammo<=size*.25);
    panel.style.setProperty('--fill',(gun?item.ammo/size:1)*100+'%');
  };
}

// Snapshot the round counter when the kill is credited. Older rows must keep
// their own badge when another kill arrives during the four-second display.
const milestones={
  3:{color:'#81f4ed',digit:'M18 12h12v4l-4 4 4 2v6l-3 3H17v-4h8v-4h-5v-3l5-4h-7z'},
  4:{color:'#d7a5ff',digit:'M23 12h-5l-3 11v4h9v4h5v-4h3v-4h-3v-8h-5v8h-4z'},
  5:{color:'#ffd264',digit:'M18 12h13v4h-9v3h6l3 3v6l-3 3H17v-4h9v-4h-9z'}
};
export function killMedal(killer,victim) {
  const count=killer.kills,medal=milestones[count];
  if(!medal || killer.team===victim.team) return '';
  return `<svg class="killMedal" data-kills="${count}" viewBox="0 0 48 42" role="img"
    aria-label="${count} mạng trong ván" fill="${medal.color}">
    <path d="M1 13 9 16 10 23 4 20z M47 13 39 16 38 23 44 20z"/>
    ${count>=4?'<path d="M3 23 10 26 15 33 7 29z M45 23 38 26 33 33 41 29z"/>':''}
    <path d="M24 5 38 11 36 29 24 40 12 29 10 11Z"/>
    <path fill="#0a1827" d="M24 8 35 13 33 28 24 36 15 28 13 13Z"/>
    ${count===5?'<path d="M11 1 20 5 24 0 28 5 37 1 35 9 24 5 13 9z"/>':''}
    <path fill="#fff" d="${medal.digit}"/>
  </svg>`;
}

// Weapon silhouettes face left in the assets. The surrounding HUD decides direction.
export function attackIcon(hero,source) {
  const gun=guns[source];
  const skill=gun || source==='knife'?null:source;
  const art=document.createElement('span');
  art.className=skill?'skillKill':'killWeapon';
  art.setAttribute('role','img');
  art.setAttribute('aria-label',skill?agents[hero][skill].name:gun?.name||'Dao găm');
  if(skill) {
    art.innerHTML=skillIcon(hero,skill);
  } else if(gun) {
    const icon=new Image();
    icon.alt='';
    icon.src='assets/textures/'+gun.id+'.webp?v=black1';
    art.append(icon);
  } else {
    art.innerHTML='<svg viewBox="0 0 80 28" aria-hidden="true"><path d="m1 16 10-6 33-3 1-5h3l1 6 24-2 5 2-1 7-28 1-1 6h-3l-1-5-30 3z"/></svg>';
  }
  return art;
}

export function createKillFeed(container,viewer) {
  container.setAttribute('role','log');
  container.setAttribute('aria-label','Hạ gục');
  function tag(p) {
    const node=document.createElement('span');
    node.textContent=p.name;
    node.className=p.team?'red':'blue';
    if(p===viewer) node.classList.add('self');
    return node;
  }
  function add(killer,victim,zone,skillKey) {
    const row=document.createElement('div');
    const gun=skillKey?null:currentGun(killer);
    const art=attackIcon(killer.hero,skillKey || gun?.id || 'knife');
    if(killer===viewer || victim===viewer) row.className='involved';
    row.innerHTML=killMedal(killer,victim);
    row.append(avatar(killer.hero),tag(killer),art);
    if(gun && zone==='head') {
      row.insertAdjacentHTML('beforeend',`<svg class="headshot" viewBox="0 0 24 24" role="img" aria-label="Hạ gục bằng phát bắn vào đầu">
        <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <circle cx="12" cy="12" r="8.8"/>
          <path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>
        </g>
        <path fill="currentColor" d="M12 6.6c-2.1 0-3.4 1.5-3.4 3.6 0 2.4 1.5 4.6 3.4 4.6s3.4-2.2 3.4-4.6c0-2.1-1.3-3.6-3.4-3.6ZM7 17.4l2.2-2.5a4 4 0 0 0 5.6 0l2.2 2.5A7 7 0 0 1 7 17.4Z"/>
      </svg>`);
    }
    row.append(tag(victim),avatar(victim.hero));
    row.remaining=4;
    container.prepend(row);
    if(container.childElementCount>4) container.lastElementChild.remove();
  }
  function advance(dt) {
    for(let i=container.childElementCount-1;i>=0;i--) {
      const row=container.children[i];
      row.remaining-=dt;
      if(row.remaining<=0) row.remove();
    }
  }
  return {add,advance,clear:()=>container.replaceChildren()};
}
