import {xpEntries} from './career-account.js';
import {missionXP} from './career.js';
import {commit} from '../cloud/storage.js';
import {readWallet,walletKey,validateWallet} from '../weapons/skin-choice.js';
import {advanceMission,newMissions,missions} from './missions.js';

// A single storage write credits the reward and replaces the completed card.
// Re-read at each event so purchases and other wallet updates are preserved.
function save(wallet,event,completed=0) {
  commit([...(completed?xpEntries(missionXP*completed):[]),[walletKey,JSON.stringify(validateWallet(wallet))]],event);
}

export function currentMissions() {
  const wallet=readWallet();
  if(!wallet.missions) {
    wallet.missions=newMissions();
    save(wallet,{type:'initMissions'});
  }
  return wallet.missions;
}

export function trackMissions(notify,defer=false) {
  // Replaying an interrupted round must not farm kills or buy-phase spending.
  const completed=[],pending=[];
  let warned=false;
  function add(id,amount=1){
    if(!amount)return;
    pending.push({id,amount,roll:Math.random()});
    if(!defer)flush();
  }
  function flush(){
    if(!pending.length)return;
    try{
      const wallet=readWallet(),events=[],earned=[];
      for(const {id,amount,roll} of pending){
        const fresh=!wallet.missions;
        wallet.missions??=newMissions();
        if(!fresh&&!wallet.missions.some(task=>task.id===id))continue;
        const reward=advanceMission(wallet.missions,id,amount,()=>roll);
        events.push({type:'mission',id,amount,roll});
        wallet.coins+=reward;
        if(reward)earned.push({id,reward});
      }
      if(events.length)save(wallet,events,earned.length);
      pending.length=0;
      for(const {id,reward} of earned){
        completed.push(id);
        notify(missions[id].label+' hoàn thành · +'+reward+' xu · +'+missionXP+' XP');
      }
    }catch{
      if(!warned)notify('Không lưu được tiến độ nhiệm vụ.');
      warned=true;
    }
  }
  return {add,completed,flush};
}
