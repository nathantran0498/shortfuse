import {agents} from '../agents/agents.js';
import {agentPrice,ownsAgent,unlockAgent} from '../core/agent-access.js';
import {careerEntries,readCareer} from '../core/career-account.js';
import {commit} from '../cloud/storage.js';
import {walletKey,readWallet,formatCoins} from '../weapons/skin-choice.js';
import {agentIcon} from './avatars.js';

export const unlockCost=`<img src="coin.svg" alt="xu">${formatCoins(agentPrice)}`;

// A confirmation is distinct from choosing or locking a character for a match.
export function confirmUnlock(hero,onUnlock){
  const dialog=document.createElement('dialog');
  const agent=agents[hero],name=agent.label||hero;
  dialog.className='agentUnlock';
  dialog.style.setProperty('--tint',agent.color);
  dialog.setAttribute('aria-labelledby','unlockTitle');
  dialog.innerHTML=`<div class="unlockHead">
      <img src="${agentIcon(hero)}" alt="">
      <div><small>${agent.role}</small><strong id="unlockTitle">Mở khóa ${name}?</strong></div>
    </div>
    <div class="unlockLine">Mở khóa vĩnh viễn<b>${unlockCost}</b></div>
    <div class="unlockLine">Số dư hiện tại<b class="balance"></b></div>
    <div class="unlockMessage" role="status"></div>
    <div class="unlockActions"><button type="button" autofocus>Hủy</button><button type="button">Mở khóa</button></div>`;
  const [cancel,buy]=dialog.querySelectorAll('button');
  const message=dialog.querySelector('.unlockMessage');
  const close=()=>dialog.close();
  function refresh(){
    try{
      const {coins}=readWallet();
      dialog.querySelector('.balance').textContent=formatCoins(coins)+' xu';
      buy.disabled=coins<agentPrice;
      message.textContent=buy.disabled?'Còn thiếu '+formatCoins(agentPrice-coins)+' xu.':
        'Sau khi mở khóa còn '+formatCoins(coins-agentPrice)+' xu.';
      if(ownsAgent(readCareer(),hero))close();
    }catch{
      message.textContent='Không đọc được hồ sơ. Hãy thử lại.';
      buy.disabled=true;
    }
  }
  cancel.onclick=close;
  buy.onclick=()=>{
    if(!dialog.open || buy.disabled)return;
    try{
      const wallet=readWallet();
      if(wallet.coins<agentPrice || ownsAgent(readCareer(),hero))return refresh();
      const entries=careerEntries(career=>unlockAgent(career,wallet,hero));
      if(!entries.length)throw Error('missing account');
      commit([...entries,[walletKey,JSON.stringify(wallet)]],{type:'unlockAgent',id:hero});
    }catch{
      message.textContent='Không lưu được giao dịch. Hãy kiểm tra tài khoản rồi thử lại.';
      return;
    }
    close();
    onUnlock();
  };
  const events=new AbortController();
  for(const event of ['storage','shortfuse:refresh'])window.addEventListener(event,refresh,{signal:events.signal});
  window.addEventListener('hashchange',close,{signal:events.signal});
  dialog.onclose=()=>{events.abort();dialog.remove();};
  document.body.append(dialog);
  dialog.showModal();
  refresh();
  return dialog;
}
