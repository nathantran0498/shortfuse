import {full} from '../../agents/agents.js';
import {cardSlots} from './scenario-card-view.js';
import {rankSquad} from './campaign-payout.js';
import {upgrades,shopItems} from './scenario-kit.js';
import {itemArt} from './supply-icons.js';

export function levelIcons(p){
  return upgrades.map(id=>{
    const n=p.upgrades[id],label=shopItems[id].name+' · Cấp '+n+' / '+shopItems[id].prices.length;
    return '<i data-upgrade="'+id+'" data-level="'+n+'" title="'+label+'" aria-label="'+label+'">'+itemArt(id)+'<em>'+n+'</em></i>';
  }).join('');
}
export function campaignTable(s,icons,agentIcon,formatCoins){
  const row=(cells,self=false)=>'<div class="row'+(self?' self':'')+'">'+cells.map(value=>'<span>'+value+'</span>').join('')+'</div>';
  return row(['Đặc vụ','Hạ gục','Sát thương','Cứu',...(icons?['Chiêu cuối','Nâng cấp','Thẻ']:[])])+rankSquad(s.party).map((p,i)=>row([
    '<b>#'+(i+1)+'</b><img src="'+agentIcon(p.hero)+'">'+p.hero+(p===s.me?' · Bạn':''),
    p.kills,formatCoins(p.damage),p.saves,...(icons?[
      '<b class="ultColumn'+((p.ultimate??p.kit.X)>=full(p)?' charged':'')+'">'+(p.ultimate??p.kit.X)+'/'+full(p)+'</b>',
      '<span class="levels">'+icons.get(p)+'</span>',cardSlots(p)
    ]:[])
  ],p===s.me)).join('');
}
