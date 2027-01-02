import {campaignName,maps} from '../core/game-labels.js';
import {keyLabel} from '../core/controls.js';
import {agents,purchaseSkill,refundSkill} from '../agents/agents.js';
import {guns,store,money,offer,refundItem,refundPrice,magazineSize} from '../weapons/loadout.js';
import {agentIcon} from './avatars.js';
import {skillIcon} from './skill-icons.js';

const marks={
  clock:'M12 8v5l3 2 M9 2h6 M12 5a8.5 8.5 0 1 0 .01 0',
  wallet:'M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7 M21 12h-5a2.5 2.5 0 0 0 0 5h5',
  ammo:'M4 19V9l2-5 2 5v10z M4 15h4 M11 19V9l2-5 2 5v10z M11 15h4 M18 19V9l2-5 2 5v10z M18 15h4',
  rate:'M3 18a10 10 0 1 1 18 0 M12 15l5-6 M5 12l1 1M8 7l1 2M13 6v2',
  target:'M12 4a8 8 0 1 0 .01 0 M12 1v6m0 10v6M1 12h6m10 0h6 M12 12h.01',
  shield:'M12 2 3 5v5q0 8 9 12 9-4 9-12V5z M12 7v9M8 11h8',
  check:'m4 12 5 5L20 6',
  cart:'M2 4h3l3 12h11l3-9H6 M9 20h1m7 0h1',
  mouse:'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0z M12 2v8M5 10h14',
  undo:'m9 4-6 6 6 6M4 10h10a5 5 0 0 1 0 10h-3'
};
function icon(name) {
  return `<svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${marks[name]}"/></svg>`;
}

const modes={auto:'Liên thanh',semi:'Bán tự động',bolt:'Khóa nòng'};
const number=n=>n.toLocaleString('vi-VN');
const zones=['Pistol','SMG','Rifle','Sniper Rifle'];
const maxDamage=Math.max(...Object.values(guns).map(gun=>gun.damage.head));
function damageTable({damage,falloff},scale=1) {
  const row=(range,stats)=>`<tr><th scope="row">${range}</th>${[stats.head,stats.body,stats.legs].map(v=>Math.round(v*scale)).map(value=>
    `<td>${value}<div class="damageBar" style="--fill:${100*value/maxDamage}%"></div></td>`).join('')}</tr>`;
  return `<table class="damage">
    <thead><tr><th>Cự ly</th><th>Đầu</th><th>Thân</th><th>Chân</th></tr></thead>
    <tbody>${falloff?
      row('Dưới '+falloff.meters+' m',damage)+row('Từ '+falloff.meters+' m',falloff.damage):
      row('Mọi cự ly',damage)}</tbody>
  </table>`;
}
function art(id) {
  if(guns[id]) return '<img src="assets/textures/'+id+'.webp?v=black1" alt="">';
  const heavy=id==='heavy';
  return `<svg viewBox="0 0 112 96" aria-hidden="true" class="vest">
    <g stroke="#0f1c28" stroke-width="2" stroke-linejoin="round">
      <path fill="#374b5e" d="M17 12 37 5 45 18H67L75 5 95 12 89 34 99 50 94 83 56 91 18 83 13 50 23 34Z"/>
      <path fill="#8295a5" d="M19 12 34 6 42 26 25 32ZM93 12 78 6 70 26 87 32Z"/>
      ${heavy?'<path fill="#566f84" d="M18 10 6 24 3 41 22 46 30 16ZM94 10 106 24 109 41 90 46 82 16Z"/><path fill="#263745" d="M12 49H100V78H12Z"/>':''}
      <path fill="#617c92" d="M21 36 35 22H77L91 36 87 82 56 87 25 82Z"/>
      <path fill="#394f63" d="M21 36 56 45 91 36 87 82 56 87 25 82Z"/>
      <path fill="#263646" d="M31 42 56 48 81 42 77 75 56 79 35 75Z"/>
      <path stroke="#8297a6" d="M36 52 56 56 76 52M37 60 56 64 75 60M38 68 56 72 74 68" fill="none"/>
      ${heavy?'<path fill="#526679" d="M17 54h24v27H17zM44 57h24v27H44zM71 54h24v27H71z"/><path fill="#8192a3" d="M16 53h26v9l-13 4-13-4ZM43 56h26v9l-13 4-13-4ZM70 53h26v9l-13 4-13-4Z"/>':''}
      <path fill="#fbc27a" d="M43 29H69V36H43Z"/>
    </g>
  </svg>`;
}
function spec(symbol,label,value) {
  return `<div class="spec">${icon(symbol)}${label}<b>${value}</b></div>`;
}

