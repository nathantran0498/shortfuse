import {campaignName} from '../core/game-labels.js';
import {gildedSpring,springActive,pairBonus,skinPrice,bundleOffer,buyBundle,readWallet,finishes,equippedIds,buyGoldsmith,selectGoldsmith,formatCoins} from '../weapons/skin-choice.js';

const coin='<img class="coin" src="coin.svg" alt="xu">';
export const lockIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></svg>';
const check='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 13 5 5L20 6"/></svg>';

export function updateWallet() {
  const balance=document.querySelector('#wallet span');
  try {
    const wallet=readWallet();
    balance.textContent=formatCoins(wallet.coins);
    balance.parentElement.title=balance.textContent+' xu cửa hàng';
    return wallet;
  } catch {
    balance.textContent='—';
    return null;
  }
}

const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
const stacks='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>';
const tiles='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>';

// Derive the catalog from the same “Collection - Weapon” names as the product view.
const collections=new Map();
for(const item of finishes) {
  const [name]=item.name.split(' - ');
  const key=encodeURIComponent(name.toLowerCase().replaceAll(' ','-'));
  if(!collections.has(key)) collections.set(key,{name,key,items:[]});
  collections.get(key).items.push(item);
}

function collectionCard({name,key,items},owned) {
  const count=items.filter(item=>owned.has(item.id)).length;
  const cover=items.find(item=>item.weapon==='ak'||item.weapon==='acr')??items[0];
  return `<a draggable="false" class="shopTile setTile" data-finish="${cover.id}" href="#store/collection/${key}">
    <div class="tileArt">
      <span class="setCount">${stacks}${items.length} skin</span>
      <img draggable="false" loading="lazy" src="${cover.image}" alt="">
    </div>
    <div class="tileInfo">
      <div><h2>${name}</h2><span>Đã sở hữu ${count}/${items.length}</span></div>
      ${arrow}
    </div>
  </a>`;
}

function skinCard(item,path,wallet,equipped) {
  const price=skinPrice(item,wallet);
  const [series,model]=item.name.split(' - ');
  const status=wallet?.owned.includes(item.id)?
    `<span class="ownedSkin">${check}${equipped.has(item.id)?'Đang dùng':'Đã sở hữu'}</span>`:
    `<span class="tilePrice">${price?coin+formatCoins(price):'Miễn phí'}</span>`;
  return `<a draggable="false" class="shopTile skinTile" data-finish="${item.id}" href="${path}/${item.id}">
    <div class="tileArt"><img draggable="false" loading="lazy" src="${item.image}" alt=""></div>
    <div class="tileInfo"><small>${series}</small><h2>${model}</h2>${status}</div>
  </a>`;
}

function featuredBundle(wallet,detail) {
  const {items,id,end}=gildedSpring;
  const offer=bundleOffer(wallet??{owned:[]});
  if(!offer)return '';
  const {price,missing,gift}=offer;
  const lastInstant=new Date(end-1);
  const until=lastInstant.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23',day:'2-digit',month:'2-digit',year:'numeric'});
  const complete=!missing.length;
  const label=complete?'Đã sở hữu trọn bộ':price===0?'Nhận miễn phí':missing.length<items.length?'Mua phần còn lại':'Mua trọn bộ';
  const destination='#store/collection/'+id+(detail?'/'+items[0].id:'');
  const shortfall=price-(wallet?.coins??0);
  return `<section class="springBanner" aria-labelledby="springTitle">
    <a class="springArt" href="${destination}" aria-label="Xem bộ Gilded Spring" draggable="false">
      ${items.map(s=>`<img draggable="false" class="spring-${s.weapon}" src="${s.image}" alt="">`).join('')}
    </a>
    <div class="springInfo">
      <div class="springLabel">Featured Bundle</div>
      <h2 id="springTitle">Gilded Spring</h2>
      <div class="springOffer">${complete?'Firecracker · Cherry Blossom · Festival Dance':'Mua <b>2 món bất kỳ</b>, tặng ngay món còn lại'}</div>
      <time class="springEnd" datetime="${lastInstant.toISOString()}">Đến ${until} (GMT+7)</time>
      <div class="springActions">
        ${complete?`<span class="ownedSkin">${check}${label}</span>`:`<button class="goldButton" type="button" aria-haspopup="dialog"${wallet?'':' disabled'}>${label}${price?`<span>${coin}${formatCoins(price)}</span>`:''}</button>`}
        <a href="${destination}">${detail?'Xem ACR':'Xem bộ'} ${arrow}</a>
      </div>
      <div class="springStatus" role="status">${wallet?'':'Không đọc được ví xu.'}</div>
    </div>
    ${complete?'':`<dialog class="purchase" aria-labelledby="springBill">
      <div class="eyebrow">Xác nhận mua</div><h2 id="springBill">Gilded Spring</h2>
      ${items.map(s=>`<div class="bill">${s.name.split(' - ')[1]}<b>${!missing.includes(s)?'Đã sở hữu':s===gift?'Miễn phí':coin+formatCoins(s.price)}</b></div>`).join('')}
      <div class="bill">Tổng cộng <b>${coin}${formatCoins(price)}</b></div>
      <div class="bill">${shortfall>0?'Còn thiếu':'Số dư sau khi mua'} <b>${coin}${formatCoins(Math.abs(shortfall))}</b></div>
      <div class="confirmActions"><button type="button" autofocus>Hủy</button>
        <button class="goldButton" type="button"${shortfall>0?' disabled':''}>${price?'Mua':'Nhận'} và trang bị</button></div>
    </dialog>`}
  </section>`;
}

