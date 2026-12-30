import {operateDock} from './dock-driver.js';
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
    assert.equal(z.hp,{normal:175,hard:201,nightmare:254}[id]);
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
    assert.equal(boss.z.special,5*level.special);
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
    let hiveHP=0,cleared=0,spawned=0;
    const s=scenario('Warden',(kind,z)=>{
      if(kind!=='spawn')return;
      spawned++;
      assert.equal(z.hp,Math.round(types[z.type].hp*(z.type==='hive'?level.hiveHP:level.hp)));
      assert.equal(z.maxHP,z.hp);
      if(z.type==='hive')hiveHP=z.hp;
    },()=>.46,null,stages[0],level.id);
    do{
      assert.equal(s.difficulty,level);
      assert.equal(s.party.length,4);
      for(const wave of s.stage.waves){
        assert(s.start());
        while(s.phase==='wave'&&s.clock<100){
          operateDock(s);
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
    assert.equal(s.kills,spawned);
    assert.equal(settleScenario(s).total,Math.round(s.me.damage/100)+25);
    return {spawned,hiveHP,cash:s.cash};
  });
  assert.deepEqual(results.map(r=>r.hiveHP),[22000,27500,38500]);
  assert(results[0].cash<results[1].cash&&results[1].cash<results[2].cash);
  assert(results[0].spawned<results[1].spawned&&results[1].spawned<results[2].spawned);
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

test('Only ordinary enemies are reinforced. All stage waves and Hive calls use the same plan as the shop',()=>{
  for(const [level,count,interval,guards] of [['normal',1,1,18],['hard',1.25,.9,23],['nightmare',1.75,.65,32]]){
    for(const stage of stages){
      const s=scenario('Scout',undefined,()=>.5,null,stage,level);
      for(const [i,w] of stage.waves.entries()){
        s.wave=i;
        const plan=s.wavePlan;
        const bosses=letters=>letters.join('').replace(/[^bkaq]/g,'');
        const fixed=bosses(w.groups);
        assert.equal(bosses(plan.groups),fixed);
        const ordinary=w.groups.map(group=>Math.round(group.replace(/[bkaq]/g,'').length*count));
        assert.deepEqual(plan.groups.map(g=>g.replace(/[bkaq]/g,'').length),ordinary);
        assert.equal(plan.total,ordinary.reduce((a,b)=>a+b)+fixed.length);
        assert.equal(plan.interval,w.interval*interval);
        if(w.final){
          assert.equal(plan.guards.join('').length,guards);
          assert.equal(bosses(plan.guards),'');
        }
      }
    }
  }
});

test('Group start times accelerate while charges for the entire party take 20, 25 or 40 seconds',()=>{
  for(const [level,gap,refill] of [['normal',4.7,20],['hard',4.23,25],['nightmare',3.055,40]]){
    const times=[];
    const s=scenario('Bastion',kind=>{if(kind==='spawn')times.push(s.clock);},()=>.5,null,stages[0],level);
    s.start();
    for(const p of s.party)assert.equal(p.kit.refillSeconds,refill);
    assert(s.skills.cast(s.me,'E',0,0,false,{x:0,z:0}));
    for(let i=0;i<refill*60-1;i++)s.skills.advance(1/60);
    assert.equal(s.me.kit.E,1);
    s.skills.advance(1/60);assert.equal(s.me.kit.E,2);
    step(s,390);
    assert(Math.abs(times[s.wavePlan.groups[0].length]-times[0]-gap)<.017);
  }
});

test('The Hive uses its own damage multiplier, including Quake, without stacking normal zombie damage',()=>{
  for(const [id,factor] of [['normal',1],['hard',1.2],['nightmare',1.4]]){
    const s=scenario('Scout',undefined,()=>.5,null,stages[3],id);
    s.wave=s.cleared=3;s.start();
    for(const p of s.bots)p.kit.wait=p.fireIn=999;
    step(s,103);
    const boss=s.mobs[0],hp=s.me.hp;
    Object.assign(boss,{action:null,recover:0,target:s.me,rethink:99,phase:1,x:0,z:s.me.z-3});
    step(s,1);assert.equal(boss.action.name,'Quake');
    step(s,75);assert(Math.abs(s.me.hp-(hp-58*factor))<.001);
  }
});

test('A clear stays playable for five seconds at every difficulty, then pays once and opens the next shop',()=>{
  for(const {id} of difficulties){
    const events=[];
    const s=scenario('Scout',kind=>events.push(kind),()=>.5,null,stages[0],id);
    s.start();
    while(!s.intermission&&s.clock<50){
      operateDock(s);
      for(const z of s.mobs)if(z.hp)s.hit(z,s.me,9999);
      s.tick(1/30);
    }
    const cash=s.cash;
    assert.equal(s.intermission,5);assert.equal(s.wave,0);assert.equal(s.cleared,1);
    assert(!s.buy('med'));assert(!s.start());
    s.me.hp=30;assert(s.use('med'));assert.equal(s.me.hp,90);
    assert(s.skills.cast(s.me,'Q',0,0));
    step(s,299);
    assert.equal(s.phase,'wave');assert.equal(s.cash,cash);
    step(s,1);
    assert.equal(s.phase,'shop');assert.equal(s.wave,1);assert.equal(s.cash,cash+150);
    assert.equal(s.intermission,0);assert(!s.skills.objects.size);
    step(s,360);
    assert.equal(events.filter(k=>k==='waveComplete').length,1);
    assert.equal(events.filter(k=>k==='end').length,1);
  }
});
