import test from 'node:test';
import assert from 'node:assert/strict';
import {equipPractice,measureHit,targetDrill} from '../src/modes/range/range-rules.js';
import {agents,heroes,keys,tickKit,useSkill,startKit} from '../src/agents/agents.js';
import {createSkills} from '../src/agents/skills.js';
import {createArena} from '../src/maps/arena.js';
import {damageAt,guns} from '../src/weapons/loadout.js';

test('Practice fully equips every agent and restores each spent charge or ultimate after one second',()=>{
  const p={hp:100};
  for(const hero of heroes) {
    equipPractice(p,hero);
    for(const key of keys) {
      const max=agents[hero][key].max;
      assert.equal(p.kit[key],max);
      useSkill(p,key);
      tickKit(p,.999);
      assert.equal(p.kit[key],key==='X'?0:max-1);
      tickKit(p,.001);
      // A deployed gate holds its charge. Its one-second clock starts on destruction.
      assert.equal(p.kit[key],hero==='Warden' && key==='E'?0:max);
      assert.deepEqual(p.kit.refills[key],[]);
    }
  }
});

test('Independent charge clocks, clean switches and unchanged team deathmatch timers',()=>{
  const p={hp:100};
  equipPractice(p,'Bruma');
  useSkill(p,'E');tickKit(p,.6);useSkill(p,'E');
  tickKit(p,.4);assert.equal(p.kit.E,1);
  tickKit(p,.6);assert.equal(p.kit.E,2);
  useSkill(p,'X');p.kit.flash=2;
  equipPractice(p,'Scout');
  assert.equal(p.kit.flash,0);assert.deepEqual(p.kit.refills.X,[]);
  assert.equal(p.kit.X,agents.Scout.X.max);
  startKit(p,true,false);
  p.kit.refills={Q:[],C:[],E:[]};
  p.kit.X=8;useSkill(p,'X');useSkill(p,'E');
  tickKit(p,19);assert.equal(p.kit.E,0);
  tickKit(p,1);assert.equal(p.kit.E,1);assert.equal(p.kit.X,0);
});

test('Instant casts and multiple target smoke placements use the same real skill clock',()=>{
  const p={hp:100,x:0,z:0,height:0,ground:0,duck:0,team:0};
  const layout={bounds:[24,27],walls:[]},arena=createArena(layout,[p]);
  const skills=createSkills({layout,arena,roster:[p],walls:[],fx(){},sound(){}});
  equipPractice(p,'Myth');
  assert(skills.cast(p,'X',0,0));
  assert(!skills.cast(p,'X',0,0));
  skills.tick(1,false);
  assert(skills.cast(p,'X',0,0));
  skills.clear();equipPractice(p,'Bastion');
  assert(skills.cast(p,'E',0,0,false,[{x:1,z:-3},{x:-4,z:-3}]));
  assert.equal(p.kit.E,0);
  skills.tick(1,false);
  assert.equal(p.kit.E,2);
  assert.equal(skills.objects.size,2);
  skills.clear();assert.equal(skills.objects.size,0);
});

test('Training damage includes overkill, body zone, falloff and vulnerability without killing the target',()=>{
  const p={hp:100,kit:{}};
  assert.equal(measureHit(p,damageAt(guns.ak,6).head),160);
  assert.equal(measureHit(p,damageAt(guns.bm93r,14.99).body),24);
  assert.equal(measureHit(p,damageAt(guns.bm93r,15).legs),15);
  assert.equal(p.total,199);
  p.kit.weak=1;p.recent=0;
  assert.equal(measureHit(p,damageAt(guns.ak,6).body),80);
  assert.equal(p.total,80);assert.equal(p.hp,100);
});

test('Free practice never expires and the optional drill resets on completion or timeout',()=>{
  const targets=Array.from({length:5},()=>({visible:true})),drill=targetDrill(targets);
  drill.hit(targets[0]);drill.tick(.74);assert(!targets[0].visible);
  drill.tick(.02);assert(targets[0].visible);
  drill.tick(180);assert.equal(drill.remaining,0);
  drill.reset(true);drill.hit(targets[0]);drill.tick(1);drill.hit(targets[0]);
  assert.equal(drill.hits,1);assert(!targets[0].visible);
  assert.match(drill.tick(59),/1\/5/);
  drill.reset(true);drill.tick(5);
  for(const t of targets.slice(0,4)) drill.hit(t);
  assert.match(drill.hit(targets[4]),/5.00/);
  assert.equal(drill.remaining,0);assert(targets.every(t=>t.visible));
});

test('Target shadows update only when a target disappears, respawns or the drill resets',()=>{
  const targets=[{visible:true},{visible:true}];
  let changes=0;
  const drill=targetDrill(targets,()=>changes++);
  drill.reset();
  for(let i=0;i<120;i++)drill.tick(1/60);
  assert.equal(changes,0);
  drill.hit(targets[0]);
  drill.tick(.74);
  assert.equal(changes,1);
  drill.tick(.02);
  assert.equal(changes,2);
  drill.reset(true);
  drill.hit(targets[1]);
  drill.tick(1);
  assert.equal(changes,3);
  drill.reset();
  assert.equal(changes,4);
});
