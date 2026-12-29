import {xpEntries} from './career-account.js';
import {missionXP} from './career.js';
import {commit} from '../cloud/storage.js';
import {readWallet,walletKey,validateWallet} from '../weapons/skin-choice.js';
import {advanceMission,newMissions,missions} from './missions.js';

// A single storage write credits the reward and replaces the completed card.
// Re-read at each event so purchases and other wallet updates are preserved.
function save(wallet,event,completed=false) {
  commit([...(completed?xpEntries(missionXP):[]),[walletKey,JSON.stringify(validateWallet(wallet))]],event);
}

export function currentMissions() {
  const wallet=readWallet();
  if(!wallet.missions) {
    wallet.missions=newMissions();
    save(wallet,{type:'initMissions'});
  }
  return wallet.missions;
}

export function trackMissions(notify) {
  const completed=[];
  let warned=false;
  function add(id,amount=1) {
    if(!amount) return;
    try {
      const wallet=readWallet();
      const fresh=!wallet.missions;
      wallet.missions??=newMissions();
      if(!fresh && !wallet.missions.some(task=>task.id===id)) return;
      const roll=Math.random();
      const reward=advanceMission(wallet.missions,id,amount,()=>roll);
      wallet.coins+=reward;
      save(wallet,{type:'mission',id,amount,roll},reward>0);
      if(reward) {
        completed.push(id);
        notify(missions[id].label+' hoàn thành · +'+reward+' xu · +'+missionXP+' XP');
      }
    } catch {
      if(!warned) notify('Không lưu được tiến độ nhiệm vụ.');
      warned=true;
    }
  }
  return {add,completed};
}
