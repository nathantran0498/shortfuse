import {agents,heroes,keys} from './agents.js?v=vitra78';
import {agentCard,agentIcon} from './avatars.js';
import {rolePaths,skillIcon} from './agent-symbols.js?v=vitra78';
import {origins} from './origins.js?v=vitra78';
import {guns} from './loadout.js?v=vitra78';

const label=id=>agents[id].label||id;
const weapons={...guns,dagger:{id:'dagger',name:'Dao găm',zone:'Melee'}};
const categories={Pistol:'Súng lục',SMG:'Tiểu liên',Rifle:'Súng trường','Sniper Rifle':'Bắn tỉa',Melee:'Cận chiến'};
const image=id=>'models/'+id+'.webp?v=black1';
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
let selectedHero=heroes[0];
let category='';

function showAgent(root,hero) {
  selectedHero=hero;
  const agent=agents[hero],bio=origins[hero];
  document.title='Shortfuse · '+label(hero);
  if(!root.querySelector('.roster')) {
    root.innerHTML=`<div class="dossier">
      <div class="roster">
        <h2>Đặc vụ <small>${String(heroes.length).padStart(2,'0')}</small></h2>
        <div class="faces">${heroes.map(id=>`<a href="#agents/${id}" data-hero="${id}" style="--tint:${agents[id].color}">
          <img src="${agentIcon(id)}" alt=""><span>${label(id)}</span></a>`).join('')}</div>
      </div>
      <article class="biography"></article></div>`;
  }
  for(const link of root.querySelectorAll('[data-hero]')) {
    if(link.dataset.hero===hero) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  const info=root.querySelector('.biography');
  info.style.setProperty('--tint',agent.color);
  info.innerHTML=`<div class="artwork">
      <img src="${agentCard(hero)}" alt="${label(hero)}">
      <a href="scout.html?hero=${hero}"><svg viewBox="0 0 24 24"><path d="M12 2 2.8 7v10l9.2 5 9.2-5V7zM3 7l9 5 9-5m-9 5v10"/></svg>Xem mô hình 3D</a>
    </div>
    <div class="fileCopy">
      <div class="identity"><svg viewBox="0 0 24 24"><path stroke="none" fill="currentColor" fill-rule="evenodd" d="${rolePaths[agent.role]}"/></svg>${agent.role}<span>${bio.country}</span></div>
      <h1>${label(hero)}</h1>
      <p class="intro">${bio.description}</p>
      <h3>Xuất thân</h3><p>${bio.story}</p>
      <h3>Kỹ năng</h3>
      <div class="abilities" role="group" aria-label="Kỹ năng">${keys.map(k=>`<button data-key="${k}" aria-label="${k} · ${agent[k].name}" title="${agent[k].name}">${skillIcon(hero,k)}<b>${k}</b></button>`).join('')}</div>
      <div class="skillInfo" aria-live="polite"><strong></strong><p></p></div>
    </div>`;
  const buttons=info.querySelectorAll('[data-key]');
  function select(key) {
    for(const btn of buttons) btn.setAttribute('aria-pressed',String(btn.dataset.key===key));
    info.querySelector('.skillInfo strong').textContent=agent[key].name;
    info.querySelector('.skillInfo p').textContent=agent[key].text;
  }
  for(const btn of buttons) btn.onclick=()=>select(btn.dataset.key);
  select('Q');
}

function listWeapons(root) {
  document.title='Shortfuse · Kho đồ';
  const items=Object.values(weapons);
  const zones=['',...new Set(items.map(item=>item.zone))];
  root.innerHTML=`<div class="armory">
    <div class="armoryTop"><h1>Kho đồ</h1>
      <div role="group" aria-label="Loại vũ khí" class="filters">
        ${zones.map(zone=>`<button data-zone="${zone}">${categories[zone]||'Tất cả'}</button>`).join('')}
      </div>
    </div>
    <div class="weaponGrid">${items.map(({id,zone,name})=>`<a href="#inventory/${id}" data-type="${zone}">
        <img src="${image(id)}" alt="">
        <small>${categories[zone]}</small><b>${name}</b>${arrow}
      </a>`).join('')}</div>
    </div>`;
  const filters=root.querySelectorAll('[data-zone]');
  function select(zone) {
    category=zone;
    for(const btn of filters) btn.setAttribute('aria-pressed',String(btn.dataset.zone===zone));
    for(const card of root.querySelectorAll('[data-type]')) card.hidden=!!zone && card.dataset.type!==zone;
  }
  for(const btn of filters) btn.onclick=()=>select(btn.dataset.zone);
  select(category);
}

let studio;
async function preview(container,id) {
  try {
    studio??=import('./weapon-studio.js').then(module=>module.createStudio());
    const viewer=await studio;
    if(container.isConnected) viewer?.show(container,id);
  } catch {
    // The static artwork remains usable without WebGL or on a failed GLB request.
    studio=null;
  }
}

function showSkins(root,id) {
  const {name,zone}=weapons[id];
  const ids=Object.keys(weapons).filter(key=>!category || weapons[key].zone===category);
  const next=delta=>ids[(ids.indexOf(id)+delta+ids.length)%ids.length];
  document.title='Shortfuse · '+name;
  root.innerHTML=`<div class="skins">
      <a href="#inventory" class="toGrid">${arrow}Kho đồ</a>
      <div class="eyebrow">${categories[zone]}</div>
      <h1>${name}</h1>
      <div class="displayCase">
        ${ids.length>1?`<a class="previous" aria-label="Vũ khí trước" href="#inventory/${next(-1)}">${arrow}</a>
          <a class="next" aria-label="Vũ khí tiếp theo" href="#inventory/${next(1)}">${arrow}</a>`:''}
        <div class="weaponView"><img src="${image(id)}" alt="${name}"></div>
      </div>
      <div class="rotationTip" hidden>Kéo để xoay · Nhấp đúp để đặt lại</div>
      <div class="skinChoice">
        <img src="${image(id)}" alt=""><div><small>Skin</small><b>Mặc định</b></div>
        <span><svg viewBox="0 0 24 24"><path d="m4 13 5 5L20 6"/></svg>Đang dùng</span>
      </div>
    </div>`;
  preview(root.querySelector('.weaponView'),id);
}

export function showCollection(root,page,id) {
  if(page==='agents') showAgent(root,heroes.includes(id)?id:selectedHero);
  else if(Object.hasOwn(weapons,id)) {
    if(category && weapons[id].zone!==category) category='';
    showSkins(root,id);
  } else listWeapons(root);
}
