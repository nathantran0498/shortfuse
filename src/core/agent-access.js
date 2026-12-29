import {agents,heroes} from '../agents/agents.js';

export const agentPrice=3000;
const starters=['Bastion','Miro','Myth','Scout','Suture'];
const label=hero=>agents[hero].label||hero;
const alphabetical=[...heroes].sort((a,b)=>label(a).localeCompare(label(b),'vi',{sensitivity:'base'}));

// Mastery records and old imported matches do not grant ownership.
export function ownsAgent(career,hero){
  return heroes.includes(hero) && (starters.includes(hero) || career?.unlockedAgents?.includes(hero)===true);
}
export function agentRoster(career){
  const owned=new Set(alphabetical.filter(h=>ownsAgent(career,h)));
  return {owned,order:[...owned,...alphabetical.filter(h=>!owned.has(h))]};
}

// The browser and Worker both use the catalog price. Never accept it from a command.
export function unlockAgent(career,wallet,hero){
  if(!career || !heroes.includes(hero) || ownsAgent(career,hero) ||
      !Number.isSafeInteger(wallet.coins) || wallet.coins<agentPrice)throw Error('invalid unlock');
  (career.unlockedAgents??=[]).push(hero);
  wallet.coins-=agentPrice;
}
