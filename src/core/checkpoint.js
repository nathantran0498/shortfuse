import {heroes,agents} from '../agents/agents.js';
import {guns} from '../weapons/loadout.js';
import {maps} from './game-labels.js';
import {shopItems,upgrades,lastCardId,trait} from '../modes/campaign/scenario-kit.js';
import {missions} from './missions.js';

export const lifetime=3*60*60*1000;
export const endsRun=event=>['abandon','match','campaign','campaignLoss'].includes(event.type)&&!!event.runId;
export const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const number=(n,max=1e8)=>Number.isFinite(n)&&n>=0&&n<=max;
const int=(n,max)=>Number.isSafeInteger(n)&&number(n,max);
const pair=(v,max)=>Array.isArray(v)&&v.length===2&&v.every(n=>int(n,max));
const levels=['normal','hard','nightmare'];
const armor=['light','heavy',null];
function member(p){
  return heroes.includes(p.hero)&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=64&&
    number(p.cash)&&number(p.armor,50)&&armor.includes(p.armorTier)&&int(p.X,agents[p.hero].X.max)&&
    Array.isArray(p.guns)&&p.guns.length<=2&&p.guns.every(g=>Object.hasOwn(guns,g.id)&&
      (g.skin==null||typeof g.skin==='string'&&g.skin.length<=48));
}
function survivor(p,stage){
  return member(p)&&p.guns.length===2&&number(p.hp,100+30*p.upgrades.health)&&
    upgrades.every(k=>int(p.upgrades[k],shopItems[k].prices.length))&&int(p.med,3)&&
    [p.planStep,p.kills,p.regularKills,p.saves].every(n=>int(n))&&number(p.damage,2e6)&&
    Array.isArray(p.cards)&&p.cards.length===stage&&p.cards.every(([id,key,stats])=>int(id,lastCardId)&&(id<56||key===null)&&
      [null,'Q','C','E','X'].includes(key)&&(!stats||stats.length===2&&stats.every(k=>upgrades.includes(k))))&&
    int(p.grenade,p.cards.some(([id])=>id===trait.demolition)?2:1)&&
    (p.medicCycle===undefined||number(p.medicCycle,50)&&p.cards.some(([id])=>id===trait.medic))&&
    Array.isArray(p.seen)&&p.seen.length<=8&&p.seen.every(n=>int(n,lastCardId))&&
    ['Q','C','E','X'].every(key=>int(p.casts[key]??0));
}
function validStageEntry(c){
  const entry=c.entry;
  if(c.defeated!==undefined&&(c.defeated!==true||c.cleared||!entry))return false;
  if(c.bestWave!==undefined&&(!int(c.bestWave,15)||c.bestWave<c.wave||
    Math.floor(c.bestWave/4)!==c.stage-1||!entry))return false;
  if(!entry)return true; // Legacy saves and completed stages.
  return number(entry.time,c.time)&&int(entry.kills,c.kills)&&int(entry.railKills,c.railKills)&&
    Array.isArray(entry.party)&&entry.party.length===4&&entry.party.every((delta,i)=>{
      const p=c.party[i],start={...p,...delta};
      return start.hero===p.hero&&start.name===p.name&&start.cards===p.cards&&start.seen===p.seen&&
        start.damage<=p.damage&&start.kills<=p.kills&&start.saves<=p.saves&&start.hp>0&&survivor(start,c.stage);
    });
}
function fighter(p){
  return member(p)&&int(p.team,1)&&int(p.losses,3)&&int(p.Q,4)&&int(p.C,4)&&typeof p.extra==='boolean'&&
    (p.rating==null||int(p.rating,3000))&&[p.stats.kills,p.stats.deaths,p.stats.assists,p.combat.hits,
      p.combat.heads,p.combat.bonus,p.combat.plants,p.combat.defuses,p.roundStartKills].every(v=>int(v))&&number(p.combat.damage);
}
// The same whitelist runs before persistence and before reconstructing a match.
// No scene graph, pathfinding state, audio, transient effects or live object references.
export function validCheckpoint(c){
  try{
    if(c?.version!==1||!validId(c.id)||!int(c.savedAt,Number.MAX_SAFE_INTEGER)||c.expiresAt!==c.savedAt+lifetime||
       !Array.isArray(c.party)||JSON.stringify(c).length>12000)return false;
    if(c.mode==='echo'){
      const e=c.echo,phase=e.resume?.phase??1;
      return levels.indexOf(c.level)===e.level&&int(e.level,2)&&int(e.stage,3)&&e.stage+1===c.stage&&
        int(phase,4)&&phase>0&&c.wave===4*e.stage+phase-1&&int(c.bestWave,15)&&
        c.bestWave>=c.wave&&Math.floor(c.bestWave/4)===e.stage&&c.party.length===4&&
        new Set(c.party.map(p=>p.hero)).size===4&&c.party.every(p=>heroes.includes(p.hero)&&
          typeof p.name==='string'&&p.name.length>0&&p.name.length<=64)&&
        [e,...(e.resume?[e.resume]:[])].every(data=>data.party.length===4&&data.party.every((p,i)=>
          p.hero===c.party[i].hero&&p.chips.length===c.stage&&p.chips.every(k=>typeof k==='string'&&k.length<=24)&&
          guns[p.gun]?.slot===1&&guns[p.sidearm]?.slot===2&&number(p.hp,250)&&number(p.damage,2e6)&&
          number(p.money)&&int(p.med,3)&&int(p.frag,2)&&int(p.ultimate,agents[p.hero].X.max)&&
          upgrades.every(k=>int(p.upgrades[k],shopItems[k].prices.length))));
    }
    if(c.mode==='outbreak'){
      return levels.includes(c.level)&&int(c.stage,4)&&c.stage>0&&int(c.wave,15)&&typeof c.cleared==='boolean'&&
        Math.floor((c.wave-Number(c.cleared))/4)+1===c.stage&&number(c.time)&&int(c.kills)&&int(c.railKills)&&
        Array.isArray(c.sealed)&&c.sealed.length<=2&&c.sealed.every(n=>int(n,7))&&
        c.party.length===4&&c.party.every(p=>survivor(p,c.stage))&&validStageEntry(c);
    }
    const port=c.mode==='tdm',size=port?3:5;
    if(!['tdm','defuse','ranked'].includes(c.mode)||!Object.hasOwn(maps,c.map)||(c.map==='port')!==port||
       !pair(c.score)||!int(c.round)||c.round<1||c.party.length!==2*size||!c.party.every(fighter)||
       c.party.filter(p=>p.team===0).length!==size||!Array.isArray(c.completed)||!c.completed.every(id=>Object.hasOwn(missions,id)))return false;
    if(port)return c.round<=3&&pair(c.kills,19)&&c.kills.every((v,i)=>v<=c.score[i]&&c.score[i]-v<=20*(c.round-1));
    return c.round===c.score[0]+c.score[1]+1&&pair(c.bonus,300)&&
      (c.mode==='ranked'?Math.max(...c.score)<9||Math.abs(c.score[0]-c.score[1])<2:Math.max(...c.score)<5);
  }catch{return false;}
}
export function stamp(data,now=Date.now()){
  return {...data,version:1,savedAt:now,expiresAt:now+lifetime};
}
// Store a seed instead of serializing every bot's skins and personality.
export function runRandom(id,label){
  if(!id)return Math.random;
  let seed=1;
  for(const c of id+label)seed=Math.imul(seed,31)+c.charCodeAt(0);
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function equipment(p){
  return {hero:p.hero,name:p.name,cash:p.cash,armor:p.armor??0,armorTier:p.armorTier??null,
    X:p.kit?.X??0,guns:Object.values(p.guns).filter(Boolean).map(({id,skin})=>({id,skin}))};
}
