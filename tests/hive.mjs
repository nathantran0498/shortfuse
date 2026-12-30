import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {attacks,hivePhases,uv} from '../src/modes/campaign/scenario-stages.js';
import {threatened} from '../src/modes/campaign/scenario-hunters.js';
import {jump,advanceJump} from '../src/core/movement.js';

const core=stages[3],broods=hivePhases.map(p=>p.guards);
const sim=event=>scenario('Warden',event,()=>.46,null,core);
function step(s,secs){
  for(let n=0;n<Math.round(60*secs);n++)s.tick(1/60);
}
function last(){
  const events=[];
  const s=sim((kind,p)=>{
    if(kind==='spawn'&&p.type!=='hive')p.recover=50;
    if(kind==='act')events.push(p.action.name);
    else events.push(kind);
  });
  s.wave=s.cleared=3;s.start();
  for(const p of s.bots){
    p.kit.wait=p.fireIn=999;
    p.x=10+2*p.slot;p.z=10;
  }
  step(s,1.7);
  return {s,b:s.mobs[0],p:s.me,events};
}
function duel(distance){
  const o=last(),{s,b,p}=o;
  Object.assign(b,{action:null,recover:0,target:p,rethink:99,phase:1,x:0,z:p.z-distance});
  s.tick(1/60);return o;
}

test('HIVEMIND paths, defensive cover, UV pads, ceiling and weapon mounts are accessible',()=>{
  const s=sim();
  for(const [x,z] of core.gates){
    assert(s.arena.clear(x,z));
    for(const p of [...s.party,...uv.pads])assert(s.arena.next({x,z},p));
  }
  for(const [x,z] of core.layout.walls)assert(!s.arena.clear(x,z));
  assert(s.arena.open({x:0,z:-22},{x:0,z:22},.7));
  assert(!s.arena.open({x:12,z:2},{x:0,z:2}));
  assert.equal(s.arena.ceiling(0,0),11.2);
  assert.deepEqual(core.waves.map(w=>w.total),[48,50,52,1]);
  assert.equal(core.waves.at(-1).maxAdds,18);
  assert.equal(core.models.filter(m=>m==='stalker').length,1);
  s.wave=2;s.start();assert(s.uv);
  assert(!s.skills.preview(s.me,'interceptor',0,1.45).valid);
  for(const pad of uv.pads){
    Object.assign(s.me,pad);assert.equal(s.arena.ceiling(pad.x,pad.z),7.6);
    const pr=s.skills.preview(s.me,'interceptor',0,1.45);
    assert(pr.valid);assert.equal(pr.at.y,7.6);assert.equal(pr.at.normal.y,-1);
  }
});

test('Practice grants rank 3 upgrades, capped at five. Refunds never cash out pre-granted levels',()=>{
  const s=sim();assert.equal(s.cash,9000);assert.equal(s.me.maxHP,190);
  for(const [id,price] of [['health',3750],['damage',5250]]){
    assert.equal(s[id],3);assert(!s.refund(id));assert(s.buy(id));assert.equal(s.price(id),price);
    assert(s.buy(id));assert(!s.buy(id));assert.equal(s.refundPrice(id),price);
    assert(s.refund(id));assert(s.refund(id));assert(!s.refund(id));
  }
  assert.equal(s.limit('grenade'),1);assert.equal(s.cash,9000);assert(!s.destination);
});

test('The Hive rises once and queues three bounded calls at their authored frames',()=>{
  const {s,b,events}=last();assert.equal(b.action.name,'Rise');assert(!s.uv);
  step(s,1.75);assert.equal(b.action.name,'HiveCall');assert.equal(s.remaining,1);
  step(s,1);assert.equal(s.remaining,1);step(s,.25);
  assert.equal(s.remaining,1+broods[0].length);
  for(const [index,ratio] of [[1,.65],[2,.3]]){
    b.hp=b.maxHP*ratio;
    step(s,1.61);assert(b.callAt>s.clock);
    for(let i=0;i<180&&events.filter(e=>e==='brood').length<=index;i++)s.tick(1/60);
    assert.equal(b.phase,index+1);
    assert.equal(s.remaining,1+broods.slice(0,index+1).join('').length);
  }
  assert(b.enraged);assert.equal(events.filter(e=>e==='HiveCall').length,3);
  step(s,5);assert.equal(events.filter(e=>e==='brood').length,3);
  assert(s.mobs.length<=12);
});

