import {agents,purchaseSkill,refundSkill} from './agents.js?v=codaRig1';
import {guns,store,money,offer,refundItem,refundPrice} from './loadout.js?v=damage1';

const modes={auto:'Liên thanh',semi:'Bán tự động',bolt:'Khóa nòng'};
const number=n=>n.toLocaleString('vi-VN');
const zones=['Pistol','SMG','Rifle','Sniper Rifle'];
const maxDamage=Math.max(...Object.values(guns).map(gun=>gun.damage.head));
function damageTable({damage,falloff}) {
  const row=(range,stats)=>`<tr><th scope="row">${range}</th>${[stats.head,stats.body,stats.legs].map(value=>
    `<td>${value}<div class="bar" style="--fill:${100*value/maxDamage}%"></div></td>`).join('')}</tr>`;
  return `<table class="damage">
    <thead><tr><th>Sát thương</th><th>Đầu</th><th>Thân</th><th>Chân</th></tr></thead>
    <tbody>${falloff?
      row('Dưới '+falloff.meters+' m',damage)+row('Từ '+falloff.meters+' m',falloff.damage):
      row('Mọi cự ly',damage)}</tbody>
  </table>`;
}
function art(id) {
  if(guns[id]) return '<img src="models/'+id+'.webp?v=black1" alt="">';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M9 35 11 15 33 7Q50 29 67 7L89 15 91 35 81 42 87 90H13L19 42Z"/>
    <path d="M25 28 50 36 75 28 72 77H28Z" fill="#39586b"/>
    <path d="M27 43H73M27 54H73M27 65H73${id==='heavy'?'M19 63H81V82H19ZM38 64V81M62 64V81':''}"/>
  </svg>`;
}

export function createShop(player,{practice=false,buy,close,canBuy=()=>true,onRefund}) {
  const shop=document.createElement('dialog');
  shop.id='shop';
  shop.setAttribute('aria-labelledby','shopTitle');
  document.body.append(shop);
  const el=q=>shop.querySelector(q);
  const trading=()=>shop.open && canBuy();
  function undoButton(key,name,amount,refund) {
    const button=document.createElement('button');
    button.className='undo';
    button.dataset.undo=key;
    button.title='Hoàn '+name+' · +'+money(amount);
    button.setAttribute('aria-label',button.title);
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4-6 6 6 6M4 10h10a6 6 0 0 1 0 12h-3"/></svg>';
    button.onclick=()=>{
      if(!trading() || !button.isConnected || !refund()) return;
      onRefund?.(store[key]?.slot);
      select(selected,'Đã hoàn '+name+' · +'+money(amount));
    };
    return button;
  }
  function card(id) {
    const item=store[id];
    const button=`<button class="item" data-item="${id}">
      ${art(id)}<b>${item.name}</b><span>${money(item.price)}</span><i></i>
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
  shop.innerHTML=`
    <div class="shop-head">
      <img src="shortfuse.png" alt="Shortfuse">
      <div><div id="round"></div><h2 id="shopTitle">${practice?'Chọn vũ khí':'Mua trang bị'}</h2></div>
      <span class="quickHint">Nhấp đúp để ${practice?'dùng thử':'mua nhanh'}</span>
      <strong id="balance"></strong>
      <button id="closeShop" aria-label="Đóng cửa hàng">Trở lại <kbd>B</kbd></button>
    </div>
    <div class="shop-body">
      <div class="catalog">${zones.map(zone).join('')}${armor}</div>
      <section class="inspect">
        <div id="detail"></div>
        <div id="receipt" role="status"></div>
        <button id="buyAction"></button>
      </section>
    </div>
    <div class="belt"></div>`;
  let selected;
  const abilities=document.createElement('div');
  abilities.className='stock';
  if(!practice) el('.catalog').append(abilities);
  function stock() {
    if(practice || !player.kit) return;
    const hero=agents[player.hero];
    abilities.replaceChildren();
    for(const key of ['Q','C','E']) {
      const a=hero[key],b=document.createElement('button');
      const placed=player.kit.placed[key]||0;
      const n=player.kit[key]+placed,free=!a.price;
      b.dataset.skill=key;
      b.title=a.text;
      b.disabled=free || n>=a.max || a.price>player.cash || (key==='E' && player.kit.extra);
      b.classList.toggle('unaffordable',!free && n<a.max && a.price>player.cash);
      b.innerHTML='<kbd>'+key+'</kbd><div><b>'+a.name+'</b><br>'+(placed?'Đã đặt':free?'Miễn phí':money(a.price))+' · '+n+'/'+a.max+'</div>';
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
    const item=store[id],gun=guns[id];
    const {cost,owned,blocked,exchange,missing}=offer(player,id);
    for(const button of shop.querySelectorAll('[data-item]')) {
      const key=button.dataset.item,deal=offer(player,key);
      button.classList.toggle('owned',deal.owned);
      button.classList.toggle('unaffordable',!practice && (deal.missing>0 || deal.blocked));
      button.setAttribute('aria-pressed',id===key);
      const amount=practice?0:refundPrice(player,key);
      button.querySelector('i').textContent=deal.owned && !amount?'✓':'';
      if(!practice) {
        const card=button.parentNode;
        card.querySelector('.undo')?.remove();
        if(amount) card.append(undoButton(key,store[key].name,amount,()=>refundItem(player,key)));
      }
      button.querySelector('span').textContent=deal.blocked?'Đã có giáp nặng':
        deal.cost<0?'Hoàn '+money(-deal.cost):deal.exchange?'Bù '+money(deal.cost):money(deal.cost);
    }
    el('#balance').textContent=practice?'Thử miễn phí':money(player.cash);
    const armorStatus=player.armor ? number(player.armor)+' / '+store[player.armorTier].armor : '0';
    const stats=gun?`${damageTable(gun)}
      <div class="spec"><span>Băng / Dự trữ</span><b>${gun.capacity} / ${gun.reserve}</b></div>
      <div class="spec"><span>Tốc độ bắn</span><b>${number(gun.rate)} phát/s</b></div>
      <div class="spec"><span>${modes[gun.mode]}</span><b>${gun.mode==='auto'?'Giữ chuột':'Nhấn từng phát'}</b></div>`:
      `<div class="spec"><span>Điểm giáp sau khi mua</span><b>${item.armor}</b></div>
      <div class="spec"><span>Hấp thụ sát thương</span><b>66%</b></div>
      <div class="spec"><span>Giáp hiện tại</span><b>${armorStatus}</b></div>`;
    el('#detail').innerHTML=`<div class="kind">${gun?gun.zone+'　/　Ô '+gun.slot:'Bảo hộ'}</div>
      <h2>${item.name}</h2><div class="hero">${art(id)}</div>${stats}`;
    const action=el('#buyAction');
    const short=!practice&&missing>0;
    action.disabled=(!practice&&(owned||blocked))||short;
    action.textContent=practice?(owned?'Nạp đầy và dùng':'Dùng thử'):
      owned?'Đã trang bị':blocked?'Đã có giáp nặng':short?'Thiếu '+money(missing):
      cost<0?'Đổi giáp · Hoàn '+money(-cost):exchange?'Nâng giáp · Bù '+money(cost):'Mua　·　'+money(cost);
    action.dataset.buy=id;
    const previous=gun&&player.guns[gun.slot];
    const armorNote=!gun && !owned && !blocked && player.armor>0 ?
      (exchange?'Đổi giáp chỉ tính phần chênh lệch.':'Giáp đã mất điểm. Mua giáp mới tính đủ giá.'):'';
    el('#receipt').textContent=message||armorNote||(id==='acr'?'ACR có sẵn ống giảm thanh.':id==='m700'?'Giữ chuột phải để ngắm qua ống kính.':'')||(!practice&&!owned&&!short?(previous?
      'Bạn sẽ bỏ lại '+guns[previous.id].name+' khi đổi súng.':''):'');
    el('.belt').innerHTML=[1,2,3].map(slot=>{
      const held=player.guns[slot];
      return `<span><kbd>${slot}</kbd>${slot===3?'Dao găm':held?guns[held.id].name:'Trống'}</span>`;
    }).join('')+(practice?'':'<span>Giáp　'+armorStatus+'</span>');
  }
  function buySelected() {
    if(!trading() || el('#buyAction').disabled) return;
    const {cost,exchange}=offer(player,selected);
    if(!buy(selected)) return;
    if(practice) {close();return;}
    const receipt=cost<0?'Đã hoàn '+money(-cost)+'.':exchange?'Đã bù '+money(cost)+'.':'Đã mua '+store[selected].name+'.';
    select(selected,receipt);
  }
  for(const b of shop.querySelectorAll('[data-item]')) {
    b.onclick=()=>{
      select(b.dataset.item);
      if(innerWidth<=790) el('.inspect').scrollIntoView({block:'end'});
    };
    b.ondblclick=()=>{
      if(selected===b.dataset.item) buySelected();
    };
  }
  el('#buyAction').onclick=buySelected;
  el('#closeShop').onclick=close;
  shop.oncancel=e=>{e.preventDefault();close();};
  return {
    open(round) {
      el('#round').textContent=practice?'Trường tập bắn':(document.body.dataset.map||'Cảng Đôi')+' · Ván '+round;
      select(practice?'mp5':player.guns[2]?.id==='usp'?'p228':player.guns[player.motion.slot]?.id||'usp');
      shop.showModal();
      shop.scrollTop=0;
    },
    close(){shop.close();}
  };
}
