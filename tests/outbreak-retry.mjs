import test from 'node:test';
import assert from 'node:assert/strict';
import {operateDock} from './dock-driver.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {campaignSnapshot,stageState} from '../src/modes/campaign/scenario-checkpoint.js';
import {previewLoss,settleScenario} from '../src/modes/campaign/scenario-rewards.js';
import {stamp,validCheckpoint} from '../src/core/checkpoint.js';

const clone=value=>JSON.parse(JSON.stringify(value));
const lineup=['Scout','Bastion','Miro','Myth'];
const run=(level,c)=>scenario('Scout',()=>{},()=>.46,lineup,stages[(c?.stage??1)-1],level,false,c);
function wipe(s){
  for(const p of s.party){
    p.hp=0;p.damage+=1000+p.slot;p.kills++;p.saves++;p.cash+=100;
    p.med=0;p.grenade=0;p.kit.X=0;p.castCounts.Q=9;
  }
  s.tick(1/30);
  assert.equal(s.phase,'lost');
}

for(const level of ['normal','hard','nightmare'])test('Retry and reconnect at every OUTBREAK wave · '+level,()=>{
  const game=run(level);
  game.runId='ad706bc9-368c-467d-a977-13346ab84609';
  for(const p of game.party)p.name=p.hero;
  game.offerCards();
  assert(game.pickOpeningCard(0));
  for(const stage of stages){
    if(game.phase==='won'){
      game.offerCards();assert(game.nextStage(0));
    }
    const entry=clone(stageState(game));
    for(let wave=0;wave<4;wave++){
      assert.equal(game.wave,wave);
      // Branch off the real shop for this wave, then continue the main run.
      const s=run(level,clone(stamp(campaignSnapshot(game))));
      assert(!s.retryStage());
      s.buy('damage');s.buy('p228');
      assert(s.start());assert(!s.retryStage());
      const damage=s.me.damage;
      wipe(s);
      assert.equal(settleScenario(s),null);
      assert.equal(previewLoss(s).damage,damage+1000);
      assert.equal(previewLoss(s).stages,stage.id-1);
      const lost=clone(stamp(campaignSnapshot(s)));
      assert(lost.defeated&&validCheckpoint(lost));
      assert(!validCheckpoint({...lost,cleared:true}));
      assert(!validCheckpoint({...lost,bestWave:stage.id*4}));
      const invalid=clone(lost);
      invalid.entry.party[0].damage=damage+2000;
      assert(!validCheckpoint(invalid));
      const restored=run(level,lost);
      assert.equal(restored.phase,'lost');
      assert.deepEqual(previewLoss(restored),previewLoss(s));
      for(const g of [s,restored]){
        assert(g.retryStage());
        assert(!g.retryStage());
        assert.equal(g.phase,'shop');
        assert.equal(g.stage,stage);
        assert.equal(g.wave,0);assert.equal(g.cleared,0);
        assert.deepEqual(clone(stageState(g)),entry);
        assert.equal(g.objective,null);assert.equal(g.sealed.size,0);
        assert.equal(g.mobs.length+g.pools.length+g.grenades.length,0);
        assert.equal(g.refundPrice('damage'),0);
        const replay=clone(stamp(campaignSnapshot(g)));
        assert(validCheckpoint(replay));assert(!replay.defeated);
        assert.equal(replay.bestWave??replay.wave,lost.wave);
        assert(g.start());assert.equal(g.objective.wave,0);
        wipe(g);
        assert.equal(previewLoss(g).damage,entry.party[0].damage+1000);
      }
      assert(game.start());
      for(let i=0;i<5000&&game.phase==='wave';i++){
        operateDock(game);
        for(const z of game.mobs)if(z.hp)game.hit(z,game.me,100000);
        game.tick(1/30);
      }
      assert.equal(game.phase,wave===3?'won':'shop');
    }
  }
});

test('Practice also retries the same stage and can never cash out',()=>{
  for(const stage of stages){
    const s=scenario('Scout',()=>{},()=>.5,lineup,stage,'normal',true);
    s.offerCards();s.pickOpeningCard(0);s.start();wipe(s);
    assert.equal(previewLoss(s),null);
    assert.equal(settleScenario(s,{endRun:true}),null);
    assert(s.retryStage());
    assert.equal(s.stage,stage);
    assert.equal(s.me.damage,0);
  }
});
