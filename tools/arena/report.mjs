import {ranks} from '../../ranked.js';

// Equal ratings count the squad starting on defense. Otherwise count the stronger squad.
export function report(tasks) {
  const groups={},perRank={},layouts={},styles={},defenses={},matchups={};
  const two=n=>Number.isFinite(n)?+n.toFixed(2):null;
  const rate=(n,d)=>d?two(100*n/d):null;
  for(const {games} of tasks) for(const m of games) {
    const [a,b]=m.ratings.map(v=>Math.min(9,Math.floor(v/300)));
    const group=a===b?'equal':'adjacent';
    const label=a===b?ranks[a]:ranks[Math.max(a,b)]+' / '+ranks[Math.min(a,b)];
    for(const [set,key] of [[groups,group],[matchups,label]]) {
      const result=set[key]??={games:0,wins:0,rounds:0};
      result.games++;result.rounds+=m.rounds.length;
      if((a===b?0:Number(b>a))===m.winner) result.wins++;
    }
    const arena=layouts[m.map]??={games:0,rounds:0,attackWins:0};
    arena.games++;arena.rounds+=m.rounds.length;
    for(const [side,t] of m.stats.entries()) {
      const entry=perRank[ranks[side?b:a]]??={};
      arena.attackWins+=t.attackWins;
      for(const [key,v] of Object.entries(t)) entry[key]=(entry[key]||0)+v;
    }
    for(const r of m.rounds) {
      styles[r.style]=(styles[r.style]||0)+1;
      defenses[r.defense]=(defenses[r.defense]||0)+1;
    }
  }
  for(const entry of [...Object.values(groups),...Object.values(matchups)]) {
    entry.winPct=rate(entry.wins,entry.games);
    const n=entry.games,z=1.96,p=entry.wins/n;
    const center=p+z*z/(2*n),spread=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n);
    entry.wilson95=[-1,1].map(sign=>two(100*(center+sign*spread)/(1+z*z/n)));
  }
  for(const e of Object.values(layouts)) e.attackPct=rate(e.attackWins,e.rounds);
  const stats={};
  for(const name of ranks) {
    const r=perRank[name];
    if(!r) continue;
    stats[name]={rounds:r.rounds,hsPct:rate(r.headHits,r.hits),hsKillPct:rate(r.heads,r.kills),accuracyPct:rate(r.hits,r.shots),
      reactionMs:two(r.reactionMs/r.reactions),firstShotMs:two(r.firstShotMs/r.firstShots),
      tradeKillPct:rate(r.trades,r.kills),damagePerCast:two(r.utilityDamage/r.casts),
      enemyStatusPerCast:two(r.affected/r.casts),plants:r.plants,defuses:r.defuses};
  }
  return {groups,matchups,stats,layouts,styles,defenses,perRank};
}
