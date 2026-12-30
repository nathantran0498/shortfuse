import test from 'node:test';
import assert from 'node:assert/strict';
import {distance} from '../src/maps/arena.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {stations} from '../src/modes/campaign/dock-layout.js';
import {dockTask} from '../src/modes/campaign/dock-hud.js';
import {settleScenario} from '../src/modes/campaign/scenario-rewards.js';

const move=(p,q)=>Object.assign(p,{x:q.x,z:q.z});
const step=(s,n)=>{for(let i=0;i<n;i++)s.tick(1/30);};
function start(wave,event,level='normal'){
  const s=scenario('Warden',event,()=>.44,null,stages[0],level);
  s.wave=wave;s.cleared=wave;s.start();
  for(const b of s.bots)b.kit.wait=999;
  return s;
}
function activate(s){
  const d=s.dock;
  if(s.wave===2)for(const pin of [stations.pinA,stations.pinB]){
    move(s.me,pin);d.advance(1.2,true);
  }
  move(s.me,d.device);d.advance(2,true);
  assert(d.defending);
}
test('A visible rush delays collection. Then two teammates cover different lanes for both operators',()=>{
  const s=start(1),d=s.dock,[helper,...guards]=s.bots;
  const {fuelA,fuelB,tankA,tankB}=stations;
  step(s,51);
  move(s.me,fuelA);d.advance(.6,true);
  move(s.me,tankA);move(helper,fuelB);
  const z=s.mobs[0];
  Object.assign(z,{x:fuelB.x,z:fuelB.z-4,recover:100,target:helper});
  d.advance(.1,true);d.plan();
  assert.equal(d.squad.porter,helper);
  assert(d.squad.clearing);
  assert.equal(d.guard(helper),undefined);
  assert(!d.cans[1].owner);
  s.hit(z,s.me,5000);
  s.time+=.7;d.advance(.1,true);d.plan();
  assert.equal(d.guard(helper),tankB);
  move(helper,tankB);
  const posts=guards.map(p=>d.guard(p));
  assert.equal(new Set(posts).size,2);
  assert(posts.some(q=>q.x<tankB.x)&&posts.some(q=>q.x>tankA.x));
  for(const q of posts)assert(s.arena.clear(q.x,q.z)&&s.arena.open(q,stations.generator));
  guards.forEach((p,i)=>move(p,posts[i]));
  s.interact=true;step(s,1);
  assert(d.filling(helper)&&d.filling(s.me));
  assert(guards.every(p=>!d.filling(p)));
  d.plan(guards[1]);assert(!d.squad.posts.has(guards[1]));
  d.plan();assert.equal(d.squad.posts.size,2);
  d.refuelBot(helper,7.5,true);d.plan();assert.equal(d.squad.posts.size,2);
});

test('The guard selects a Runner attacking a loader or a console ahead of a closer idle Walker',()=>{
  for(const wave of [1,2,3]){
    const s=start(wave),d=s.dock,[helper,guard]=s.bots;
    step(s,65);
    if(wave===1){
      move(s.me,stations.fuelA);d.advance(.6,true);
      move(helper,stations.fuelB);move(s.me,stations.tankA);s.interact=true;
    }else activate(s);
    const victim=wave===1?s.me:d.device,sign=wave===1?-1:1;
    const [runner,idle]=s.mobs;
    Object.assign(guard,{x:victim.x,z:victim.z+sign*5,fireIn:100});
    Object.assign(runner,{type:'runner',x:victim.x+.5,z:victim.z+sign*1.1,target:victim,rethink:100,recover:10});
    Object.assign(idle,{type:'walker',x:victim.x+2,z:victim.z+sign*5,target:helper,rethink:100,recover:10});
    assert(distance(guard,idle)<distance(guard,runner));
    assert(s.arena.open(guard,runner));
    s.tick(1/30);
    assert.notEqual(d.squad.porter,guard);
    assert.equal(guard.focus?.id,runner.id,'wave '+wave);
  }
});

test('An engineer uses the full three seconds and resumes the broken device without player input',()=>{
  for(const wave of [2,3]){
    const repairs=[],shots=[];
    const s=start(wave,(kind,p,q,actor)=>{
      if(kind==='spawn')p.recover=15; // isolate the uninterrupted repair duration
      if(kind==='dock'&&q==='repair')repairs.push(actor);
      if(kind==='shot')shots.push(p);
    });
    const d=s.dock,[helper]=s.bots;
    activate(s);move(helper,d.device);s.me.x+=3;
    d.damage(d.device.maxHP);
    const t=d.elapsed;
    step(s,89);
    assert.equal(d.elapsed,t);assert.equal(d.device.hp,0);
    assert.equal(d.squad.mechanic,helper);
    assert.match(dockTask(s).hint,/đang sửa/);
    assert(!shots.includes(helper));
    step(s,1);assert.equal(d.device.hp,300);
    assert.deepEqual(repairs,[helper]);
    step(s,1);assert(d.elapsed>t);
  }
});

test('A repair is interrupted by danger, transfers after a casualty and yields to the player',()=>{
  const s=start(3),d=s.dock,[a,b]=s.bots;
  activate(s);move(a,d.device);s.me.x+=3;d.damage(900);
  step(s,25);assert(d.squad.progress>.7);
  s.pools.push({x:a.x,z:a.z+.2,r:1.5,age:0,tick:1});
  step(s,1);assert.equal(d.squad.progress,0);s.pools.length=0;
  move(b,d.device);a.hp=0;a.downAt=s.time;step(s,1);
  assert.equal(d.squad.mechanic,b);
  assert(d.squad.progress>0&&d.squad.progress<.1);
  move(s.me,d.device);s.interact=true;
  a.hp=50;step(s,2);
  assert.equal(d.squad.mechanic,null);
  assert.equal(d.squad.progress,0);
  step(s,88);assert.equal(d.device.hp,1400);
});

test('Hard and Nightmare stage one admit larger packs without changing other maps or boss count',()=>{
  for(const [mode,cap,spacing] of [['normal',12,.38],['hard',14,.32],['nightmare',18,.24]]){
    const s=start(1,(kind,p)=>{if(kind==='spawn')p.recover=100;},mode);
    for(const p of s.bots)p.fireIn=999;
    step(s,30*24);
    assert.equal(s.wavePlan.spawnSpacing,spacing);
    assert.equal(s.mobs.filter(z=>z.hp).length,cap);
    assert.equal(scenario('Scout',undefined,Math.random,null,stages[1],mode).wavePlan.liveLimit,12);
    assert.equal(start(3,undefined,mode).wavePlan.groups.join('').split('b').length,2);
  }
});

test('The standalone dock trial ends after boarding and cannot award account progress',()=>{
  const s=scenario('Scout',undefined,Math.random,null,stages[0],'hard',true);
  assert(!s.destination);assert.equal(s.campaignStart,0);
  s.phase='lost';assert.equal(settleScenario(s),null);
  s.phase='won';s.cleared=4;assert.equal(settleScenario(s),null);
  assert(!s.nextStage());
});
