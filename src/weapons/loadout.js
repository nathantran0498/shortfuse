// A slot holds one physical gun. Magazine and reserve travel with it.
function weapon(id,name,zone,price,head,body,legs,capacity,reserve,rate,mode,falloff=null) {
  return {id,name,zone,price,damage:{head,body,legs},falloff,capacity,reserve,rate,mode,
    slot:zone==='Pistol'?2:1,delay:1/rate};
}

function fromRange(meters,head,body,legs) {
  return {meters,damage:{head,body,legs}};
}

export function damageAt(gun,meters) {
  return gun.falloff && meters>=gun.falloff.meters ? gun.falloff.damage : gun.damage;
}

export const guns={
  usp:weapon('usp','USP-Silencer','Pistol',0,65,26,20,12,36,6.75,'semi',fromRange(15,56,22,17)),
  p228:weapon('p228','P228','Pistol',400,105,35,26,8,24,5.25,'semi',fromRange(15,87,29,22)),
  bm93r:weapon('bm93r','B.M93R','Pistol',450,62,24,19,15,30,11.75,'auto',fromRange(15,52,18,15)),
  deagle:weapon('deagle','Desert Eagle','Pistol',600,150,55,41,7,21,4,'semi',fromRange(20,126,43,32)),
  mp5:weapon('mp5','MP5','SMG',1600,65,26,20,30,60,13,'auto',fromRange(20,56,22,17)),
  m1a:weapon('m1a','M1A','Rifle',2200,195,65,49,12,24,6.5,'semi'),
  acr:weapon('acr','Remington ACR','Rifle',2900,159,39,32,30,60,11,'auto',fromRange(25,140,35,29)),
  ak:weapon('ak','AK-47','Rifle',2900,160,40,32,25,50,9.25,'auto'),
  m700:weapon('m700','M700','Sniper Rifle',900,210,101,56,5,10,1.5,'bolt')
};
export const store={
  ...guns,
  light:{name:'Giáp nhẹ',armor:25,price:450},
  heavy:{name:'Giáp nặng',armor:50,price:1000}
};
export const money=value=>value.toLocaleString('vi-VN')+'$';
export const currentGun=p=>guns[p.guns[p.motion.slot]?.id];
// OUTBREAK levels are personal. Never change a shared weapon definition.
export function magazineSize(p,gun){
  return Math.round(gun.capacity*(10+(p.upgrades?.magazine??0))/10);
}
export function freshGun(id) {
  const {slot,capacity,reserve}=guns[id];
  return {id,slot,ammo:capacity,reserve};
}

export const pistolCash=800;
export function newAccount() {
  return {cash:pistolCash,losses:0,kills:0,armor:0,armorTier:null,armorBought:false,guns:{2:freshGun('usp')}};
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

// An explicit null is a stock finish, even in the hands of a skin owner.
export function gunSkin(owner,gun) {
  return gun.skin===undefined ? owner.skinLoadout?.[gun.id]??null : gun.skin;
}

export function pickup(p,drop,explicit=false) {
  const {id,slot,ammo,reserve}=drop;
  if(!explicit && p.guns[slot]) return {taken:false};
  const previous=takeGun(p,slot);
  p.guns[slot]={id,slot,ammo,reserve};
  if(drop.skin!==undefined || drop.owner) p.guns[slot].skin=gunSkin(drop.owner,drop);
  if(drop.spentCase) p.guns[slot].spentCase=true;
  return {taken:true,previous};
}

export function incomingDamage(p,value) {
  return p.kit?.weak?value*2:value;
}

export function applyDamage(p,value) {
  value=incomingDamage(p,value);
  const absorbed=Math.min(p.armor,value*.66);
  p.armor=Math.round((p.armor-absorbed)*100)/100;
  p.hp=Math.max(0,Math.round((p.hp-value+absorbed)*100)/100);
}

export function rewardKill(p) {
  const reward=p.kills++===0?200:50;
  p.cash+=reward;
  return reward;
}

export function settleRound(p,result,baseIncome) {
  if(!result) return 0;
  p.losses=result>0?0:Math.min(3,p.losses+1);
  const reward=baseIncome??[2900,1900,2500,2900][p.losses];
  p.cash+=reward;
  return reward;
}