function bindBundle(root,wallet,refresh){
  const dialog=root.querySelector('.springBanner dialog');
  if(!dialog || !wallet)return;
  const {price}=bundleOffer(wallet)??{};
  root.querySelector('.springActions button').onclick=()=>dialog.showModal();
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.querySelector('.goldButton').onclick=()=>{
    dialog.close();
    try{
      const bought=buyBundle(price);
      refresh();
      const status=root.querySelector('.springStatus');
      if(status)status.textContent=bought?'Đã trang bị cả 3 skin.':'Ví xu đã thay đổi. Hãy kiểm tra lại trước khi mua.';
    }catch{root.querySelector('.springStatus').textContent='Không lưu được giao dịch. Vui lòng thử lại.';}
  };
}

export function showStore(root,preview,route='') {
  document.title='Shortfuse · Cửa hàng';
  const [tab,key,product]=route.split('/');
  const group=tab==='collection'?collections.get(key):null;
  const all=tab==='skins';
  const path=group?'#store/collection/'+group.key:'#store/skins';
  const items=group?.items??finishes;
  // Also accept existing #store/<weapon> links.
  const item=group || all?items.find(s=>s.id===(group?product:key)):items.find(s=>s.weapon===tab);
  if(item) return showProduct(root,preview,item,path,group?.name??'Từng skin');

  const wallet=updateWallet();
  const owned=new Set(wallet?.owned),equipped=new Set(wallet?equippedIds(wallet):[]);
  const bySet=!all && !group;
  const featured=springActive() && (bySet || group?.key===gildedSpring.id);
  const cards=bySet?[...collections.values()].filter(set=>!featured || set.key!==gildedSpring.id).map(set=>collectionCard(set,owned)):
    items.map(skin=>skinCard(skin,path,wallet,equipped));
  root.innerHTML=`<div class="showcase catalog">
    <div class="storeTop">
      ${group?`<a class="shopBack" href="#store">${arrow}Collection</a>`:''}
      <h1 class="eyebrow">${group?.name??'Cửa hàng'}</h1>
      <div class="storeTabs" role="navigation" aria-label="Hiển thị cửa hàng">
        <a href="#store"${all?'':' aria-current="page"'}>${stacks}Collection</a>
        <a href="#store/skins"${all?' aria-current="page"':''}>${tiles}Từng skin</a>
      </div>
    </div>
    ${featured?featuredBundle(wallet,!!group):''}
    <div class="storeGrid${bySet?' sets':''}">${cards.join('')}</div>
  </div>`;
  if(featured)bindBundle(root,wallet,()=>showStore(root,preview,route));
}

