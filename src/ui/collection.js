import {showStore,lockIcon,updateWallet} from './storefront.js';
import {agentRoster} from '../core/agent-access.js';
import {confirmUnlock,unlockCost} from './agent-unlock.js';
import {expiresLabel,hasGift,expiryDate} from '../core/outbreak-gifts.js';
import {readCareer} from '../core/career-account.js';
import {finishes,outbreakPreviews,equippedSkin,selectExclusive,selectGoldsmith,readWallet} from '../weapons/skin-choice.js';
import {agents,heroes,keys} from '../agents/agents.js';
import {agentCard,agentIcon} from './avatars.js';
import {rolePaths,skillIcon} from './agent-symbols.js';
import {origins} from '../agents/origins.js';
import {guns} from '../weapons/loadout.js';

const label=id=>agents[id].label||id;
const weapons={...guns,dagger:{id:'dagger',name:'Dao găm',zone:'Melee'}};
const categories={Pistol:'Súng lục',SMG:'Tiểu liên',Rifle:'Súng trường','Sniper Rifle':'Bắn tỉa',Melee:'Cận chiến'};
const finishFor=id=>finishes.find(item=>item.weapon===id);
function equippedImage(id) {
  try{return equippedSkin(id)?.image??image(id);}catch{return image(id);}
}
const image=id=>'assets/textures/'+id+'.webp?v=black1';
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
let selectedHero;
let category='';

