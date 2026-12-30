import {createShop} from '../../ui/shop.js';
import {upgrades,pistolScale,trait,hasTrait} from './scenario-kit.js';
import {shopItems,types} from './scenario-rules.js';

// These silhouettes are also used on weapon and squad panels.
const paths={
  magazine:'<g transform="rotate(16 48 48)"><path fill="#375674" d="M24 18h48v66H24z"/><path fill="#91d2e6" d="M20 76h56v12H20zM24 26h48v8H24z"/><path fill="#ffd184" d="M28 26V13l5-8 5 8v13zm15 0V13l5-8 5 8v13zm15 0V13l5-8 5 8v13z"/><path fill="#9df8d7" d="M44 40h8v10h10v8H52v10h-8V58H34v-8h10z"/></g>',
  med:'<path d="M31 32V17h34v15" fill="none" stroke="#becdd7" stroke-width="7"/><rect x="8" y="26" width="80" height="56" rx="9" fill="#b94039"/><rect x="10" y="28" width="76" height="22" rx="6" fill="#e05a4b"/><path fill="#792a30" d="M9 49h78v8H9z"/><path fill="#fff4dd" d="M42 36h12v12h12v12H54v12H42V60H30V48h12z"/><path fill="#253448" d="M14 45h9v17h-9zm59 0h9v17h-9z"/>',
  grenade:'<g transform="rotate(-24,48,49)"><path fill="#abbcca" d="M34 23V6h25l17 19v43h-5V28L56 11H36v12Z"/><path fill="#ed4a27" d="M36 8h20l6 14H36Z"/><rect x="32" y="24" width="32" height="61" fill="#657681"/><path fill="#e1e6d8" d="M32 47h32v15H32Z"/><path stroke="#f04824" stroke-width="3" d="M32 46h32"/><path fill="#bbcbd8" d="M27 24l5-4h32l5 4v7l-4 3H31l-4-3Zm0 55 4-3h34l4 3v7l-5 4H32l-5-4Z"/><g fill="#16232c"><circle cx="37" cy="40" r="3.6"/><circle cx="48" cy="40" r="4.3"/><circle cx="59" cy="40" r="3.6"/><circle cx="37" cy="54" r="3.6"/><circle cx="48" cy="54" r="4.3"/><circle cx="59" cy="54" r="3.6"/><circle cx="37" cy="69" r="3.6"/><circle cx="48" cy="69" r="4.3"/><circle cx="59" cy="69" r="3.6"/></g><circle cx="53" cy="22" r="10" stroke="#283642" stroke-width="4" fill="none"/><circle cx="53" cy="22" r="10" stroke="#e0e8e9" stroke-width="1.4" fill="none"/></g>',
  fire:'<path fill="#e84727" d="M55 5c6 21-22 29-12 43 9-4 14-13 17-22 16 14 24 27 18 45-8 26-53 27-62-3-5-16 2-29 14-40-1 11 1 14 4 17C31 25 49 19 55 5Z"/><path fill="#ffb440" d="M52 40c3 10-13 15-10 24 5-1 11-6 15-13 22 26 2 38-10 38-19 0-28-19-17-34 0 5 4 10 5 10 0-11 12-15 17-25Z"/><path fill="#fff2af" stroke="none" d="M49 64c-2 7 10 11 7 19-4 10-21 3-16-7Z"/>',
  blast:'<path fill="#e48642" d="m38 27 14-23 6 26L87 9 73 38l20 6-26 12 18 31-29-15-9 21-11-26L6 81l17-27L3 39l27 1L17 13Z"/><path fill="#ffe79a" d="m43 39 7-15 4 20 20-11-13 17 9 9-16-1-4 16-8-14-19 5 14-14-11-6 15 1-6-13Z"/><path fill="#fff" stroke="none" d="m48 36 6 12 8 3-8 5-6 10-6-11-7-4 8-3Z"/>',
  rapid:'<path fill="#275666" d="M7 72 29 17h57L64 72Z"/><path fill="#5bc8c1" d="m7 29 23 19L7 67V54l8-6-8-7zm22 0 23 19-23 19V54l8-6-8-7z"/><path fill="#ffcb69" d="M66 7 38 53h18L45 89l42-52H67L82 7Z"/>',
  damage:'<g transform="rotate(32 48 48)"><path fill="#ac6535" d="M36 49V31L48 4l12 27v18Z"/><path fill="#f4be65" d="M32 79V46l5-8h22l5 8v33zm-1 3h34v6H31Z"/><path d="M37 48h6v27h-6z" fill="#fff3b7"/></g><path fill="#ff905a" d="m55 72 16-14 16 14v9L71 68 55 81Z"/>',
  health:'<path fill="#199881" d="M48 87 11 52C-7 27 23-2 48 23 73-2 103 27 85 52Z"/><path fill="#7be4c3" d="M48 24Q23 0 10 29L8 42h80Q88 3 59 15Z"/><path d="M8 47h23l8-13 12 27 9-14h28" fill="none" stroke="#fbffe7" stroke-width="6"/>'
};
export const itemArt=id=>'<svg viewBox="0 0 96 96" aria-hidden="true"><g stroke="#101e29" stroke-width="1.5" stroke-linejoin="round">'+paths[id]+'</g></svg>';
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
