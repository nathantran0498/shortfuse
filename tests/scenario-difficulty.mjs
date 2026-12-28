import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages,types} from '../src/modes/campaign/scenario-rules.js';
import {attacks,difficulties,findDifficulty} from '../src/modes/campaign/scenario-stages.js';
import {settleScenario} from '../src/modes/campaign/scenario-rewards.js';
import {campaignRoute,outbreakURL} from '../src/modes/campaign/scenario-route.js';

function step(s,frames){
  for(let i=0;i<frames;i++)s.tick(1/60);
}
function encounter(level){
  const s=scenario('Scout',undefined,()=>.5,null,stages[0],level);
  s.start();
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  step(s,98);
  const z=s.mobs[0];
  Object.assign(z,{x:0,z:2.7,recover:0,target:s.me,rethink:100});
  return {s,z};
}

test('A new campaign uses Normal unless a valid preset was chosen',()=>{
  assert.deepEqual(difficulties.map(d=>d.name),['Thường','Khó','Ác Mộng']);
  assert.equal(findDifficulty('unknown'),undefined);
  for(const level of ['nightmare',undefined,'unknown','hard','normal']){
    const {s,z}=encounter(level);
    const id=['hard','nightmare'].includes(level)?level:'normal';
    assert.equal(s.difficulty.id,id);
    assert.equal(z.hp,{normal:175,hard:184,nightmare:193}[id]);
    assert.equal(z.speed,2.06*{normal:1,hard:1.03,nightmare:1.06}[id]);
    assert.equal(s.party.length,4);
    assert.equal(s.me.maxHP,100);
  }
  assert.equal(types.walker.hp,175);
});

test('Melee and acid scale, while special attacks retain their warning and impact frames',()=>{
  for(const level of difficulties){
    const {s,z}=encounter(level.id);
    step(s,31);
    assert.equal(s.me.hp,100-14*level.damage);
    s.pools.push({x:s.me.x,z:s.me.z,r:2.5,age:0,tick:.01});
    step(s,1);
    assert(Math.abs(s.me.hp-(100-23*level.damage))<.001);
    const boss=encounter(level.id);
    boss.z.type='brute';
    step(boss.s,1);
    assert.equal(boss.z.action.name,'GroundSlam');
    assert.equal(boss.z.action.impact,attacks.GroundSlam.impact);
    assert.equal(boss.z.action.duration,attacks.GroundSlam.duration);
    assert.equal(boss.z.special,5*level.interval);
  }
});

test('STATION electricity stays at 12 damage even in Nightmare practice',()=>{
  const s=scenario('Warden',(kind,z)=>{if(kind==='spawn')z.recover=40;},()=>.5,null,stages[1],'nightmare');
  s.wave=1;s.start();
  step(s,370);
  const hp=s.me.hp;
  Object.assign(s.me,{x:s.rail.x,z:5});
  step(s,135);
  assert(s.rail.live);
  assert.equal(s.me.hp,hp-12);
  assert.equal(settleScenario(s),null);
});

test('All 16 waves retain the level, roster size, bounties and payout rules across maps',()=>{
  const results=difficulties.map(level=>{
    let hiveHP=0,cleared=0;
    const s=scenario('Warden',(kind,z)=>{
      if(kind!=='spawn')return;
      assert.equal(z.hp,Math.round(types[z.type].hp*level.hp));
      assert.equal(z.maxHP,z.hp);
      if(z.type==='hive')hiveHP=z.hp;
    },()=>.46,null,stages[0],level.id);
    do{
      assert.equal(s.difficulty,level);
      assert.equal(s.party.length,4);
      for(const wave of s.stage.waves){
        assert(s.start());
        while(s.phase==='wave'&&s.clock<100){
          for(const z of s.mobs)if(z.hp)s.hit(z,s.me,100000);
          s.tick(1/30);
        }
        assert.notEqual(s.phase,'wave',wave.name);
        cleared++;
      }
      assert.equal(s.phase,'won');
      if(s.destination)assert.equal(settleScenario(s),null);
    }while(s.nextStage());
    assert.equal(cleared,16);
    assert.equal(s.kills,566);
    assert.equal(settleScenario(s).total,Math.round(s.me.damage/100)+25);
    return {time:s.time,hiveHP,cash:s.cash};
  });
  assert.deepEqual(results.map(r=>r.hiveHP),[22000,23100,24200]);
  assert.equal(new Set(results.map(r=>r.cash)).size,1);
  assert(results[0].time>results[1].time&&results[1].time>results[2].time);
});

test('The campaign picker precedes OUTBREAK difficulty and the agent draft',()=>{
  assert.equal(campaignRoute('').screen,'campaigns');
  assert.equal(campaignRoute('?campaign=unknown&difficulty=hard').screen,'campaigns');
  const select=campaignRoute('?campaign=outbreak');
  assert.equal(select.screen,'difficulty');
  assert.equal(campaignRoute('?campaign=outbreak&difficulty=unknown').screen,'difficulty');
  for(const level of difficulties){
    const draft=campaignRoute(new URL(outbreakURL(select.requested,level),'https://example.test/').search);
    assert.equal(draft.screen,'draft');
    assert.equal(draft.difficulty,level);
    assert.equal(draft.entry,stages[0]);
    assert.equal(draft.requested,undefined);
    assert.equal(outbreakURL(draft.requested),'scenario.html?campaign=outbreak');
  }
});

test('Old campaign links preserve the selected test stage when changing difficulty',()=>{
  assert.equal(campaignRoute('?difficulty=hard').difficulty.id,'hard');
  for(const stage of stages){
    const menu=campaignRoute('?stage='+stage.id);
    assert.equal(menu.screen,'difficulty');
    assert.equal(menu.requested,stage);
    const direct=campaignRoute('?difficulty=normal&stage='+stage.id);
    assert.equal(direct.entry,stage);
    const back=campaignRoute(new URL(outbreakURL(direct.requested),'https://example.test/').search);
    assert.deepEqual(back,menu);
    const next=campaignRoute(new URL(outbreakURL(back.requested,difficulties[2]),'https://example.test/').search);
    assert.equal(next.entry,stage);
    assert.equal(next.difficulty.id,'nightmare');
  }
});
