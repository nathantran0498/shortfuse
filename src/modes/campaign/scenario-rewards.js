import {campaignKey,progress,advanceProgress} from '../../core/campaign-progress.js';
import {commit} from '../../cloud/storage.js';
import {readWallet,validateWallet,walletKey} from '../../weapons/skin-choice.js';

const bonuses=[25,15,10];
const paid=new WeakMap();

// Party order drives spawns and controls. Sort a copy for both Tab and payout.
export function rankSquad(party){
  return [...party].sort((a,b)=>b.damage-a.damage||b.kills-a.kills||b.saves-a.saves||a.slot-b.slot);
}

export function campaignReward(damage,place){
  const base=Math.round(damage/100),bonus=bonuses[place-1]??0;
  return {place,damage,base,bonus,total:base+bonus};
}
export function settleScenario(s){
  // Only nextStage() can advance a campaign, and only after clearing each map.
  const cleared=s.phase==='won'||(s.phase==='wave'&&s.intermission>0);
  if(s.campaignStart!==1||!cleared||s.destination||s.cleared!==s.stage.waves.length)return null;
  if(paid.has(s))return paid.get(s);
  const place=rankSquad(s.party).indexOf(s.me)+1;
  const reward=campaignReward(s.me.damage,place);
  try{
    const wallet=readWallet();
    wallet.coins+=reward.total;
    const level=s.difficulty?.id??'normal';
    const outbreak=advanceProgress(progress(),level,16,true);
    commit([[walletKey,JSON.stringify(validateWallet(wallet))],[campaignKey,JSON.stringify(outbreak)]],
      {type:'campaign',level,place,damage:s.me.damage,time:Date.now()});
    reward.balance=wallet.coins;
    paid.set(s,reward);
  }catch{
    // Keep the previous save intact. The result screen can retry this run.
    reward.balance=null;
  }
  return reward;
}
