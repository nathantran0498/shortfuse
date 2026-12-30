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

export function campaignReward(damage,place,stages=4){
  const base=Math.round(damage/100),bonus=Math.round((bonuses[place-1]??0)*stages/4);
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
  // Replaying a stage moves the shop back, never the run's confirmed progress.
  const advanced=cleared&&wave>(s.bestWave??0);
  if(advanced){
    events.push({type:'wave',level,runId,wave,at:Date.now()});
    s.bestWave=wave;
  }
  if(cleared&&s.cleared<s.stage.waves.length)intermissions.set(s,JSON.stringify(snapshot.party));
  else intermissions.delete(s);
  saveBoundary(s,snapshot,events,advanced?()=>[[campaignKey,JSON.stringify(advanceProgress(progress(),level,wave))]]:null);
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
export function previewLoss(s){
  if(s.campaignStart!==1||s.phase!=='lost'||s.cleared>=s.stage.waves.length)return null;
  const place=rankSquad(s.party).indexOf(s.me)+1,damage=s.me.damage,stages=s.stage.id-1;
  return {...campaignReward(damage,place,stages),lost:true,stages,xp:campaignXP(damage,place,stages)};
}
export function settleScenario(s,{endRun=false}={}){
  if(paid.has(s))return paid.get(s);
  const cleared=s.phase==='won'||(s.phase==='wave'&&s.intermission>0);
  const loss=endRun&&previewLoss(s);
  if(!loss&&(s.campaignStart!==1||!cleared||s.destination||s.cleared!==s.stage.waves.length))return null;
  const reward=loss||campaignReward(s.me.damage,rankSquad(s.party).indexOf(s.me)+1);
  const {place,damage}=reward;
  const xp=reward.xp??campaignXP(damage,place);
  s.finishedAt??=Date.now();
  try{
    flushRun(s);
    const level=s.difficulty?.id??'normal';
    const wallet=readWallet();
    wallet.coins+=reward.total;
    const entries=[...xpEntries(xp),[walletKey,JSON.stringify(validateWallet(wallet))]];
    const result={type:loss?'campaignLoss':'campaign',runId:s.runId,level,place,damage,time:s.finishedAt};
    if(loss)result.wave=Math.max(s.bestWave??0,loss.stages*4+s.cleared);
    else entries.push([campaignKey,JSON.stringify(advanceProgress(progress(),level,16,true))]);
    commit(entries,result);
    reward.balance=wallet.coins;
    s.settled=true;
    paid.set(s,reward);
  }catch{
    // Keep the previous save intact. The result screen can retry this run.
    reward.balance=null;
  }
  return reward;
}
