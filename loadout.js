// A slot holds one physical gun. Magazine and reserve travel with it.
function weapon(id,name,zone,price,head,body,legs,capacity,reserve,rate,mode) {
  return {id,name,zone,price,damage:{head,body,legs},capacity,reserve,rate,mode,
    slot:zone==='Pistol'?2:1,delay:1/rate};
}

export const guns={
  usp:weapon('usp','USP-Silencer','Pistol',0,67,26,22,12,36,6.75,'semi'),
  p228:weapon('p228','P228','Pistol',400,87,32,25,8,24,5.25,'semi'),
  deagle:weapon('deagle','Desert Eagle','Pistol',600,126,45,34,7,21,4,'semi'),
  mp5:weapon('mp5','MP5','SMG',1600,67,22,18,30,60,13,'auto'),
  m1a:weapon('m1a','M1A','Rifle',2200,195,55,37,12,24,6.5,'semi'),
  acr:weapon('acr','Remington ACR','Rifle',2900,140,35,28,30,60,11,'auto'),
  ak:weapon('ak','AK-47','Rifle',2900,160,40,33,25,50,9.25,'auto'),
  m700:weapon('m700','M700','Sniper Rifle',900,185,101,48,5,10,1.5,'bolt')
};
export const store={
  ...guns,
  light:{name:'Giáp nhẹ',armor:25,price:450},
  heavy:{name:'Giáp nặng',armor:50,price:1000}
};
export const money=value=>value.toLocaleString('vi-VN')+'$';
export const currentGun=p=>guns[p.guns[p.motion.slot]?.id];
export function freshGun(id) {
  const {slot,capacity,reserve}=guns[id];
  return {id,slot,ammo:capacity,reserve};
}

export function newAccount() {
  return {cash:800,losses:0,kills:0,armor:0,armorTier:null,armorBought:false,guns:{2:freshGun('usp')}};
}

export function clearArmor(p) {
  p.armor=0;
  p.armorTier=null;
  p.armorBought=false;
  p.vestReceipt=null;
}

// A damaged heavy vest at 25/50 is not an intact light vest. Only a new
// purchase can be reversed, but an intact light vest always earns upgrade credit.
export function offer(p,id) {
  const item=store[id];
  const intact=!item.slot && p.armorTier && store[p.armorTier].armor===p.armor;
  const owned=item.slot ? p.guns[item.slot]?.id===id : !!intact && p.armorTier===id;
  const blocked=!!intact && item.armor<p.armor && !p.armorBought;
  const exchange=!!intact && !owned && !blocked;
  const cost=item.price-(exchange?store[p.armorTier].price:0);
  const missing=owned||blocked?0:Math.max(0,cost-(p.cash??0));
  return {cost,owned,blocked,exchange,missing};
}

export function purchase(p,id) {
  const item=store[id];
  if(!item) return false;
  const {cost,owned,blocked,missing,exchange}=offer(p,id);
  if(owned || blocked || missing) return false;
  if(item.slot) {
    const gun=freshGun(id);
    p.guns[item.slot]=gun;
    // Ownership follows this exact instance, never the weapon ID on a pickup.
    p.gunReceipts??={};
    p.gunReceipts[item.slot]={gun,previousPrimary:!!p.boughtPrimary};
  } else {
    // Reverse the net amount paid this round, preserving any carried armor.
    if(!p.armorBought || !exchange) p.vestReceipt={armor:p.armor,tier:p.armorTier,paid:0};
    p.vestReceipt.paid+=cost;
    p.armorTier=id;
    p.armorBought=true;
    p.armor=item.armor;
  }
  p.cash-=cost;
  p.spent=(p.spent||0)+cost;
  if(item.slot===1) p.boughtPrimary=true;
  return true;
}

export function refundPrice(p,id) {
  const item=store[id];
  if(!item?.price) return 0;
  if(item.slot) {
    const gun=p.guns[item.slot];
    if(gun?.id!==id || p.gunReceipts?.[item.slot]?.gun!==gun) return 0;
    return gun.ammo===item.capacity && gun.reserve===item.reserve ? item.price : 0;
  }
  return p.armorBought && p.armorTier===id && p.armor===item.armor ? p.vestReceipt?.paid||0 : 0;
}

export function refundItem(p,id) {
  const amount=refundPrice(p,id);
  if(!amount) return false;
  const {slot}=store[id];
  if(slot) {
    if(slot===1) p.boughtPrimary=p.gunReceipts[slot].previousPrimary;
    takeGun(p,slot);
  } else {
    p.armor=p.vestReceipt.armor;
    p.armorTier=p.vestReceipt.tier;
    p.armorBought=false;
    p.vestReceipt=null;
  }
  p.cash+=amount;
  p.spent-=amount;
  return true;
}

export function takeGun(p,slot) {
  if(p.gunReceipts) delete p.gunReceipts[slot];
  const gun=p.guns[slot];
  delete p.guns[slot];
  return gun;
}

export function pickup(p,drop,explicit=false) {
  const {id,slot,ammo,reserve}=drop;
  if(!explicit && p.guns[slot]) return {taken:false};
  const previous=takeGun(p,slot);
  p.guns[slot]={id,slot,ammo,reserve};
  if(drop.spentCase) p.guns[slot].spentCase=true;
  return {taken:true,previous};
}

export function applyDamage(p,value) {
  const absorbed=Math.min(p.armor,value*.66);
  p.armor=Math.round((p.armor-absorbed)*100)/100;
  p.hp=Math.max(0,Math.round((p.hp-value+absorbed)*100)/100);
}

export function rewardKill(p) {
  const reward=p.kills++===0?200:50;
  p.cash+=reward;
  return reward;
}

export function settleRound(p,result) {
  if(!result) return 0;
  p.losses=result>0?0:Math.min(3,p.losses+1);
  const reward=[2900,1900,2500,2900][p.losses];
  p.cash+=reward;
  return reward;
}
