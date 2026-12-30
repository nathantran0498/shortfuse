import {readCareer} from '../../core/career-account.js';
import {readCache,commit,uid} from '../../cloud/storage.js';
import {sync} from '../../cloud/sync.js';
import {giftLevels,giftCount} from '../../core/outbreak-gifts.js';
import {readWallet,formatCoins} from '../../weapons/skin-choice.js';
import {giftRoom} from './gift-room.js';

const read=()=>readCareer()?.gifts;
const pending=()=>uid && readCache().queue.find(cmd=>cmd.type==='openGift');
const count=gifts=>giftLevels.reduce((n,id)=>n+giftCount(gifts,id),0);

// A retry reuses the queued command and its original slot, even if the
// response got lost or the player changed pages during the reveal.
async function redeem({level,ticket,slot}){
  const saved=read()?.last;
  if(saved?.level===level && saved.ticket===ticket)return saved;
  if(!uid)throw Error('auth');
  if(!pending()){
    const batch=read()?.[level];
    if(!batch || batch.opened+1!==ticket || batch.issued<ticket)throw Error('stale');
    commit([],{type:'openGift',level,ticket,slot});
  }
  if(!await sync())throw Error('offline');
  if(pending())await sync();
  return read()?.last;
}

export function mountGifts(button,sound){
  const icon='<svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 7h20v5H2zM4 12v9h16v-9M12 7v14M12 7C5 7 4 5 6 3s5 1 6 4Zm0 0c7 0 8-2 6-4s-5 1-6 4Z"/></svg>';
  const results=button.id==='giftResult';
  let preferred,runId;
  function refresh(){
    const n=count(read());
    room.refresh();
    const waiting=uid && readCache().queue.some(cmd=>cmd.type==='campaign'||cmd.type==='openGift');
    button.innerHTML=icon+(waiting?'Đồng bộ hòm quà':n?'Mở hòm quà <b>'+n+'</b>':'Hòm quà OUTBREAK');
    if(!waiting&&!n&&read()?.last?.automatic)button.innerHTML=icon+'Xem quà tự mở';
    else if(results && !button.hidden && !waiting && !n && read()?.last)button.innerHTML=icon+'Xem hòm quà';
    if(results && !button.hidden){
      const balance=document.querySelector('#rewardBalance b');
      if(balance)balance.textContent=formatCoins(readWallet().coins)+' xu';
    }
  }
  const room=giftRoom({read,redeem,sound,onClose:refresh});
  async function show(level){
    preferred=level;
    refresh();
    if(!uid||room.visible)return;
    const waiting=readCache().queue.some(cmd=>cmd.type==='campaign'||cmd.type==='openGift');
    if(waiting){
      button.disabled=true;
      const ok=await sync();
      button.disabled=false;
      refresh();
      if(!ok){
        button.textContent='Thử đồng bộ hòm quà';
        return;
      }
    }
    if(runId&&readCareer()?.outbreakResult!==runId){
      button.hidden=true;
      return;
    }
    room.open(preferred);
  }
  button.onclick=()=>show(preferred);
  window.addEventListener('shortfuse:refresh',refresh);
  window.addEventListener('storage',refresh);
  refresh();
  return {finish(reward,level,id){
    runId=id;
    button.hidden=!reward||!!reward.lost||reward.balance==null;
    if(!button.hidden)show(level);
  }};
}
