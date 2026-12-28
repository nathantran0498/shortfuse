import test from 'node:test';
import assert from 'node:assert/strict';
import {killMedal} from '../src/ui/hud.js';
import {beginRound,visibleCash,recordHit,rankMatch} from '../src/ui/scoreboard.js';
import {rewardKill,purchase,newAccount} from '../src/weapons/loadout.js';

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

test('Only the highest multikill tier applies per round, including TDM past five',()=>{
  const p=actor(0),victim=actor(1);
  victim.hp=0;
  for(const bonus of [0,10,20,35,50,50]) {
    recordHit(victim,p,100,'body');
    assert.equal(p.combat.bonus,bonus);
    assert.equal(rankMatch([p],1)[0].acs,105*p.stats.kills+bonus);
  }
  beginRound(p,false);
  recordHit(victim,p,70,'head');
  assert.equal(p.combat.bonus,50);
  assert.equal(rankMatch([p],2)[0].acs,(670+35+50)/2);
});

test('ACS spans side swaps and counts enemy damage, assists and completed objectives',()=>{
  const a=actor(0),b=actor(0),v=actor(1);
  recordHit(v,a,20,'head');
  recordHit(v,a,5); // skill
  recordHit(v,a,10,'legs');
  recordHit(b,a,40,'head'); // ally
  v.hp=0;
  recordHit(v,b,65,'body');
  a.combat.defuses++;
  for(const p of [a,b,v]) {p.team=1-p.team;beginRound(p,false);}
  a.combat.plants++;
  const rows=rankMatch([a,b,v],2);
  assert.deepEqual(rows.map(r=>r.p),[b,a,v]);
  assert.deepEqual(rows.map(r=>r.acs),[35,29,0]);
  assert.deepEqual(rows.map(r=>r.hs),[0,50,0]);
  beginRound(a,true);
  assert.equal(rankMatch([a],1)[0].acs,0);
  assert.equal(a.combat.hits,0);
});

test('Live ranks change on damage without a kill, stay team-specific and use unrounded ACS',()=>{
  const me=actor(0),ally=actor(0),a=actor(1),b=actor(1);
  const roster=[me,a,ally,b];
  const team=t=>rankMatch(roster,4).map(r=>r.p).filter(p=>p.team===t);
  recordHit(a,me,60);recordHit(a,ally,60.01);
  recordHit(me,b,34);recordHit(me,a,30);
  assert.deepEqual(team(0),[ally,me]);
  assert.deepEqual(team(1),[b,a]);
  recordHit(b,me,1);
  a.combat.plants++;
  assert.deepEqual(team(0),[me,ally]);
  assert.deepEqual(team(1),[a,b]);
  assert.deepEqual(roster,[me,a,ally,b]);
});
