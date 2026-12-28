import {ranks} from '../../src/modes/pvp/ranked.js';

// Equal ratings count the squad starting on defense. Otherwise count the stronger squad.
export function report(tasks) {
  const groups={},perRank={},layouts={},styles={},defenses={},matchups={};
  const sides={all:{rounds:0,attackWins:0},equal:{rounds:0,attackWins:0},adjacent:{rounds:0,attackWins:0}};
  const blocks=new Map();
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
    for(const total of [sides.all,sides[group]]) total.rounds+=m.rounds.length;
    for(const [side,t] of m.stats.entries()) {
      const entry=perRank[ranks[side?b:a]]??={};
      arena.attackWins+=t.attackWins;
      for(const total of [sides.all,sides[group]]) total.attackWins+=t.attackWins;
      for(const [key,v] of Object.entries(t)) entry[key]=(entry[key]||0)+v;
    }
    for(const r of m.rounds) {
      styles[r.style]=(styles[r.style]||0)+1;
      defenses[r.defense]=(defenses[r.defense]||0)+1;
    }
  }
  // Adjacent-rank pairs reverse the starting sides. Keep each pair intact
  // when estimating uncertainty rather than treating rounds as independent.
  for(const {games} of tasks) {
    const key=games[0].map;
    if(games.some(g=>g.map!==key)) throw Error('A pair must share one map');
    if(!blocks.has(key)) blocks.set(key,[]);
    blocks.get(key).push({
      n:games.reduce((total,g)=>total+g.rounds.length,0),
      wins:games.reduce((total,g)=>total+g.stats.reduce((n,t)=>n+t.attackWins,0),0)
    });
  }
  for(const [key,pairs] of blocks) {
    if(pairs.length<2) continue;
    const e=layouts[key],p=e.attackWins/e.rounds;
    const ss=pairs.reduce((sum,b)=>sum+(b.wins-p*b.n)**2,0);
    const se=Math.sqrt(ss*pairs.length/(pairs.length-1))/e.rounds;
    e.defenseInterval95=[-1,1].map(sign=>two(100*Math.max(0,Math.min(1,1-p+sign*1.96*se))));
  }
  for(const entry of [...Object.values(groups),...Object.values(matchups)]) {
    entry.winPct=rate(entry.wins,entry.games);
    const n=entry.games,z=1.96,p=entry.wins/n;
    const center=p+z*z/(2*n),spread=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n);
    entry.wilson95=[-1,1].map(sign=>two(100*(center+sign*spread)/(1+z*z/n)));
  }
  for(const e of [...Object.values(layouts),...Object.values(sides)]) {
    e.defenseWins=e.rounds-e.attackWins;
    e.defensePct=rate(e.defenseWins,e.rounds);
    e.attackPct=rate(e.attackWins,e.rounds);
  }
  const stats={};
  for(const name of ranks) {
    const r=perRank[name];
    if(!r) continue;
    const defenseRounds=r.rounds-r.attacks,defenseWins=r.wins-r.attackWins;
    stats[name]={rounds:r.rounds,defenseRounds,defenseWins,defensePct:rate(defenseWins,defenseRounds),
      attackPct:rate(r.attackWins,r.attacks),evades:r.evades,hsPct:rate(r.headHits,r.hits),hsKillPct:rate(r.heads,r.kills),accuracyPct:rate(r.hits,r.shots),
      reactionMs:two(r.reactionMs/r.reactions),firstShotMs:two(r.firstShotMs/r.firstShots),
      combos:r.combos,pairCalls:r.pairCalls,clutchPct:rate(r.clutchWins,r.clutches),retakePct:rate(r.retakeWins,r.retakes),
      rotationSeconds:two(r.rotationTime/r.rotations),tradeKillPct:rate(r.trades,r.kills),damagePerCast:two(r.utilityDamage/r.casts),
      enemyStatusPerCast:two(r.affected/r.casts),plants:r.plants,defuses:r.defuses};
  }
  return {sides,groups,matchups,stats,layouts,styles,defenses,perRank};
}
