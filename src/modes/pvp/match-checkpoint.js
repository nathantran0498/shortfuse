import {equipment,validCheckpoint} from '../../core/checkpoint.js';
import {freshGun} from '../../weapons/loadout.js';
import {beginRound} from '../../ui/scoreboard.js';
import {DefuseMatch} from './rounds.js';
import {TeamDeathmatch} from './tdm.js';

// Store the next buy boundary before the break animation. Advancing a copy
// uses the actual side switch and overtime rules without paying twice.
export function matchSnapshot(id,map,game,roster,completed){
  const port=game instanceof TeamDeathmatch;
  if(port?game.finished:game.phase==='over')throw Error('Match finished');
  const next=Object.assign(port?new TeamDeathmatch():new DefuseMatch(game.ranked),game);
  if(port){
    next.kills=[...game.kills];
    if(game.seconds)next.advance(game.seconds);
  }else{
    next.score=[...game.score];
    if(game.phase==='break')next.advance(game.seconds);
  }
  const party=roster.map(p=>{
    const row={cash:p.cash,guns:p.guns};
    if(!p.stats)beginRound(row,true);
    return {...equipment(p),team:p.startTeam,losses:p.losses??0,rating:p.rating,
      stats:{...p.stats??row.stats},combat:{...p.combat??row.combat},roundStartKills:p.roundStartKills??0,
      Q:p.kit?.Q??0,C:p.kit?.C??0,extra:!!p.kit?.extra};
  });
  return {id,map,party,completed:[...completed],mode:port?'tdm':game.ranked?'ranked':'defuse',
    round:port?next.phase:next.round,score:[...port?next.total:next.score],
    ...port?{kills:next.kills}:{bonus:[...next.nextBonus]}};
}

export function restoreMatch(c,game,roster){
  const port=game instanceof TeamDeathmatch;
  if(!validCheckpoint(c)||c.mode!==(port?'tdm':game.ranked?'ranked':'defuse'))throw Error('Sai chế độ.');
  if(port){
    game.phase=c.round;
    game.total.splice(0,2,...c.score);
    game.kills=[...c.kills];
  }else{
    game.round=c.round;
    game.score=[...c.score];
    game.nextBonus=[...c.bonus];
  }
  for(const [i,p] of roster.entries()){
    const a=c.party[i];
    if(p.startTeam!==a.team||p.hero!==a.hero)throw Error('Sai đội hình.');
    p.stats={...a.stats};p.combat={...a.combat};
    p.cash=a.cash;p.losses=a.losses;p.armor=a.armor;p.armorTier=a.armorTier;
    p.kit={X:a.X,Q:a.Q,C:a.C,extra:a.extra};
    if(a.rating!=null){
      p.rating=a.rating;
      if(i)p.mastery=Math.min(1,p.rating/2700);
    }
    p.guns={};
    for(const {id,skin} of a.guns){
      const gun=freshGun(id);
      if(skin!==undefined)gun.skin=skin;
      p.guns[gun.slot]=gun;
    }
  }
}