function showAgent(root,hero) {
  const {order,owned}=agentRoster(readCareer());
  hero??=order[0];
  selectedHero=hero;
  const agent=agents[hero],bio=origins[hero];
  document.title='Shortfuse · '+label(hero);
  const rosterKey=[...owned].join(',');
  if(root.querySelector('.roster')?.dataset.owned!==rosterKey) {
    root.innerHTML=`<div class="dossier">
      <div class="roster" data-owned="${rosterKey}">
        <h2>Đặc vụ <small>${owned.size} / ${order.length}</small></h2>
        <div class="faces">${order.map(id=>`<a href="#agents/${id}" data-hero="${id}" style="--tint:${agents[id].color}"
            aria-label="${label(id)}${owned.has(id)?'':' · Chưa mở khóa'}">
          <img src="${agentIcon(id)}" alt="">${owned.has(id)?'':`<i>${lockIcon}</i>`}<span>${label(id)}</span></a>`).join('')}</div>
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
      ${owned.has(hero)?'':`<button type="button" class="unlockHero">Mở khóa ${unlockCost}</button>`}
    </div>
    <div class="fileCopy">
      <div class="identity"><svg viewBox="0 0 24 24"><path stroke="none" fill="currentColor" fill-rule="evenodd" d="${rolePaths[agent.role]}"/></svg>${agent.role}<span>${bio.country}</span></div>
      <h1>${label(hero)}</h1>
      ${bio.realName?`<small class="realName">Tên thật · ${bio.realName}</small>`:''}
      <p class="intro">${bio.description}</p>
      <h3>Xuất thân</h3><p>${bio.story}</p>
      <h3>Kỹ năng</h3>
      <div class="abilities" role="group" aria-label="Kỹ năng">${keys.map(k=>`<button data-key="${k}" aria-label="${k} · ${agent[k].name}" title="${agent[k].name}">${skillIcon(hero,k)}<b>${k}</b></button>`).join('')}</div>
      <div class="skillInfo" aria-live="polite"><strong></strong><p></p></div>
    </div>`;
  const unlock=info.querySelector('.unlockHero');
  if(unlock)unlock.onclick=()=>confirmUnlock(hero,()=>{
    updateWallet();
    showAgent(root,hero);
    root.querySelector('.faces [aria-current]').scrollIntoView({block:'nearest',inline:'nearest'});
  });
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
        <img src="${equippedImage(id)}" alt="">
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
async function preview(container,id,active) {
  try {
    studio??=import('./viewer/weapon-studio.js').then(module=>module.createStudio());
    const viewer=await studio;
    if(container.isConnected) await viewer?.show(container,id,active);
  } catch {
    // The static artwork remains usable without WebGL or on a failed GLB request.
    studio=null;
  }
}

function showSkins(root,id) {
  const {name,zone}=weapons[id];
  const ids=Object.keys(weapons).filter(key=>!category || weapons[key].zone===category);
  const next=delta=>ids[(ids.indexOf(id)+delta+ids.length)%ids.length];
  root.innerHTML=`<div class="skins">
      <a href="#inventory" class="toGrid">${arrow}Kho đồ</a>
      <div class="eyebrow">${categories[zone]}</div>
      <h1></h1>
      <div class="displayCase">
        ${ids.length>1?`<a class="previous" aria-label="Vũ khí trước" href="#inventory/${next(-1)}">${arrow}</a>
          <a class="next" aria-label="Vũ khí tiếp theo" href="#inventory/${next(1)}">${arrow}</a>`:''}
        <div class="weaponView"><img src="${image(id)}" alt="${name}"></div>
      </div>
      <div class="rotationTip" hidden>Kéo để xoay · Nhấp đúp để đặt lại</div>
      <div class="finishes" role="group" aria-label="Skin"></div>
      <div class="skinError" role="status"></div>
    </div>`;
  const choices=root.querySelector('.finishes'),container=root.querySelector('.weaponView');
  const sale=finishFor(id),exclusive=outbreakPreviews.find(item=>item.weapon===id);
  const options=[null,...[sale,exclusive].filter(Boolean)];
  let unlocked=false,current,equipped,until;
  try {
    const wallet=readWallet(),career=readCareer();
    unlocked=sale && wallet.owned.includes(sale.id);
    until=career?.gifts?.skins?.[exclusive?.id];
    equipped=equippedSkin(id,career,wallet);
  } catch {}
  for(const item of options) {
    const locked=item && (item===exclusive?!hasGift(until):!unlocked);
    const button=document.createElement(options.length>1?'button':'div');
    button.className='skinChoice';
    const label=item?.name??name+' mặc định';
    const img=new Image();
    img.src=item?.image??image(id);
    img.alt=label;
    button.append(img);
    if(locked) {
      button.classList.add('locked');
      button.setAttribute('aria-label',label+' bị khóa · Xem trước');
      button.insertAdjacentHTML('beforeend',lockIcon);
    }
    if(options.length>1) button.onclick=()=>{
      if(item===current) return;
      if(locked || (item===exclusive && !hasGift(until)))return display(item);
      if((equipped??null)!==item){
        const change=item??equipped;
        const saved=change===exclusive?selectExclusive(change,!!item):selectGoldsmith(!!item,change);
        if(!saved){
          root.querySelector('.skinError').textContent='Không lưu được lựa chọn skin.';
          return;
        }
        equipped=item;
      }
      display(item);
    };
    choices.append(button);
  }
  function display(item) {
    current=item;
    const campaign=!!item && item===exclusive;
    for(const [i,choice] of [...choices.children].entries()) {
      if(options.length>1) choice.setAttribute('aria-pressed',String(item===options[i]));
    }
    const note=root.querySelector('.skinError');
    note.textContent=campaign?(hasGift(until)?'Đã trang bị · '+expiresLabel(until):'Xem trước · Độc quyền OUTBREAK'):
      item && !unlocked?'Xem trước · Chưa sở hữu':'';
    note.title=campaign && hasGift(until)?expiryDate(until):'';
    const title=item?.name??name;
    root.querySelector('h1').textContent=title;
    document.title='Shortfuse · '+title;
    const img=container.querySelector('img');
    img.src=item?.image??image(id);
    img.alt=title;
    img.hidden=false;
    container.querySelector('canvas')?.remove();
    root.querySelector('.rotationTip').hidden=true;
    preview(container,id,item);
  }
  display(equipped??null);
}

export function showCollection(root,page,id) {
  if(page==='store') showStore(root,preview,id);
  else if(page==='agents') showAgent(root,heroes.includes(id)?id:selectedHero);
  else if(Object.hasOwn(weapons,id)) {
    if(category && weapons[id].zone!==category) category='';
    showSkins(root,id);
  } else listWeapons(root);
}
