import {hiveSkins,giftSkin,selectGiftSkin} from '../core/outbreak-gifts.js';
import {readCareer,careerEntries} from '../core/career-account.js';
import {playerStorage,commit} from '../cloud/storage.js';
import {validateMissions} from '../core/missions.js';

// Account cosmetics use a separate balance from the buy phase. Keep the
// balance, ownership and selection together so a purchase needs one write.
export const walletKey='shortfuse.wallet';
export const goldsmith={
  id:'goldsmith',weapon:'deagle',name:'Goldsmith - Desert Eagle',price:4900,model:'Goldsmith-Desert-Eagle',image:'assets/textures/Goldsmith-Desert-Eagle.webp'
};
export const goldsmithAK={
  id:'goldsmith-ak',weapon:'ak',name:'Goldsmith - AK-47',price:4900,model:'Goldsmith-AK-47',image:'assets/textures/Goldsmith-AK-47.webp'
};
export const orientalPottery={
  id:'oriental-pottery-usp',weapon:'usp',name:'Oriental Pottery - USP.S',price:3500,model:'Oriental-Pottery-USP-S',image:'assets/textures/Oriental-Pottery-USP-S.webp'
};
export const orientalPotteryACR={
  id:'oriental-pottery-acr',weapon:'acr',name:'Oriental Pottery - ACR',price:3500,model:'Oriental-Pottery-ACR',image:'assets/textures/Oriental-Pottery-ACR.webp'
};
export const goldsmithHatchet={
  id:'goldsmith-hatchet',weapon:'dagger',name:'Goldsmith - Hatchet',price:4900,model:'Goldsmith-Hatchet',image:'assets/textures/Goldsmith-Hatchet.webp'
};
export const rewindBM93R={
  id:'rewind-bm93r',weapon:'bm93r',name:'Rewind - B.M93R',price:4900,model:'Rewind-BM93R',image:'assets/textures/Rewind-BM93R.webp'
};
export const rewindMP5={
  id:'rewind-mp5',weapon:'mp5',name:'Rewind - MP5',price:4900,model:'Rewind-MP5',image:'assets/textures/Rewind-MP5.webp'
};
export const orreryM700={
  id:'orrery-m700',weapon:'m700',name:'Orrery - M700 | Luna',price:5500,model:'Orrery-M700',image:'assets/textures/Orrery-M700.webp'
};
export const orreryM1A={
  id:'orrery-m1a',weapon:'m1a',name:'Orrery - M1A | Sol',price:5500,model:'Orrery-M1A',image:'assets/textures/Orrery-M1A.webp'
};
export const jadestoneP228={
  id:'jadestone-p228',weapon:'p228',name:'Jadestone - P228',price:3500,model:'Jadestone-P228',image:'assets/textures/Jadestone-P228.webp'
};
export const gildedACR={
  id:'gilded-spring-acr',weapon:'acr',name:'Gilded Spring - ACR | Firecracker',price:5500,model:'Gilded-Spring-ACR',image:'assets/textures/Gilded-Spring-ACR.webp'
};
export const gildedUSP={
  id:'gilded-spring-usp',weapon:'usp',name:'Gilded Spring - USP.S | Cherry Blossom',price:5500,model:'Gilded-Spring-USP-S',image:'assets/textures/Gilded-Spring-USP-S.webp'
};
export const gildedFan={
  id:'gilded-spring-war-fan',weapon:'dagger',name:'Gilded Spring - War Fan | Festival Dance',price:5500,model:'Gilded-Spring-War-Fan',image:'assets/textures/Gilded-Spring-War-Fan.webp'
};
// First publication on GitHub Pages. Rebuilding or reloading never extends the sale.
const springLaunch=Date.parse('2026-12-30T11:35:58Z');
export const gildedSpring={
  id:'gilded-spring',items:[gildedACR,gildedUSP,gildedFan],
  start:springLaunch,end:springLaunch+30*86400000
};
export const springActive=(now=Date.now())=>now>=gildedSpring.start && now<gildedSpring.end;
export const finishes=[goldsmith,goldsmithAK,orientalPottery,orientalPotteryACR,goldsmithHatchet,rewindBM93R,rewindMP5,orreryM700,orreryM1A,jadestoneP228,...gildedSpring.items];
// Campaign previews are deliberately separate from the wallet and bot catalogue.
export const outbreakPreviews=hiveSkins;