test('An interrupted call does not queue an invisible wave or retry the same threshold',()=>{
  const {s,b,events}=last();step(s,2);
  assert.equal(b.action.name,'HiveCall');b.kit.suppressed=2;
  step(s,4);assert.equal(s.remaining,1);assert(events.includes('silenced'));
  assert.equal(events.filter(e=>e==='HiveCall').length,1);
  b.hp=b.maxHP*.65;step(s,3.8);assert.equal(b.phase,2);assert(s.remaining>1);
});

test('Charge commits to one lane. Sidesteps avoid the blow and cover blocks a new charge',()=>{
  const {s,b,p}=duel(11);assert.equal(b.action.name,'Charge');
  const a=b.action;assert(threatened(a,p));
  step(s,.7);assert.equal(p.hp,190);step(s,.06);assert.equal(p.hp,135);
  assert(b.coreOpen>2);assert(a.fired);step(s,.32);assert.equal(p.hp,135);
  const q=duel(10);q.p.x=2.4;assert(!threatened(q.b.action,q.p));step(q.s,.84);assert.equal(q.p.hp,190);
  const wall=duel(10);
  Object.assign(wall.b,{action:null,x:10,z:2,special:0});wall.p.z=2;
  step(wall.s,.05);assert.notEqual(wall.b.action?.name,'Charge');
});

test('Quake is one grounded hit. Jumping, cover or stunning the boss prevents damage',()=>{
  const {s,b,p}=duel(5);assert.equal(b.action.name,'Quake');
  step(s,1.22);assert.equal(p.hp,190);step(s,.06);assert.equal(p.hp,132);assert(b.coreOpen>2);
  const q=duel(5);step(q.s,.94);jump(q.p);
  for(let n=0;n<24;n++){advanceJump(q.p,1/60);q.s.tick(1/60);}
  assert(q.p.height>.62);assert.equal(q.p.hp,190);
  const cover=duel(5);cover.p.x=8.1;cover.p.z=2;step(cover.s,1.31);assert.equal(cover.p.hp,190);
  const stun=duel(5);stun.b.kit.stun=2;step(stun.s,1.28);
  assert.equal(stun.p.hp,190);assert(!stun.b.action);assert.equal(stun.b.coreOpen,0);
  const bot=duel(5);Object.assign(bot.s.bots[0],{x:1,z:1});
  step(bot.s,attacks.Quake.impact+.1);assert(bot.s.bots[0].height>.62);
});

test('Chest multiplier stacks once with upgrades. The collapse cancels adds and awards no shop cash',()=>{
  const {s,b,p,events}=last();step(s,5);assert(s.mobs.length>1);
  const start=b.hp;s.hit(b,p,100,'core');assert.equal(start-b.hp,264);
  b.coreOpen=1;s.hit(b,p,100,'core');assert.equal(start-b.hp,664);
  const cash=s.cash;s.hit(b,p,50000);s.hit(b,p,50000);
  assert(s.collapse);assert.equal(s.kills,1);assert.equal(p.kills,1);assert.equal(s.cash,cash);
  assert(!s.remaining);assert(s.mobs.every(z=>!z.hp));assert(!s.use('grenade'));
  step(s,1.64);assert.equal(s.phase,'wave');
  step(s,.2);assert(s.intermission>4.9);assert.equal(s.phase,'wave');
  assert.equal(s.extractionTime,8);step(s,6.3);assert.equal(s.phase,'won');assert.equal(s.cleared,4);assert(!s.nextStage());
  assert(!s.mobs.length&&!s.skills.objects.size&&!s.collapse);
  assert.equal(events.filter(k=>k==='collapse').length,1);
  const again=sim();assert(!again.collapse&&!again.kills&&!again.wave);
});
