import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maps as labels} from '../src/core/game-labels.js';
import {simulate,maps} from '../tools/arena/match.mjs';

test('Bot scrims use the ranked win condition and reproduce a full game without leaking RNG or actors',()=>{
  const random=Math.random;
  const options={seed:39,map:'lab',ratings:[1050,1350]};
  const game=simulate(options);
  assert.equal(Math.random,random);
  const scores=game.stats.map(s=>s.wins);
  const n=game.rounds.length;
  assert.ok(scores[game.winner]>=9 && scores[game.winner]-scores[1-game.winner]>=2);
  assert.equal(scores[0]+scores[1],n);
  for(const [i,s] of game.stats.entries()) {
    assert.equal(s.rounds,n);
    assert.equal(s.wins,game.rounds.filter(r=>r.won===i).length);
    assert.ok(s.casts && s.reactions && s.firstShots && s.kills && s.headHits);
    assert.ok(s.headHits<=s.hits && s.hits<=s.shots);
    assert.ok(s.trades<=s.kills && s.kills<=game.stats[1-i].deaths);
  }
  assert.deepEqual(simulate(options),game);
  assert.equal(Math.random,random);
});
test('Only bomb sites and supported simulation steps are accepted',()=>{
  assert.deepEqual(maps,Object.keys(labels).filter(id=>id!=='port'));
  for(const args of [{map:'port'},{seed:NaN},{dt:0},{dt:.2},{ratings:[-1,3000]}])
    assert.throws(()=>simulate(args),RangeError);
});

test('Balance report counts the stronger squad across side swaps and keeps equal matches separate',async()=>{
  const {report}=await import('../tools/arena/report.mjs');
  const games=[[150,450,1],[450,150,0],[150,150,1]].map(([a,b,winner])=>({
    ratings:[a,b],winner,map:'bank',stats:[0,1].map(i=>({rounds:1,wins:Number(winner===i),
      attacks:i,attackWins:i*winner})),
    rounds:[{style:'push',defense:'stack'}]
  }));
  const {groups,matchups,layouts,styles,defenses,sides,stats}=report([{games}]);
  assert.equal(groups.adjacent.wins,2);
  assert.equal(groups.equal.wins,0);
  assert.equal(matchups['Bronze / Iron'].winPct,100);
  assert.equal(matchups.Iron.games,1);
  assert.equal(layouts.bank.rounds,3);
  assert.equal(sides.all.defenseWins,1);
  assert.equal(sides.all.defensePct,33.33);
  assert.equal(sides.adjacent.defensePct,50);
  assert.equal(layouts.bank.attackPct,66.67);
  assert.equal(stats.Bronze.defensePct,100);
  assert.equal(stats.Iron.defensePct,0);
  assert.equal(styles.push,3);
  assert.equal(defenses.stack,3);
});

test('Map intervals use the whole reversed-side pair as a block',async()=>{
  const {report}=await import('../tools/arena/report.mjs');
  const game=winner=>({map:'lab',winner,ratings:[150,150],
    stats:[0,1].map(i=>({rounds:1,attacks:i,wins:Number(winner===i),attackWins:i*winner})),
    rounds:[{style:'push',defense:'balanced'}]});
  const a=game(1),b=game(0);
  const interval=pairs=>report(pairs.map(games=>({games}))).layouts.lab.defenseInterval95;
  assert.deepEqual(interval([[a,b],[b,a]]),[50,50]);
  assert.deepEqual(interval([[a,a],[b,b]]),[0,100]);
  assert.equal(interval([[a,b]]),undefined);
});
