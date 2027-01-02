import {createShop} from '../../ui/shop.js';
import {upgrades,pistolScale,trait,hasTrait,shopItems} from './scenario-kit.js';
import {types} from './scenario-stages.js';

import {itemArt} from './supply-icons.js';
export {itemArt};
export function supplyShop(s,close,audio){
  const localize=text=>s.enemyLabel?text.replaceAll('zombie',s.enemyLabel):text;
  const shop=createShop(s.me,{
    close,canBuy:()=>s.phase==='shop',onRefund:s.restoreGun,refundStore:s.refundStore,
    buy(id){if(!s.buy(id))return false;audio.play('pick');return true;},
    extras:{
      infiniteReserve:true,scale:g=>pistolScale(s.me,g.slot),unlimited:g=>g.slot===2&&hasTrait(s.me,trait.frenzy),
      items:{...shopItems,blast:{...shopItems.blast,hint:localize(shopItems.blast.hint)},grenade:{...shopItems.grenade,get hint(){
        return localize(s.limit('grenade')===2?'Mang tối đa 2 quả. Nổ ngay khi chạm đất, gây 225 sát thương lên zombie trong bán kính 4,5 m.':shopItems.grenade.hint);
      }}},art:itemArt,count:s.count,
      price:s.price,limit:s.limit,refundPrice:s.refundPrice,refund:s.refund,
      round:n=>s.difficulty.name+' · '+s.stage.name+' · Đợt '+n+' / '+s.stage.waves.length+' · '+s.stage.waves[n-1].name,
      sections:[{title:'Vật phẩm',ids:['grenade','med']},{title:'Nâng cấp',ids:upgrades}]
    }
  });
  const hint=document.createElement('aside');
  hint.className='waveTip';
  shop.dialog.querySelector('.quickHint').before(hint);
  const threats=document.createElement('div');
  threats.className='threats';
  shop.dialog.querySelector('.account').before(threats);
  return {
    dialog:shop.dialog,close:shop.close,
    open(n){
      const w=s.wavePlan;
      hint.textContent=w.tip;
      let title=w.threatLabel;
      if(!title){
        const sizes=(w.final?w.guards:w.groups).map(g=>g.length);
        const min=Math.min(...sizes),max=Math.max(...sizes);
        title=(min===max?min:min+'–'+max)+(w.final?' hộ vệ / lần gọi':' zombie / nhóm');
      }
      threats.innerHTML='<strong>'+title+'</strong>'+w.threats.map(t=>{
        const {src,name}=s.enemyArt?.(t)??{src:'assets/textures/outbreak/'+t+'.webp',name:types[t].name};
        return '<img src="'+src+'" alt="'+name+'" title="'+name+'">';
      }).join('');
      shop.open(n);
    }
  };
}
