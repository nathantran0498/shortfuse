// Ammo is stored by slot. Zero is an empty magazine, undefined is an empty slot.
export const guns={
  1:{name:'AK-47',price:2900,capacity:30,delay:.1,damage:{head:160,body:40,legs:33}},
  2:{name:'USP',price:0,capacity:12,delay:.16,damage:{head:78,body:26,legs:22}}
};
export const store={
  ak:{...guns[1],slot:1},
  usp:{...guns[2],slot:2},
  light:{name:'Giáp nhẹ',armor:25,price:450},
  heavy:{name:'Giáp nặng',armor:50,price:1000}
};
export const money=value=>value.toLocaleString('vi-VN')+'$';

export function newAccount() {
  return {cash:800,losses:0,kills:0,armor:0,guns:{2:guns[2].capacity}};
}

export function purchase(p,id) {
  const item=store[id];
  if(!item || p.cash<item.price) return false;
  if(item.slot) {
    if(p.guns[item.slot]!==undefined) return false;
    p.guns[item.slot]=item.capacity;
  } else {
    if(p.armor>=item.armor) return false;
    p.armor=item.armor;
  }
  p.cash-=item.price;
  return true;
}

export function takeGun(p,slot) {
  if(p.guns[slot]===undefined) return;
  const ammo=p.guns[slot];
  delete p.guns[slot];
  return {slot,ammo};
}

export function pickup(p,drop,explicit=false) {
  if(!explicit && p.guns[drop.slot]!==undefined) return {taken:false};
  const previous=takeGun(p,drop.slot);
  p.guns[drop.slot]=drop.ammo;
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