function showProduct(root,preview,item,path,backLabel) {
  const {name,image,id,weapon}=item;
  const wallet=updateWallet(),price=skinPrice(item,wallet);
  const spring=gildedSpring.items.includes(item),featured=spring && springActive();
  const bonus=pairBonus(item,wallet),giftName=bonus?.name.split(' - ')[1];
  const [series,model]=name.split(' - ');
  const descriptions={
    'gilded-spring-acr':'Dải lửa đỏ vàng chạy dọc thân súng khi rút, thay băng và ngắm nghía. Mỗi phát bắn tung một chùm pháo sáng ở đầu nòng.',
    'gilded-spring-usp':'Cành đào dát vàng trên nền sơn đỏ. Khi rút súng, thay băng hay ngắm nghía, những cánh hoa theo gió lướt dọc thân súng.',
    'gilded-spring-war-fan':'Mười hai nan quạt mạ vàng mở ra bức tranh dê trắng giữa núi non. Quạt xòe khi chém chéo, khép lại khi lấy đà đánh mạnh.',
    p228:'Thanh trượt thon tròn bằng ngọc bích đánh bóng. Ánh sáng lướt trên những vân xanh sữa, từ đường mây khảm vàng đến mặt ngọc trên tay cầm.',
    m1a:'Mặt trời hổ phách trên nền gỗ óc chó sơn đỏ rượu, viền đồng hồng. Mỗi phát bắn làm tắt một trong mười hai tia nắng. Xem súng để mở các vòng quỹ đạo quanh mặt trời.',
    m700:'Trăng khảm xà cừ trên nền men xanh đêm. Năm ngôi sao trên ống ngắm cho biết số đạn còn lại. Xem súng để mở các vòng quỹ đạo và chuyển động bánh răng.',
    mp5:'Mặt B của “Summer ’93” với hai cuộn băng dưới nắp nhựa khói, cụm loa trên báng và nhãn viết tay dọc băng đạn cong. Dải đèn nhảy theo nhịp bắn và tiếng lẫy cassette.',
    bm93r:'Máy cassette bỏ túi với vỏ kem, nút cam san hô và nắp nhựa khói. Dải đèn nhảy theo từng phát bắn và tiếng lẫy khi thay băng “Summer ’93”.',
    dagger:'Lưỡi rìu hình thang bằng vàng 24K, khảm sao trên nền men đen. Cán gỗ óc chó phủ bóng, viền vàng. Chém nhẹ luân phiên hai hướng, bổ mạnh bằng hai tay.',
    acr:'Đôi hạc dưới trăng, sóng nước trên ốp trước và cành hoa trên băng đạn. Nét lam trên nền sứ trắng điểm viền mạ vàng mảnh.',
    ak:'Vàng 24K đánh bóng từ thân súng đến băng đạn. Báng, tay cầm và ốp trước bằng gỗ óc chó phủ sơn bóng, khảm sao vàng trên nền men đen.',
    deagle:'Vàng 24K đánh bóng từ thân súng đến băng đạn. Tay cầm ốp gỗ óc chó, khảm huy hiệu vàng.',
    usp:'Hạc dưới trăng, cành hoa và sóng nước vẽ màu lam trên nền sứ trắng. Viền mạ vàng mảnh ôm theo đường cong thân súng và ống giảm thanh.'
  };
  document.title='Shortfuse · '+name;
  root.innerHTML=`
    <div class="showcase">
      <div class="storeTop">
        <a class="shopBack" href="${path}">${arrow}${backLabel}</a>
      </div>
      <div class="showroom" data-finish="${id}">
        <div class="productVisual">
          <div class="dial" aria-hidden="true"></div>
          <div class="weaponView"><img src="${image}" alt="${name}"></div>
          <div class="rotationTip" hidden><svg viewBox="0 0 28 20" aria-hidden="true"><path d="M10 16c8 1 16-2 16-6s-6-6-12-6S2 6 2 10q0 3 5 5m-1-5 2 5-6 1"/></svg>Kéo để xoay</div>
        </div>
        <div class="productInfo">
          <div class="productType">${weapon==='dagger'?'Skin cận chiến':weapon==='m700'?'Skin súng bắn tỉa':weapon==='mp5'?'Skin tiểu liên':weapon==='ak'||weapon==='acr'||weapon==='m1a'?'Skin súng trường':'Skin súng lục'}</div>
          <h1>${series}</h1>
          <h2>${model}</h2>
          <div class="storeAction"></div>
          <div class="purchaseNote" role="status"></div>
          ${featured?`<a class="springLink" href="#store/collection/${gildedSpring.id}">Xem trọn bộ Gilded Spring ${arrow}</a>`:''}
          <p>${descriptions[id]??descriptions[weapon]}</p>
        </div>
      </div>
      <div class="earningNote">${coin}<span>Xếp hạng <b>12,5% ACS</b> + 50 xu khi thắng, 20 khi thua. Đặt bom thường <b>5% ACS</b> + 25 xu khi thắng, 10 khi thua. TDM <b>5% ACS</b>.<br>PvP thưởng thêm <b>25 xu</b> cho MVP đội thắng và <b>10 xu</b> cho MVP đội thua. Xu từ ACS được làm tròn, tối thiểu 1 xu. Mỗi nhiệm vụ hoàn thành thêm <b>50 xu</b>.<br>${campaignName} thưởng <b>1% sát thương cá nhân</b>, kể cả lượt thua cuối nếu chọn kết thúc. Mỗi màn vượt qua cộng 25% thưởng hạng. Hạng 1, 2, 3 nhận đủ <b>25, 15, 10 xu</b> sau 4 màn.</span></div>
      <dialog class="purchase" aria-labelledby="purchaseName">
        <div class="eyebrow">Xác nhận mua</div><h2 id="purchaseName">${name}</h2>
        <div class="bill">Giá bán <b>${price?coin+formatCoins(price):'Miễn phí'}</b></div>
        ${bonus?`<div class="bill">${giftName}<b>Quà tặng</b></div>`:''}
        <div class="bill">Số dư sau khi mua <b>${coin}<span></span></b></div>
        <div class="confirmActions"><button type="button" autofocus>Hủy</button><button class="goldButton" type="button">${price?'Mua':'Nhận'} và trang bị</button></div>
      </dialog>
    </div>`;
  const find=s=>root.querySelector(s);
  const dialog=find('.purchase'),action=find('.storeAction'),note=find('.purchaseNote');
  const error='Không lưu được dữ liệu. Hãy kiểm tra quyền lưu của trình duyệt.';
  function render(message='') {
    const wallet=updateWallet();
    action.replaceChildren();
    note.textContent=message;
    if(!wallet) {note.textContent=error;return;}
    const owned=wallet.owned.includes(id),equipped=equippedIds(wallet).includes(id);
    if(owned) {
      action.innerHTML=equipped?`<a class="inUse" href="#inventory/${weapon}">${check}Đang dùng · Xem trong kho →</a>`:
        '<button type="button" class="goldButton">Trang bị</button>';
      if(!equipped) action.firstElementChild.onclick=()=>render(selectGoldsmith(true,item)?'Đã trang bị '+name+'.':error);
      return;
    }
    const missing=price-wallet.coins;
    action.innerHTML=`<button type="button" class="goldButton" aria-haspopup="dialog" aria-label="${price?'Mua skin '+name+' với '+formatCoins(price)+' xu':'Nhận miễn phí'}">
      ${price?`Mua skin <span>${coin}${formatCoins(price)}</span>`:'Nhận miễn phí'}</button>`;
    const buy=action.firstElementChild;
    if(bonus)note.textContent='Mua món này, nhận thêm '+giftName+' miễn phí.';
    if(missing>0) {
      buy.disabled=true;
      note.textContent='Còn thiếu '+formatCoins(missing)+' xu';
    }
    buy.onclick=()=>{
      find('.bill span').textContent=formatCoins(wallet.coins-price);
      dialog.showModal();
    };
  }
  find('.confirmActions button').onclick=()=>dialog.close();
  find('.confirmActions .goldButton').onclick=()=>{
    dialog.close();
    if(spring && featured!==springActive())return showProduct(root,preview,item,path,backLabel);
    try {
      const message=bonus?'Đã trang bị '+model+' và tặng '+giftName+'.':(price?'Đã mua':'Đã nhận')+' và trang bị '+name+'.';
      render(buyGoldsmith(item)?message:'');
    }
    catch {note.textContent=error;}
  };
  render();
  preview(find('.weaponView'),weapon,item);
}
