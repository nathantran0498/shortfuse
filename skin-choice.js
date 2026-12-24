// Account cosmetics use a separate balance from the buy phase. Keep the
// balance, ownership and selection together so a purchase needs one write.
export const walletKey='shortfuse.wallet';
export const goldsmith={
  id:'goldsmith',name:'Goldsmith - Desert Eagle',price:4900,image:'models/Goldsmith-Desert-Eagle.webp'
};
export const newWallet=()=>({coins:0,owned:[],equipped:null});
export const formatCoins=n=>n.toLocaleString('vi-VN');
export function validateWallet(wallet) {
  const {coins,owned,equipped}=wallet;
  if(!Number.isSafeInteger(coins) || coins<0 || !Array.isArray(owned) ||
     owned.length>1 || owned.some(id=>id!==goldsmith.id) ||
     (equipped!==null && !owned.includes(equipped))) throw new Error('Ví xu không hợp lệ.');
  return {coins,owned:[...owned],equipped};
}
export function readWallet() {
  const data=localStorage.getItem(walletKey);
  return data===null?newWallet():validateWallet(JSON.parse(data));
}
export function hasGoldsmith() {
  try {return readWallet().equipped===goldsmith.id;}
  catch {return false;}
}
export function selectGoldsmith(active) {
  try {
    const wallet=readWallet();
    if(active && !wallet.owned.includes(goldsmith.id)) return false;
    wallet.equipped=active?goldsmith.id:null;
    localStorage.setItem(walletKey,JSON.stringify(wallet));
    return true;
  } catch {return false;}
}
export function buyGoldsmith() {
  const wallet=readWallet();
  if(wallet.owned.includes(goldsmith.id) || wallet.coins<goldsmith.price) return false;
  wallet.coins-=goldsmith.price;
  wallet.owned.push(goldsmith.id);
  wallet.equipped=goldsmith.id;
  localStorage.setItem(walletKey,JSON.stringify(wallet));
  return true;
}
