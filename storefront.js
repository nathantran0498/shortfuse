import {readWallet,goldsmith,buyGoldsmith,selectGoldsmith,formatCoins} from './skin-choice.js';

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

export function showStore(root,preview) {
  const {name,image,price,id}=goldsmith;
  document.title='Shortfuse · Cửa hàng';
  root.innerHTML=`
    <div class="showcase">
      <div class="eyebrow">Cửa hàng</div>
      <div class="showroom">
        <div class="productVisual">
          <div class="dial" aria-hidden="true"></div>
          <div class="weaponView"><img src="${image}" alt="${name}"></div>
          <div class="rotationTip" hidden><svg viewBox="0 0 28 20" aria-hidden="true"><path d="M10 16c8 1 16-2 16-6s-6-6-12-6S2 6 2 10q0 3 5 5m-1-5 2 5-6 1"/></svg>Kéo để xoay</div>
        </div>
        <div class="productInfo">
          <div class="productType">Skin súng lục</div>
          <h1>Goldsmith</h1>
          <h2>Desert Eagle</h2>
          <p>Vàng 24K đánh bóng từ thân súng đến băng đạn. Tay cầm ốp gỗ óc chó, khảm huy hiệu vàng.</p>
          <div class="storeAction"></div>
          <div class="purchaseNote" role="status"></div>
        </div>
      </div>
      <div class="earningNote">${coin}<span>Thưởng <b>12,5% ACS</b> khi đấu xếp hạng và <b>5% ACS</b> ở các chế độ khác. Làm tròn đến xu gần nhất, tối thiểu 1 xu.</span></div>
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
    const owned=wallet.owned.includes(id),equipped=wallet.equipped===id;
    if(owned) {
      action.innerHTML=equipped?`<a class="inUse" href="#inventory/deagle">${check}Đang dùng · Xem trong kho →</a>`:
        '<button type="button" class="goldButton">Trang bị</button>';
      if(!equipped) action.firstElementChild.onclick=()=>render(selectGoldsmith(true)?'Đã trang bị '+name+'.':error);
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
    try {render(buyGoldsmith()?'Đã mua và trang bị '+name+'.':'');}
    catch {note.textContent=error;}
  };
  render();
  preview(find('.weaponView'),'deagle',true);
}