export function createShop(player,{practice=false,buy,close,canBuy=()=>true,onRefund,refundStore=id=>refundItem(player,id),extras=null}) {
  const shop=document.createElement('dialog');
  shop.id='shop';
  shop.setAttribute('aria-labelledby','shopTitle');
  document.body.append(shop);
  const el=q=>shop.querySelector(q);
  const products=extras?{...store,...extras.items}:store;
  const picture=id=>extras?.items[id]?extras.art(id):art(id);
  function dealFor(id) {
    const it=extras?.items[id];
    if(!it)return offer(player,id);
    const owned=extras.count(id)>=extras.limit(id),cost=extras.price(id);
    return {owned,blocked:false,cost,missing:owned?0:Math.max(0,cost-player.cash)};
  }
  const trading=()=>shop.open && canBuy();
  function undoButton(key,name,amount,refund) {
    const button=document.createElement('button');
    button.className='undo';
    button.dataset.undo=key;
    button.title='Hoàn '+name+' · +'+money(amount);
    button.setAttribute('aria-label',button.title);
    button.innerHTML=icon('undo');
    button.onclick=()=>{
      if(!trading() || !button.isConnected || !refund()) return;
      onRefund?.(store[key]?.slot);
      select(selected,'Đã hoàn '+name+' · +'+money(amount));
    };
    return button;
  }
  function card(id) {
    const item=products[id];
    const button=`<button class="item" data-item="${id}">
      <div class="illustration">${picture(id)}</div>
      <b>${item.name}</b>${extras?.items[id]?'<small class="quantity"></small>':item.armor?`<small>+${item.armor} giáp</small>`:''}<span></span><i>${icon('check')}</i>
    </button>`;
    return practice?button:`<div class="shopCard">${button}</div>`;
  }
  function zone(name) {
    const ids=Object.keys(guns).filter(id=>guns[id].zone===name);
    return `<section class="zone" style="--cols:${ids.length}"><h3>${name}</h3>
      <div>${ids.map(card).join('')}</div></section>`;
  }
  const armor=practice?'':`<section class="zone protection" style="--cols:2"><h3>Giáp</h3>
    <div>${card('light')}${card('heavy')}</div></section>`;
  const extraZones=extras?extras.sections.map(({title,ids})=>
    `<section class="zone equipment" style="--cols:${ids.length}"><h3>${title}${ids.includes('med')?'<span id="shopHealth"></span>':''}</h3>
      <div>${ids.map(card).join('')}</div></section>`).join(''):'';
  shop.classList.toggle('practice',practice);
  shop.innerHTML=`
    <div class="shop-head">
      <div class="identity">
        <div class="portrait"></div>
        <div><h2 id="shopTitle">${practice?'Chọn vũ khí':'Mua trang bị'}</h2><div id="round"></div></div>
      </div>
      <div class="buyClock" hidden>${icon('clock')}<span></span></div>
      <div class="account">${icon('wallet')}<strong id="balance"></strong>
        <button id="closeShop" aria-label="Đóng cửa hàng">Trở lại <kbd data-key-code="KeyB">${keyLabel('KeyB')}</kbd></button>
      </div>
    </div>
    <div class="shop-body">
      <div class="catalog">
        ${zones.map(zone).join('')}${armor}
        ${extras?extraZones:practice?'':'<section class="zone powers" style="--cols:3"><h3>Kỹ năng <span></span></h3><div class="stock"></div></section>'}
      </div>
      <section class="inspect">
        <div id="detail"></div>
        <div id="receipt" role="status"></div>
        <button id="buyAction"></button>
      </section>
    </div>
    <div class="belt"><div class="equipped"></div>
      <span class="quickHint">${icon('mouse')}Nhấp đúp để ${practice?'dùng thử':'mua nhanh'}</span>
    </div>`;
  let selected;
  const abilities=el('.stock');
  function stock() {
    if(!abilities || !player.kit) return;
    const hero=agents[player.hero];
    const who=hero.label||player.hero;
    el('.powers h3 span').textContent=who;
    abilities.replaceChildren();
    for(const key of ['Q','C','E']) {
      const a=hero[key],b=document.createElement('button');
      const placed=player.kit.placed[key]||0;
      const n=player.kit[key]+placed,free=!a.price;
      b.dataset.skill=key;
      const ready=player.kit[key];
      const count=ready+' trên '+a.max+' lượt sẵn sàng'+(placed?', '+placed+' đã đặt':'');
      b.title=a.text+' • '+count;
      const price=placed?'Đã đặt':free?'Miễn phí':n>=a.max?'Đã đủ':money(a.price);
      b.setAttribute('aria-label',key+' · '+a.name+' · '+price+' · '+count);
      b.disabled=free || n>=a.max || a.price>player.cash || (key==='E' && player.kit.extra);
      b.classList.toggle('unaffordable',!free && n<a.max && a.price>player.cash);
      const segments=Array.from({length:a.max},(_,i)=>
        `<i class="${i<ready?'ready':i<n?'placed':''}"></i>`).join('');
      b.innerHTML=`${skillIcon(player.hero,key)}
        <div class="ability"><b>${a.name}</b>
          <div class="skillCost"><kbd>${keyLabel('Key'+key)}</kbd><span>${price}</span></div>
          <div class="charges" aria-hidden="true">${segments}</div>
        </div>`;
      b.onclick=()=>{
        if(trading() && purchaseSkill(player,key)) select(selected,'Đã mua '+a.name+'.');
      };
      const card=document.createElement('div');
      card.className='shopCard';
      card.append(b);
      if(player.kit.refundable[key]) card.append(undoButton(key,a.name,a.price,()=>refundSkill(player,key)));
      abilities.append(card);
    }
  }
  function select(id,message='') {
    selected=id;
    stock();
    const item=products[id],gun=guns[id],extra=extras?.items[id];
    const {cost,owned,blocked,exchange,missing}=dealFor(id);
    for(const button of shop.querySelectorAll('[data-item]')) {
      const key=button.dataset.item,deal=dealFor(key),supply=extras?.items[key];
      if(extras&&products[key].armor)button.querySelector('small').hidden=!!deal.blocked;
      if(supply){
        const prefix=supply.key?'['+keyLabel('Digit'+supply.key)+']  ':'Cấp ';
        button.querySelector('.quantity').textContent=prefix+extras.count(key)+' / '+extras.limit(key);
      }
      button.classList.toggle('owned',deal.owned);
      button.classList.toggle('unaffordable',!practice && (deal.missing>0 || deal.blocked));
      button.setAttribute('aria-pressed',id===key);
      const amount=practice?0:supply?extras.refundPrice(key):refundPrice(player,key);
      button.querySelector('i').hidden=!deal.owned || !!amount;
      if(!practice) {
        const card=button.parentNode;
        card.querySelector('.undo')?.remove();
        if(amount) card.append(undoButton(key,products[key].name,amount,()=>supply?extras.refund(key):refundStore(key)));
      }
      button.querySelector('span').textContent=deal.owned?(supply?'Đã đủ':'Đang dùng'):deal.blocked?'Đã có giáp nặng':
        deal.cost<0?'Hoàn '+money(-deal.cost):deal.exchange?'Bù '+money(deal.cost):money(deal.cost);
    }
    if(extras)el('#shopHealth').textContent=Math.ceil(player.hp)+' / '+player.maxHP+' HP';
    el('#balance').textContent=practice?'Thử miễn phí':money(player.cash);
    const armorStatus=player.armor ? number(player.armor)+' / '+store[player.armorTier].armor : '0';
    const stats=extra?`
      <h3>${item.key?'Vật phẩm':'Nâng cấp'}</h3><p>${item.hint}</p>
      ${spec('cart',item.key?'Đang mang':'Cấp hiện tại',extras.count(id)+' / '+extras.limit(id))}
      ${item.key?spec('target','Sử dụng','Phím '+keyLabel('Digit'+item.key)):
        spec('wallet','Giá từng cấp',item.prices.slice(0,extras.limit(id)).map(money).join(' · '))}`:gun?`
      <h3>Sát thương</h3>${damageTable(gun,extras?.scale?.(gun))}
      ${spec('ammo','Băng / Dự trữ',extras?.unlimited?.(gun)?'∞ · Không cần nạp':magazineSize(player,gun)+' / '+(extras?.infiniteReserve?'∞':gun.reserve))}
      ${spec('rate','Tốc độ bắn',number(gun.rate)+' phát/s')}
      ${spec('target',modes[gun.mode],gun.mode==='auto'?'Giữ chuột':'Nhấn từng phát')}`:
      `<h3>Bảo vệ</h3>
      ${spec('shield','Giáp sau khi mua',item.armor)}
      ${spec('target','Hấp thụ sát thương','66%')}
      ${spec('shield','Giáp hiện tại',armorStatus)}`;
    el('#detail').innerHTML=`<div class="kind">${extra?campaignName:gun?gun.zone+'　/　Ô '+gun.slot:'Bảo hộ'}</div>
      <h2>${item.name}</h2><div class="hero">${picture(id)}</div>${stats}`;
    const action=el('#buyAction');
    const short=!practice&&missing>0;
    action.disabled=(!practice&&(owned||blocked))||short;
    action.textContent=practice?(owned?'Nạp đầy và dùng':'Dùng thử'):
      owned?(extra?'Đã đủ':'Đã trang bị'):blocked?'Đã có giáp nặng':short?'Thiếu '+money(missing):
      cost<0?'Đổi giáp · Hoàn '+money(-cost):exchange?'Nâng giáp · Bù '+money(cost):'Mua　·　'+money(cost);
    if(!practice && (owned || !action.disabled)) action.insertAdjacentHTML('afterbegin',icon(owned?'check':'cart'));
    action.dataset.buy=id;
    const previous=gun&&player.guns[gun.slot];
    const armorNote=!extra && !gun && !owned && !blocked && player.armor>0 ?
      (exchange?'Đổi giáp chỉ tính phần chênh lệch.':'Giáp đã mất điểm. Mua giáp mới tính đủ giá.'):'';
    el('#receipt').textContent=message||armorNote||(id==='acr'?'ACR có sẵn ống giảm thanh.':id==='m700'?'Giữ chuột phải để ngắm qua ống kính.':'')||(!practice&&!owned&&!short?(previous?
      'Bạn sẽ bỏ lại '+guns[previous.id].name+' khi đổi súng.':''):'');
    el('.equipped').innerHTML=[1,2,3].map(slot=>{
      const held=player.guns[slot];
      return `<span><kbd>${keyLabel('Digit'+slot)}</kbd>${slot===3?(player.motion?.warFan?'War Fan':player.motion?.hatchet?'Hatchet':player.motion?.keris?'Keris':'Dao găm'):held?guns[held.id].name:'Trống'}</span>`;
    }).join('')+(practice?'':'<span>'+icon('shield')+'Giáp '+armorStatus+'</span>');
  }
  function buySelected() {
    if(!trading() || el('#buyAction').disabled) return;
    const {cost,exchange}=dealFor(selected);
    if(!buy(selected)) return;
    if(practice) {close();return;}
    const receipt=cost<0?'Đã hoàn '+money(-cost)+'.':exchange?'Đã bù '+money(cost)+'.':'Đã mua '+products[selected].name+'.';
    select(selected,receipt);
  }
  for(const b of shop.querySelectorAll('[data-item]')) {
    b.onclick=()=>select(b.dataset.item);
    b.ondblclick=()=>{
      if(selected===b.dataset.item) buySelected();
    };
  }
  el('#buyAction').onclick=buySelected;
  el('#closeShop').onclick=close;
  shop.oncancel=e=>{e.preventDefault();close();};
  return {
    dialog:shop,
    open(round) {
      if(extras){
        el('#closeShop').firstChild.textContent='Vào đợt '+round+' ';
        el('#closeShop').setAttribute('aria-label','Vào đợt '+round);
      }
      el('#round').textContent=extras?extras.round(round):practice?'Trường tập bắn':(document.body.dataset.map||maps.port)+' · Ván '+round;
      el('.portrait').innerHTML=practice?'':`<img src="${agentIcon(player.hero)}" alt="">`;
      el('.buyClock').hidden=true;
      select(extras?'med':practice?'mp5':player.guns[2]?.id==='usp'?'p228':player.guns[player.motion.slot]?.id||'usp');
      shop.showModal();
      shop.scrollTop=0;
    },
    setTime(seconds) {
      const clock=el('.buyClock'),value='00:'+String(seconds).padStart(2,'0');
      clock.hidden=false;
      if(clock.lastElementChild.textContent===value) return;
      clock.lastElementChild.textContent=value;
      clock.classList.toggle('urgent',seconds<=5);
    },
    close(){shop.close();}
  };
}
