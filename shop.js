import {guns,store,money} from './loadout.js?v=armory1';

const modes={auto:'Liên thanh',semi:'Bán tự động',bolt:'Khóa nòng'};
const number=n=>n.toLocaleString('vi-VN');
const zones=['Pistol','SMG','Rifle','Sniper Rifle'];
function art(id) {
  if(guns[id]) return '<img src="models/'+id+'.webp?v=rounds1" alt="">';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M9 35 11 15 33 7Q50 29 67 7L89 15 91 35 81 42 87 90H13L19 42Z"/>
    <path d="M25 28 50 36 75 28 72 77H28Z" fill="#39586b"/>
    <path d="M27 43H73M27 54H73M27 65H73${id==='heavy'?'M19 63H81V82H19ZM38 64V81M62 64V81':''}"/>
  </svg>`;
}

export function createShop(player,{practice=false,buy,close}) {
  const shop=document.createElement('dialog');
  shop.id='shop';
  shop.setAttribute('aria-labelledby','shopTitle');
  document.body.append(shop);
  const el=q=>shop.querySelector(q);
  function card(id) {
    const item=store[id];
    return `<button class="item" data-item="${id}">
      ${art(id)}<b>${item.name}</b><span>${money(item.price)}</span><i></i>
    </button>`;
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
  function select(id,message='') {
    selected=id;
    const item=store[id],gun=guns[id],owned=gun?player.guns[item.slot]?.id===id:player.armor>=item.armor;
    const cash=player.cash,missing=item.price-cash;
    for(const button of shop.querySelectorAll('[data-item]')) {
      const key=button.dataset.item,product=store[key];
      const has=product.slot?player.guns[product.slot]?.id===key:player.armor>=product.armor;
      button.classList.toggle('owned',has);
      button.classList.toggle('unaffordable',!practice && cash<product.price && !has);
      button.setAttribute('aria-pressed',id===key);
      button.querySelector('i').textContent=has?'✓':'';
    }
    el('#balance').textContent=practice?'Thử miễn phí':money(cash);
    const stats=gun?`<h4>Sát thương</h4>
      <div class="damage">${['Đầu','Thân','Chân'].map((label,i)=>{
        const value=[gun.damage.head,gun.damage.body,gun.damage.legs][i];
        return `<div>${label}<b>${value}</b><div class="bar" style="--fill:${value/2}%"></div></div>`;
      }).join('')}</div>
      <div class="spec"><span>Băng / Dự trữ</span><b>${gun.capacity} / ${gun.reserve}</b></div>
      <div class="spec"><span>Tốc độ bắn</span><b>${number(gun.rate)} phát/s</b></div>
      <div class="spec"><span>${modes[gun.mode]}</span><b>${gun.mode==='auto'?'Giữ chuột':'Nhấn từng phát'}</b></div>`:
      `<div class="spec"><span>Điểm giáp</span><b>+${item.armor}</b></div>
      <div class="spec"><span>Hấp thụ sát thương</span><b>66%</b></div>
      <div class="spec"><span>Giáp hiện tại</span><b>${Math.ceil(player.armor)} / 50</b></div>`;
    el('#detail').innerHTML=`<div class="kind">${gun?gun.zone+'　/　Ô '+gun.slot:'Bảo hộ'}</div>
      <h2>${item.name}</h2><div class="hero">${art(id)}</div>${stats}`;
    const action=el('#buyAction');
    const short=!practice&&missing>0;
    action.disabled=(!practice&&owned)||short;
    action.textContent=practice?(owned?'Nạp đầy và dùng':'Dùng thử'):
      owned?'Đã trang bị':short?'Thiếu '+money(missing):'Mua　·　'+money(item.price);
    action.dataset.buy=id;
    const previous=gun&&player.guns[gun.slot];
    el('#receipt').textContent=message||(id==='acr'?'ACR có sẵn ống giảm thanh.':id==='m700'?'Giữ chuột phải để ngắm qua ống kính.':'')||(!practice&&!owned&&!short?(previous?
      'Bạn sẽ bỏ lại '+guns[previous.id].name+' khi đổi súng.':!gun&&player.armor?'Giáp mới thay giáp hiện tại.':''):'');
    el('.belt').innerHTML=[1,2,3].map(slot=>{
      const held=player.guns[slot];
      return `<span><kbd>${slot}</kbd>${slot===3?'Dao găm':held?guns[held.id].name:'Trống'}</span>`;
    }).join('')+(practice?'':'<span>Giáp　'+Math.ceil(player.armor)+'/50</span>');
  }
  for(const b of shop.querySelectorAll('[data-item]')) b.onclick=()=>{
    select(b.dataset.item);
    if(innerWidth<=790) el('.inspect').scrollIntoView({block:'end'});
  };
  el('#buyAction').onclick=()=>{
    if(!shop.open||!buy(selected)) return;
    if(practice) close();
    else select(selected,'Đã mua '+store[selected].name+'.');
  };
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
