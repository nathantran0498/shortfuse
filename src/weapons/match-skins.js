import {releaseRoots} from '../core/match-cleanup.js';
import {goldsmithLibrary} from './goldsmith.js';
import {loadHive} from './hive.js';
import {readCareer} from '../core/career-account.js';
import {finishes,equippedSkin,readWallet,outbreakPreviews} from './skin-choice.js';

// Register one entry per skin. A loader returns an arsenal compatible with
// fitWeapon for that weapon. Bot ownership is independent of the local save.
export const matchSkins=finishes.map(item=>({
  id:item.id,weapon:item.weapon,load:(loader,stock)=>goldsmithLibrary(loader,stock,true,item)
}));

// Roll once for each weapon, not for each equip. If everyone rolled the
// same finish, change one random bot so there is variety even in small teams.
export function rollBotLoadouts(count,catalog=matchSkins,random=Math.random) {
  const choices=new Map();
  for(const {weapon,id} of catalog) {
    if(!choices.has(weapon)) choices.set(weapon,[null]);
    choices.get(weapon).push(id);
  }
  const pick=items=>items[Math.floor(random()*items.length)];
  const sets=Array.from({length:count},()=>({}));
  for(const [weapon,options] of choices) {
    for(const set of sets) set[weapon]=pick(options);
    if(count>1 && sets.every(set=>set[weapon]===sets[0][weapon])) {
      pick(sets)[weapon]=pick(options.filter(id=>id!==sets[0][weapon]));
    }
  }
  return sets;
}

export async function prepareMatchSkins(loader,stock,player,bots,random=Math.random,{weapons,botWeapons}={}) {
  const sets=rollBotLoadouts(bots.length,matchSkins,random);
  bots.forEach((bot,i)=>{bot.skinLoadout=sets[i];});
  player.skinLoadout={};
  try {
    const career=readCareer(),wallet=readWallet();
    for(const weapon of new Set(matchSkins.map(item=>item.weapon))){
      const skin=equippedSkin(weapon,career,wallet);
      if(skin)player.skinLoadout[weapon]=skin.id;
    }
  } catch {} // Storage may be disabled. Bots still have their own loadouts.
  const variants=new Map();
  const used=[...matchSkins,...outbreakPreviews].filter(({id,weapon})=>
    player.skinLoadout[weapon]===id || sets.some(set=>set[weapon]===id));
  let current;
  // Roll once per match. TDM only needs the guns in the current phase
  // and the melee weapon that carries over between phases.
  async function load(ids,botIds){
    current=ids;botWeapons=botIds;
    await Promise.all(used.filter(({weapon,id})=>!variants.has(id)&&allowed(weapon,id)).map(async item=>{
      try {
        const parts=item.load?await item.load(loader,stock):{
          skins:{[item.weapon]:await loadHive(loader,item)},getObjectByName:name=>stock.getObjectByName(name)
        };
        if(parts!==stock && allowed(item.weapon,item.id))variants.set(item.id,parts);
      } catch {} // A missing cosmetic must not prevent the match from starting.
    }));
  }
  function allowed(weapon,id){
    if(weapon==='dagger')return true;
    if(current&&!current.includes(weapon))return false;
    return !botWeapons||botWeapons.includes(weapon)||player.skinLoadout[weapon]===id;
  }
  function trim(detach){
    const removed=[],retained=[stock];
    for(const {id,weapon} of used){
      const model=variants.get(id)?.skins[weapon];
      if(!model)continue;
      if(allowed(weapon,id))retained.push(model);
      else {removed.push(model);variants.delete(id);}
    }
    if(removed.length){
      detach?.();
      releaseRoots(removed,retained);
    }
  }
  await load(weapons,botWeapons);
  return {stock,variants,load,trim};
}
