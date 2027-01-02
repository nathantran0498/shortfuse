import {createShop} from '../../ui/shop.js';
import {upgrades,pistolScale,trait,hasTrait} from './scenario-kit.js';
import {shopItems,types} from './scenario-rules.js';

import {itemArt} from './supply-icons.js';
export {itemArt};
export function supplyShop(s,close,audio){
  const shop=createShop(s.me,{
    close,canBuy:()=>s.phase==='shop',onRefund:s.restoreGun,
    buy(id){if(!s.buy(id))return false;audio.play('pick');return true;},
    extras:{
      infiniteReserve:true,scale:g=>pistolScale(s.me,g.slot),unlimited:g=>g.slot===2&&hasTrait(s.me,trait.frenzy),
      items:{...shopItems,grenade:{...shopItems.grenade,get hint(){
        return s.limit('grenade')===2?'Mang tối đa 2 quả. Nổ ngay khi chạm đất, gây 225 sát thương lên zombie trong bán kính 4,5 m.':shopItems.grenade.hint;
      }}},art:itemArt,count:s.count,
      price:s.price,limit:s.limit,refundPrice:s.refundPrice,refund:s.refund,
      round:n=>s.difficulty.name+' · '+s.stage.name+' · Đợt '+n+' / '+s.stage.waves.length+' · '+s.stage.waves[n-1].name,
      sections:[{title:'Vật phẩm',ids:['grenade','med']},{title:'Nâng cấp',ids:upgrades}]
    }
  });
  const hint=document.createElement('aside');
  hint.className='waveTip';
  document.querySelector('#shop .quickHint').before(hint);
  const threats=document.createElement('div');
  threats.className='threats';
  document.querySelector('#shop .account').before(threats);
  return {
    close:shop.close,
    open(n){
      const w=s.wavePlan;
      hint.textContent=w.tip;
      const sizes=(w.final?w.guards:w.groups).map(g=>g.length);
      const min=Math.min(...sizes),max=Math.max(...sizes);
      const count=(min===max?min:min+'–'+max)+(w.final?' hộ vệ / lần gọi':' zombie / nhóm');
      threats.innerHTML='<strong>'+count+'</strong>'+w.threats.map(t=>
        '<img src="assets/textures/outbreak/'+t+'.webp" alt="'+types[t].name+'" title="'+types[t].name+'">').join('');
      shop.open(n);
    }
  };
}
