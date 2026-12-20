import test from 'node:test';
import assert from 'node:assert/strict';
import {killMedal} from '../hud.js';
import {beginRound,visibleCash,recordHit} from '../scoreboard.js';
import {rewardKill,purchase,newAccount} from '../loadout.js';

function actor(team) {
  const p={...newAccount(),team,hp:100,contributors:new Set()};
  beginRound(p,true);
  return p;
}

test('Enemy funds freeze before purchases until the next round, even after a kill',()=>{
  for(const team of [0,1]) {
    const viewer=actor(team),ally=actor(team),enemy=actor(1-team);
    for(const p of [ally,enemy]) {
      purchase(p,'light');
      rewardKill(p);
    }
    assert.equal(visibleCash(viewer,ally),550);
    assert.equal(visibleCash(viewer,enemy),800);
    beginRound(enemy,false);
    assert.equal(visibleCash(viewer,enemy),550);
    assert.equal(rewardKill(enemy),200);
    assert.equal(visibleCash(viewer,enemy),550);
  }
});

test('One assist per contributor and life, no self assist, KDA persists across rounds only',()=>{
  const killer=actor(1),helper=actor(1),victim=actor(0);
  for(const p of [killer,helper,helper]) recordHit(victim,p);
  victim.hp=0;
  recordHit(victim,killer);
  victim.hp=100; // next life, single lethal hit
  assert.equal(victim.contributors.size,0);
  victim.hp=0;
  recordHit(victim,killer);
  for(const p of [killer,helper,victim]) beginRound(p,false);
  assert.deepEqual(killer.stats,{kills:2,deaths:0,assists:0});
  assert.equal(victim.stats.deaths,2);
  assert.equal(helper.stats.assists,1);
  beginRound(helper,true);
  assert.equal(helper.stats.assists,0);
});

test('Third, fourth and fifth enemy kills each earn a separate round badge',()=>{
  const killer=actor(0),enemy=actor(1),ally=actor(0),rows=[];
  killer.stats.kills=12;
  for(let i=1;i<=6;i++) {
    rewardKill(killer);
    rows.push(killMedal(killer,enemy));
    assert.equal(killMedal(killer,ally),'');
  }
  beginRound(killer,false);
  assert.equal(killMedal(killer,enemy),'');
  assert.equal(rows[0]+rows[1]+rows[5],'');
  for(const n of [3,4,5]) assert(rows[n-1].includes('data-kills="'+n+'"'));
});
