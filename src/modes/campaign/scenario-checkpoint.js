import {equipment,validCheckpoint} from '../../core/checkpoint.js';
import {freshGun} from '../../weapons/loadout.js';
import {agentCards} from './scenario-cards.js';
import {shopItems,upgrades} from './scenario-kit.js';

export function campaignSnapshot(s,cleared=false){
  return {mode:'outbreak',id:s.runId,level:s.difficulty.id,stage:s.stage.id,
    wave:(s.stage.id-1)*4+s.cleared,cleared,time:s.time,kills:s.kills,railKills:s.railKills,
    sealed:[...(s.sealed??[])],party:s.party.map(p=>({...equipment(p),...(p.medicCycle!=null?{medicCycle:p.medicCycle}:{}),hp:p.hp,med:p.med,grenade:p.grenade,
      kills:p.kills,regularKills:p.regularKills,damage:p.damage,saves:p.saves,planStep:p.planStep,
      upgrades:{...p.upgrades},cards:p.cards.map(c=>[c.id,c.key,c.stats]),seen:[...p.seenCards],casts:{...p.castCounts}
    }))};
}
export function restoreCampaign(s,c){
  if(!validCheckpoint(c)||c.mode!=='outbreak'||c.stage!==s.stage.id||c.level!==s.difficulty.id)throw Error('Checkpoint không hợp lệ.');
  const cleared=c.wave-(c.stage-1)*4;
  Object.assign(s,{campaignStart:1,runId:c.id,cleared,wave:cleared-Number(c.cleared),
    time:c.time,kills:c.kills,railKills:c.railKills,sealed:new Set(c.sealed)});
  for(const p of s.party){
    const a=c.party[p.slot];
    if(a.hero!==p.hero)throw Error('Sai đội hình.');
    for(const key of ['name','hp','armor','armorTier','med','grenade','cash','kills','regularKills','damage','saves','planStep'])p[key]=a[key];
    for(const key of upgrades)p.upgrades[key]=a.upgrades[key];
    p.maxHP=100+30*p.upgrades.health;
    p.kit.X=a.X;
    if(a.medicCycle!=null)p.medicCycle=a.medicCycle;
    p.lastShop=c.wave-Number(c.cleared);
    p.seenCards=new Set(a.seen);
    for(const key of ['Q','C','E','X'])p.castCounts[key]=a.casts[key]??0;
    p.cards=a.cards.map(([id,key,stats])=>{
      const card=agentCards(p.hero).find(o=>o.id===id&&o.key===key);
      if(!card)throw Error('Thẻ không phù hợp với đặc vụ.');
      if(id!==57||!stats)return card;
      const [a,b]=stats;
      return {...card,stats,body:'Đã tăng 1 bậc cho '+shopItems[a].name+' và '+shopItems[b].name+'. Giữ đến hết chiến dịch.'};
    });
    for(const {id} of a.guns){
      const gun=freshGun(id);
      p.guns[gun.slot]=gun;
    }
  }
}
