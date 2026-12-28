import {readWallet,validateWallet,walletKey} from '../../weapons/skin-choice.js';

const bonuses=[25,15,10];
const paid=new WeakMap();

// Party order drives spawns and controls. Sort a copy for both Tab and payout.
export function rankSquad(party){
  return [...party].sort((a,b)=>b.damage-a.damage||b.kills-a.kills||b.saves-a.saves||a.slot-b.slot);
}

export function settleScenario(s){
  // Only nextStage() can advance a campaign, and only after clearing each map.
  const cleared=s.phase==='won'||(s.phase==='wave'&&s.intermission>0);
  if(s.campaignStart!==1||!cleared||s.destination||s.cleared!==s.stage.waves.length)return null;
  if(paid.has(s))return paid.get(s);
  const place=rankSquad(s.party).indexOf(s.me)+1;
  const damage=s.me.damage,base=Math.round(damage/100),bonus=bonuses[place-1]??0;
  const reward={place,damage,base,bonus,total:base+bonus};
  try{
    const wallet=readWallet();
    wallet.coins+=reward.total;
    localStorage.setItem(walletKey,JSON.stringify(validateWallet(wallet)));
    reward.balance=wallet.coins;
    paid.set(s,reward);
  }catch{
    // Keep the previous save intact. The result screen can retry this run.
    reward.balance=null;
  }
  return reward;
}