export const newWallet=()=>({coins:0,owned:[],equipped:null});
export const formatCoins=n=>n.toLocaleString('vi-VN');
// Original saves store a single skin ID or null. Keep that representation
// for zero or one selection and support a separate finish on each weapon.
export const equippedIds=({equipped})=>equipped===null?[]:Array.isArray(equipped)?equipped:[equipped];
const itemFor=id=>finishes.find(item=>item.id===id);
export function validateWallet(wallet) {
  const {coins,owned}=wallet,ids=equippedIds(wallet);
  if(!Number.isSafeInteger(coins) || coins<0 || !Array.isArray(owned) ||
     owned.length>finishes.length || new Set(owned).size!==owned.length || owned.some(id=>!itemFor(id)) ||
     ids.some(id=>!owned.includes(id)) || new Set(ids.map(id=>itemFor(id).weapon)).size!==ids.length)
    throw new Error('Ví xu không hợp lệ.');
  return {coins,owned:[...owned],equipped:ids.length>1?[...ids]:ids[0]??null,
    ...(wallet.missions===undefined?{}:{missions:validateMissions(wallet.missions)})};
}
export function readWallet() {
  const data=playerStorage.getItem(walletKey);
  return data===null?newWallet():validateWallet(JSON.parse(data));
}
export function hasGoldsmith(item=goldsmith) {
  try {return equippedIds(readWallet()).includes(item.id);}
  catch {return false;}
}
export function equipSkin(wallet,item,active) {
  const ids=equippedIds(wallet).filter(id=>itemFor(id).weapon!==item.weapon);
  if(active) ids.push(item.id);
  wallet.equipped=ids.length>1?ids:ids[0]??null;
}
function equip(wallet,item,active,type='equip',featured=false) {
  equipSkin(wallet,item,active);
  const entries=careerEntries(career=>{
    if(career.gifts?.equipped)delete career.gifts.equipped[item.weapon];
  });
  commit([...entries,[walletKey,JSON.stringify(wallet)]],{type,id:item.id,active,...(featured?{offer:gildedSpring.id}:{})});
  return true;
}
export function equippedSkin(weapon,career=readCareer(),wallet=readWallet()){
  const chosen=equippedIds(wallet);
  return giftSkin(career,weapon)??finishes.find(s=>s.weapon===weapon && chosen.includes(s.id));
}
export function selectExclusive(item,active){
  try{
    const wallet=readWallet();
    const entries=careerEntries(career=>selectGiftSkin(career,item,active));
    if(!entries.length)return false;
    equipSkin(wallet,item,false);
    commit([...entries,[walletKey,JSON.stringify(wallet)]],{type:'giftEquip',id:item.id,active});
    return true;
  }catch{return false;}
}
export function selectGoldsmith(active,item=goldsmith) {
  try {
    const wallet=readWallet();
    if(!finishes.includes(item) || (active && !wallet.owned.includes(item.id))) return false;
    return equip(wallet,item,active);
  } catch {return false;}
}
// The Worker and storefront use the same rule. The fan is the gift by
// default. If it is already owned, one of the remaining guns is free.
export function bundleOffer(wallet,now=Date.now()) {
  if(!springActive(now))return null;
  const missing=gildedSpring.items.filter(item=>!wallet.owned.includes(item.id));
  const gift=missing.at(-1);
  const price=missing.reduce((n,item)=>n+(item===gift?0:item.price),0);
  return {missing,price,gift};
}
export function pairBonus(item,wallet,now=Date.now()) {
  if(!wallet || !gildedSpring.items.includes(item))return;
  const offer=bundleOffer(wallet,now);
  if(offer?.missing.length===2 && offer.missing.includes(item))return offer.missing.find(s=>s!==item);
}
export function grantPairBonus(wallet,now) {
  const offer=bundleOffer(wallet,now);
  if(offer?.missing.length!==1)return false;
  wallet.owned.push(offer.gift.id);
  return true;
}
export function skinPrice(item,wallet,now=Date.now()) {
  if(wallet && gildedSpring.items.includes(item)){
    const offer=bundleOffer(wallet,now);
    if(offer?.missing.length===1 && offer.gift===item)return 0;
  }
  return item.price;
}
export function purchaseSkin(wallet,item,now) {
  if(!finishes.includes(item) || wallet.owned.includes(item.id))return false;
  const price=skinPrice(item,wallet,now);
  if(wallet.coins<price)return false;
  wallet.coins-=price;
  wallet.owned.push(item.id);
  // Only the purchased item is auto-equipped. Preserve other loadout slots.
  if(gildedSpring.items.includes(item))grantPairBonus(wallet,now);
  return true;
}
export function buyGoldsmith(item=goldsmith) {
  const wallet=readWallet(),now=Date.now();
  if(!purchaseSkin(wallet,item,now))return false;
  return equip(wallet,item,true,'buy',springActive(now) && gildedSpring.items.includes(item));
}
export function applyBundle(wallet,id,now=Date.now()) {
  const offer=bundleOffer(wallet,now);
  if(id!==gildedSpring.id || !offer?.missing.length || wallet.coins<offer.price)return false;
  wallet.coins-=offer.price;
  wallet.owned.push(...offer.missing.map(item=>item.id));
  for(const item of gildedSpring.items)equipSkin(wallet,item,true);
  return true;
}
export function clearBundleGifts(career) {
  if(career.gifts?.equipped)for(const item of gildedSpring.items)delete career.gifts.equipped[item.weapon];
}
export function buyBundle(quotedPrice) {
  const wallet=readWallet();
  if(bundleOffer(wallet)?.price!==quotedPrice || !applyBundle(wallet,gildedSpring.id))return false;
  const entries=careerEntries(clearBundleGifts);
  commit([...entries,[walletKey,JSON.stringify(wallet)]],{type:'buyBundle',id:gildedSpring.id});
  return true;
}
