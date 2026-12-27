import {readWallet,goldsmith,finishes,equippedIds,buyGoldsmith,selectGoldsmith,formatCoins} from './skin-choice.js';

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

export function showStore(root,preview,item=goldsmith) {
  const {name,image,price,id,weapon}=item;
  const [series,model]=name.split(' - ');
  const descriptions={
    dagger:'Lưỡi rìu hình thang bằng vàng 24K, khảm sao trên nền men đen. Cán gỗ óc chó phủ bóng, viền vàng. Chém nhẹ luân phiên hai hướng, bổ mạnh bằng hai tay.',
    acr:'Đôi hạc dưới trăng, sóng nước trên ốp trước và cành hoa trên băng đạn. Nét lam trên nền sứ trắng điểm viền mạ vàng mảnh.',
    ak:'Vàng 24K đánh bóng từ thân súng đến băng đạn. Báng, tay cầm và ốp trước bằng gỗ óc chó phủ sơn bóng, khảm sao vàng trên nền men đen.',
    deagle:'Vàng 24K đánh bóng từ thân súng đến băng đạn. Tay cầm ốp gỗ óc chó, khảm huy hiệu vàng.',
    usp:'Hạc dưới trăng, cành hoa và sóng nước vẽ màu lam trên nền sứ trắng. Viền mạ vàng mảnh ôm theo đường cong thân súng và ống giảm thanh.'
  };
  document.title='Shortfuse · Cửa hàng';
  root.innerHTML=`
    <div class="showcase">
      <div class="storeTop"><div class="eyebrow">Cửa hàng</div>
        <div class="storeChoices" aria-label="Skin vũ khí">
          ${finishes.map(option=>`<a href="#store/${option.weapon}"${option===item?' aria-current="page"':''}>
            <img src="${option.image}" alt="">${option.name.split(' - ')[1]}</a>`).join('')}
        </div>
      </div>
      <div class="showroom" data-finish="${id}">
        <div class="productVisual">
          <div class="dial" aria-hidden="true"></div>
          <div class="weaponView"><img src="${image}" alt="${name}"></div>
          <div class="rotationTip" hidden><svg viewBox="0 0 28 20" aria-hidden="true"><path d="M10 16c8 1 16-2 16-6s-6-6-12-6S2 6 2 10q0 3 5 5m-1-5 2 5-6 1"/></svg>Kéo để xoay</div>
        </div>
        <div class="productInfo">
          <div class="productType">${weapon==='dagger'?'Skin dao':weapon==='ak'||weapon==='acr'?'Skin súng trường':'Skin súng lục'}</div>
          <h1>${series}</h1>
          <h2>${model}</h2>
          <p>${descriptions[weapon]}</p>
          <div class="storeAction"></div>
          <div class="purchaseNote" role="status"></div>
        </div>
      </div>
      <div class="earningNote">${coin}<span>Xếp hạng <b>12,5% ACS</b> + 50 xu khi thắng, 20 khi thua. Đặt bom thường <b>5% ACS</b> + 25 xu khi thắng, 10 khi thua.<br>TDM <b>5% ACS</b>. Xu từ ACS được làm tròn, tối thiểu 1 xu. Mỗi nhiệm vụ hoàn thành thêm <b>50 xu</b>.</span></div>
      <dialog class="purchase" aria-labelledby="purchaseName">
        <div class="eyebrow">Xác nhận mua</div><h2 id="purchaseName">${name}</h2>
        <div class="bill">Giá bán <b>${coin}${formatCoins(price)}</b></div>
        <div class="bill">Số dư sau khi mua <b>${coin}<span></span></b></div>
        <div class="confirmActions"><button type="button" autofocus>Hủy</button><button class="goldButton" type="button">Mua và trang bị</button></div>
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
    action.innerHTML=`<button type="button" class="goldButton" aria-label="Mua ${name} với ${formatCoins(price)} xu">
      Mua <span>${coin}${formatCoins(price)}</span></button>`;
    const buy=action.firstElementChild;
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
    try {render(buyGoldsmith(item)?'Đã mua và trang bị '+name+'.':'');}
    catch {note.textContent=error;}
  };
  render();
  preview(find('.weaponView'),weapon,true);
}
