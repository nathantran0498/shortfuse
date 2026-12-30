import {equipment,validCheckpoint} from '../../core/checkpoint.js';
import {freshGun} from '../../weapons/loadout.js';
import {agentCards} from './scenario-cards.js';
import {shopItems,upgrades} from './scenario-kit.js';

export function stageState(s){
  return {time:s.time,kills:s.kills,railKills:s.railKills,
    party:s.party.map(p=>({...equipment(p),hp:p.hp,med:p.med,grenade:p.grenade,
      kills:p.kills,regularKills:p.regularKills,damage:p.damage,saves:p.saves,planStep:p.planStep,
      upgrades:{...p.upgrades},cards:p.cards.map(c=>[c.id,c.key,c.stats]),seen:[...p.seenCards],casts:{...p.castCounts},
      ...(p.medicCycle!=null?{medicCycle:p.medicCycle}:{})
    }))};
}
export function campaignSnapshot(s,cleared=false){
  const wave=(s.stage.id-1)*4+s.cleared;
  const c={mode:'outbreak',id:s.runId,level:s.difficulty.id,stage:s.stage.id,wave,cleared,
    sealed:[...(s.sealed??[])],...stageState(s)};
  if(s.phase==='lost')c.defeated=true;
  if(s.bestWave>wave)c.bestWave=s.bestWave;
  // The squad, cards and most equipment stay the same. Store only differences
  // from the live party, and discard them as soon as the stage is complete.
  if(s.entry&&s.cleared<s.stage.waves.length){
    const {time,kills,railKills,party}=s.entry;
    c.entry={time,kills,railKills,party:party.map((p,i)=>Object.fromEntries(
      Object.entries(p).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify(c.party[i][key]))
    ))};
  }
  return c;
}
export function restoreParty(s,data,shop){
  Object.assign(s,{time:data.time,kills:data.kills,railKills:data.railKills});
  for(const p of s.party){
    const a=data.party[p.slot];
    if(a.hero!==p.hero)throw Error('Sai đội hình.');
    for(const key of ['name','hp','armor','armorTier','med','grenade','cash','kills','regularKills','damage','saves','planStep'])p[key]=a[key];
    for(const key of upgrades)p.upgrades[key]=a.upgrades[key];
    p.maxHP=100+30*p.upgrades.health;
    p.kit.X=a.X;
    p.medicCycle=a.medicCycle;
    p.lastShop=shop;
    p.seenCards=new Set(a.seen);
    p.castCounts={...a.casts};
    p.cards=a.cards.map(([id,key,stats])=>{
      const card=agentCards(p.hero).find(o=>o.id===id&&o.key===key);
      if(!card)throw Error('Thẻ không phù hợp với đặc vụ.');
      if(id!==57||!stats)return card;
      const [a,b]=stats;
      return {...card,stats,body:'Đã tăng 1 bậc cho '+shopItems[a].name+' và '+shopItems[b].name+'. Giữ đến hết chiến dịch.'};
    });
    for(const {id,skin} of a.guns){
      const gun=freshGun(id);
      if(skin!=null)gun.skin=skin;
      p.guns[gun.slot]=gun;
    }
  }
}
export function restoreCampaign(s,c){
  if(!validCheckpoint(c)||c.mode!=='outbreak'||c.stage!==s.stage.id||c.level!==s.difficulty.id)throw Error('Checkpoint không hợp lệ.');
  const cleared=c.wave-(c.stage-1)*4;
  Object.assign(s,{campaignStart:1,runId:c.id,registered:true,cleared,wave:cleared-Number(c.cleared),
    bestWave:c.bestWave??c.wave,sealed:new Set(c.sealed)});
  restoreParty(s,c,c.wave-Number(c.cleared));
  if(c.entry)s.entry={...c.entry,party:c.party.map((p,i)=>({...p,...c.entry.party[i]}))};
}
