import {store,guns,magazineSize} from '../../../src/weapons/loadout.js';
import {shopItems,upgrades,supplyLimit} from '../../../src/modes/campaign/scenario-kit.js';
import {itemArt} from '../../../src/modes/campaign/supply-icons.js';
import {icon} from '../../../src/modes/campaign/scenario-card-art.js';
import {describe} from '../../../src/modes/campaign/echo-campaign.js';
const art=(i,tint)=>'<svg viewBox="0 0 100 100" aria-hidden="true">'+icon(i,tint)+'</svg>';
export function card(hero,key,i,next){
  const [name,body,id,tint]=describe(hero,key);
  return '<button style="--tint:'+tint+'" data-chip="'+i+'"><small>'+hero+'　 /　 0'+(i+1)+'</small>'+art(id,tint)+
    '<strong>'+name+'</strong><em>'+body+'</em><b>Chọn và tới '+next+'　→</b></button>';
}
export function supplies(g,n,button){
  const p=g.me;
  function tile(k){
    const item=shopItems[k]||store[k],gun=guns[k],price=g.price(k);
    const bought=g.refundable(k),owned=gun?p.guns[gun.slot].id===k:item.armor?p.armor===item.armor&&p.armorTier===k:false;
    const picture=gun?'<img alt="" src="'+MEDIA[k]+'">':item.armor?art(7,'#8de4ff'):itemArt(k);
    const cost=owned?'Đang dùng':!price&&shopItems[k]?'Tối đa':'$'+price;
    const sub=gun?magazineSize(p,gun)+' viên':item.armor?item.armor+' giáp':(item.prices?p.upgrades[k]:p[k])+'/'+supplyLimit(p,k);
    const tip=item.hint?.replaceAll('zombie','địch')||item.name;
    return '<div class="stock"><button title="'+tip+'" data-buy="'+k+'" '+(g.available(k)?'':'disabled')+'>'+picture+
      '<span>'+item.name+'<em>'+sub+'　·　'+cost+'</em></span></button>'+(bought?'<button class="sell" data-return="'+k+'" title="Hoàn $'+bought+'">↶</button>':'')+'</div>';
  }
  return '<div class="rearm"><header><small>TIẾP TẾ　 /　 ĐỢT '+n+' CỦA 4</small><h2>$'+p.money+'</h2></header>'+
    '<p>'+p.hero+'　·　'+Math.ceil(p.hp)+'/'+p.max+' HP　·　'+Math.ceil(p.armor)+' giáp　·　X '+p.ultimate+'/'+p.ultMax+'</p>'+
    '<h3>Vũ khí</h3><section>'+Object.keys(guns).map(tile).join('')+'</section>'+
    '<h3>Giáp và vật phẩm</h3><section class="gear">'+['light','heavy','grenade','med'].map(tile).join('')+'</section>'+
    '<h3>Nâng cấp chiến dịch</h3><section>'+upgrades.map(tile).join('')+'</section>'+
    '<footer><span>Đạn dự trữ vô hạn　·　↶ Hoàn món vừa mua</span>'+button('next','Bắt đầu đợt '+n+'　 →',true)+'</footer></div>';
}
