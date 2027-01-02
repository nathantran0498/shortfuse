import {actionCode} from '../../core/controls.js';
import {agentIcon} from '../../ui/avatars.js';
import {campaignTable,levelIcons} from './campaign-board.js';
import {showCardDraft,cardHover} from './scenario-card-view.js';
import {supplyShop} from './scenario-supplies.js';
import {supplyLimit} from './scenario-kit.js';
import {echoCard,maps} from './echo-campaign.js';

// Main threats, not a count: reinforcement packs can repeat until the task is done.
const intel=[
  [
    ['Theo xe tải hoặc mở cổng phụ. Giữ kho rồi lấy thẻ chỉ huy.','Trooper Bulwark'],
    ['Chia đội yểm trợ hai trạm liên lạc A và B.','Trooper Engineer Wasp'],
    ['Mở đường vào phòng điều khiển và giữ kết nối với máy trạm.','Trooper Bulwark Specter'],
    ['Phá vũ khí trên thân Sentinel rồi tập trung hỏa lực vào thân xe.','Sentinel Trooper Wasp']
  ],[
    ['Mở khóa điều độ, bẻ ghi và hạ cầu nối để cả đội lên toa 06.','Trooper Bulwark Engineer Wasp'],
    ['Nhả chốt an toàn và đưa đội qua vạch trắng trước khi tách toa.','Trooper Engineer Bulwark Juggernaut'],
    ['Gắn bộ giải mã, khôi phục nguồn điện rồi rút khóa định tuyến.','Trooper Specter Engineer Bulwark'],
    ['Né tên lửa của Griffin. Nhắm vào động cơ và hai bệ phóng.','Griffin Trooper Specter Bulwark']
  ],[
    ['Lấy nguồn điện từ toa 01, hộ tống xe nguồn và đóng cầu dao.','Trooper Specter Engineer Wasp Marksman'],
    ['Giải cơ chế từng phòng để mở và phá ba lõi.','Specter Bulwark Engineer Marksman Juggernaut'],
    ['Tìm kỹ sư thật trong nhóm ảnh giả và thu thẻ 001.','Engineer Trooper Specter Wasp'],
    ['Giữ máu hai mục tiêu gần bằng nhau. Hạ Gemini còn lại trong 10 giây.','Alpha Beta'],
  ],[
    ['Đứng trong vòng vàng để dụ tia phá khóa. Chờ tiếng gõ thứ hai rồi né ngang.','Trooper Bulwark Wasp Engineer Marksman'],
    ['Chia đội giữ đồng thời hai kho. Yểm trợ nhau qua khe giữa hai bên.','Specter Bulwark Engineer Marksman Juggernaut'],
    ['Chặn dây chuyền in. Nhắm lõi ngực khi Replica vận kỹ năng.','Replica Trooper Wasp Specter'],
    ['Dụ tia qua tay máy của The Architect. Khi lõi mở, tập trung bắn vào tâm.','Architect Replica Wasp']
  ]
];
export function echoShopState(g,areas,n){
  const me=g.me,[tip,foes]=intel[g.mapIndex][n-1];
  const refund=k=>g.buy(k,true);
  return {
    me,get phase(){return g.mode},difficulty:g.rules,
    stage:{name:maps[g.mapIndex],waves:areas.map(name=>({name}))},
    wavePlan:{tip,threatLabel:'Mối đe dọa',threats:foes.split(' ')},
    enemyLabel:'địch',enemyArt:key=>({name:key==='Architect'?'The Architect':key,src:'assets/textures/echo/units/'+key+'.webp'}),
    price:g.price,limit:k=>supplyLimit(me,k),count:g.count,buy:g.buy,refundPrice:g.refundable,refund,refundStore:refund
  };
}
const $=id=>document.getElementById(id);

// Keep keyboard and cursor ownership in the dialog until combat begins.
function stock(g,areas,n,start,cue){
  const events=new AbortController(),opts={signal:events.signal};
  const hud=$('hud'),board=$('board'),tip=$('cardTip');
  const party=g.party.map((p,slot)=>({hero:p.hero,slot,kills:p.kills,saves:p.saves,damage:p.damage,ultimate:p.ultimate,cards:p.chips.map(k=>echoCard(p.hero,k))}));
  const hover=cardHover({party});
  const shop=supplyShop(echoShopState(g,areas,n),close,{play:cue});
  const {dialog}=shop;
  function scores(visible){
    if(visible===!board.hidden)return;
    board.hidden=!visible;
    hud.hidden=!visible;
    hud.classList.toggle('shopping',visible);
    if(visible){
      const badges=new Map(party.map((p,i)=>[p,levelIcons(g.party[i])]));
      board.innerHTML=campaignTable({party,me:party[0]},badges,agentIcon,d=>Math.round(d).toLocaleString('vi-VN'));
      dialog.append(hud,tip);
      hover.open();
    }else{
      hover.close();document.body.append(hud,tip);
    }
  }
  function close(){
    if(!dialog.open)return;
    events.abort();
    scores(false);hover.dispose();
    shop.close();dialog.remove();
    $('field').focus({preventScroll:true});start();
  }
  window.addEventListener('keydown',e=>{
    const code=actionCode(e.code);
    if(code==='Tab'||code==='KeyB'){
      e.preventDefault();
      if(!e.repeat)code==='Tab'?scores(true):close();
    }
  },opts);
  window.addEventListener('keyup',e=>{if(actionCode(e.code)==='Tab')scores(false)},opts);
  window.addEventListener('blur',()=>scores(false),opts);
  shop.open(n);
}

export function echoPanels(draft){
  let initial=true;
  const layer=$('phaseLoad'),cards=$('cardDraft');
  return {
    loading(index,phase,title){
      const name=maps[index];
      document.body.dataset.map=name;
      if(initial)return;
      $('phaseRoute').textContent=name+' · Đợt '+phase+' / 4';
      $('phaseName').textContent=title||name;
      $('phaseRetry').hidden=true;
      $('phaseStatus').textContent='Đang chuẩn bị…';
      layer.hidden=false;
    },
    progress(n,total){
      const status='Đang tải trang bị và nhân vật · '+n+' / '+total;
      if(initial)draft.progress(3+Math.floor(n/total*84),status);
      else $('phaseStatus').textContent=status;
    },
    async loaded(){
      if(initial){
        draft.progress(96,'Đội hình đã sẵn sàng');
        await draft.finish();
        draft.close();initial=false;
      }
      layer.hidden=true;
    },
    failure(err,again){
      if(initial){draft.close();initial=false}
      $('phaseName').textContent='Chưa tải được màn';
      $('phaseStatus').textContent=err.message;
      const retry=$('phaseRetry');
      retry.hidden=retry.disabled=false;
      retry.onclick=()=>{retry.disabled=true;again()};
      layer.hidden=false;
    },
    cards(hero,index,next,choices,pick){
      showCardDraft(hero,maps[index],next?maps[index+1]:null,choices.map(k=>echoCard(hero,k)),i=>{
        if(cards.hidden)return;
        cards.hidden=true;$('cardChoices').replaceChildren();pick(i);
      });
      $('cardChoices').firstChild.focus({preventScroll:true});
    },
    shop(g,areas,n,start,cue){stock(g,areas,n,start,cue)}
  };
}
