import {saveBoundary,flushRun} from '../../cloud/checkpoints.js';
import {campaignSnapshot} from './scenario-checkpoint.js';
import {campaignXP} from '../../core/career.js';
import {xpEntries} from '../../core/career-account.js';
import {campaignKey,progress,advanceProgress} from '../../core/campaign-progress.js';
import {commit} from '../../cloud/storage.js';
import {readWallet,validateWallet,walletKey} from '../../weapons/skin-choice.js';

const bonuses=[25,15,10];
const paid=new WeakMap();
const intermissions=new WeakMap();

// Party order drives spawns and controls. Sort a copy for both Tab and payout.
export function rankSquad(party){
  return [...party].sort((a,b)=>b.damage-a.damage||b.kills-a.kills||b.saves-a.saves||a.slot-b.slot);
}

export function campaignReward(damage,place){
  const base=Math.round(damage/100),bonus=bonuses[place-1]??0;
  return {place,damage,base,bonus,total:base+bonus};
}
export function saveScenario(s,cleared=false){
  if(!s.runId||paid.has(s))return;
  const snapshot=campaignSnapshot(s,cleared);
  const {wave,level,id:runId}=snapshot;
  const events=[];
  if(!s.registered){
    s.registered=true;
    events.push({type:'campaignStart',level,runId,at:Date.now()});
  }
  if(cleared)events.push({type:'wave',level,runId,wave,at:Date.now()});
  if(cleared&&s.cleared<s.stage.waves.length)intermissions.set(s,JSON.stringify(snapshot.party));
  else intermissions.delete(s);
  saveBoundary(s,snapshot,events,cleared?()=>[[campaignKey,JSON.stringify(advanceProgress(progress(),level,wave))]]:null);
}
// Keep the initial clear safe even if the tab closes during the countdown.
// Replace just its snapshot before the wave bonus and bot purchases happen.
export function saveIntermission(s){
  if(!intermissions.has(s)||paid.has(s))return;
  const snapshot=campaignSnapshot(s,true),party=JSON.stringify(snapshot.party);
  if(intermissions.get(s)===party)return;
  saveBoundary(s,snapshot);
  intermissions.set(s,party);
}
export function settleScenario(s){
  // Only nextStage() can advance a campaign, and only after clearing each map.
  const cleared=s.phase==='won'||(s.phase==='wave'&&s.intermission>0);
  const lost=s.phase==='lost' && s.cleared<s.stage.waves.length;
  if(s.campaignStart!==1||(!lost && (!cleared||s.destination||s.cleared!==s.stage.waves.length)))return null;
  if(paid.has(s))return paid.get(s);
  const place=rankSquad(s.party).indexOf(s.me)+1;
  const stages=lost?s.stage.id-1:4,damage=s.me.damage;
  const xp=campaignXP(damage,place,stages);
  const reward=lost?{lost,place,damage,stages,xp}:campaignReward(damage,place);
  s.finishedAt??=Date.now();
  try{
    flushRun(s);
    const level=s.difficulty?.id??'normal';
    if(lost){
      commit(xpEntries(xp),{type:'campaignLoss',runId:s.runId,level,place,damage,wave:stages*4+s.cleared,time:s.finishedAt});
      paid.set(s,reward);
      return reward;
    }
    const wallet=readWallet();
    wallet.coins+=reward.total;
    const outbreak=advanceProgress(progress(),level,16,true);
    commit([...xpEntries(xp),[walletKey,JSON.stringify(validateWallet(wallet))],[campaignKey,JSON.stringify(outbreak)]],
      {type:'campaign',runId:s.runId,level,place,damage:s.me.damage,time:s.finishedAt});
    reward.balance=wallet.coins;
    paid.set(s,reward);
  }catch{
    // Keep the previous save intact. The result screen can retry this run.
    reward.balance=null;
  }
  return reward;
}
