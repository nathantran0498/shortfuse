import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {uv} from '../src/modes/campaign/scenario-stages.js';
import {nestTask} from '../src/modes/campaign/hivemind-hud.js';

const stand=(p,q)=>Object.assign(p,{x:q.x,z:q.z});
function advance(s,time){
  for(let i=0;i<Math.round(60*time);i++)s.tick(1/60);
}
function mission(wave,{difficulty='normal',event,live=false}={}){
  const s=scenario('Scout',event,()=>.46,null,stages[3],difficulty,true);
  s.wave=s.cleared=wave;s.start();
  if(!live)for(const p of s.bots)p.kit.wait=p.fireIn=999;
  return s;
}
function encounter(options){
  const s=mission(3,options);
  advance(s,1.65);
  const d=s.nest,b=d.boss,p=s.me;
  return {s,d,b,p};
}

test('Every pair of gates can be locked, progress banks, and all calls use only the remaining gate',()=>{
  for(const open of [1,2,5]){
    const arrivals=[];
    const s=mission(0,{event:(k,z)=>{if(k==='spawn'&&z.type!=='hive')arrivals.push([z.x,z.z]);}});
    const d=s.nest;
    for(const q of d.panels.filter(q=>q.gate!==open)){
      assert(s.arena.next(s.me,q));stand(s.me,q);
      assert.equal(d.near(),q);
      d.operate(s.me,1,true);d.operate(s.me,.4,false);
      assert.equal(q.held,1);assert(!d.action);
      d.operate(s.me,1.5,true);
    }
    assert(d.done);assert.equal(d.openVent.gate,open);
    assert(!d.near());assert(!d.orderBot());
    s.phase='shop';s.cleared=s.wave=3;s.start();
    assert.equal(s.nest.openVent.gate,open);
    advance(s,7.5);
    // The spawn solver separates successive arrivals by up to a body radius.
    const [x,z]=stages[3].gates[open];
    assert.equal(arrivals.length,5);
    for(const [u,v] of arrivals)assert(Math.hypot(u-x,v-z)<1);
  }
});

test('Bot follows the selected switch without deciding the second gate for a living player',()=>{
  const s=mission(0,{live:true}),d=s.nest;
  stand(s.me,d.panels[2]);assert(d.orderBot());
  stand(s.me,{x:0,z:3});
  for(let i=0;i<540;i++){
    for(const z of s.mobs)if(z.hp)s.hit(z,s.me,10000);
    s.tick(1/30);
  }
  assert.deepEqual([...d.sealed],[5]);assert(!d.order);
});

test('Cleave checks the cable against the locked swing, and the dropped blade works after a carrier falls',()=>{
  const s=mission(1),d=s.nest;
  advance(s,5.9);
  const b=s.mobs.find(z=>z.type==='butcher');
  const [a,c]=d.wires;
  stand(b,{x:a.x,z:a.z-2});
  stand(s.me,{x:a.x,z:a.z+.58});
  Object.assign(b,{action:null,recover:0,special:0,target:s.me,rethink:99});
  advance(s,.08);assert.equal(b.action.name,'Cleave');assert(a.targeted&&!c.targeted);
  s.me.x+=4;
  advance(s,1.35);assert(a.cut&&!c.cut);
  s.hit(b,s.me,100000);assert(d.axe);
  stand(s.me,d.axe);d.advance(.01,false);assert.equal(d.carrier,s.me);
  stand(s.me,c);d.advance(1.1,true);assert.equal(c.held,1.1);
  s.me.hp=0;d.interrupt(s.me);assert(d.axe);
  const bot=s.bots[0];stand(bot,d.axe);d.advance(.01,false);assert.equal(d.carrier,bot);
  d.plan();stand(bot,c);assert(d.operate(bot,1.9,true));
  assert(d.done&&!d.axe&&!d.carrier);
});

test('Solo fallback when Butcher dies with both strands intact',()=>{
  const s=mission(1),d=s.nest;
  advance(s,5.9);const b=s.mobs.find(z=>z.type==='butcher');
  s.hit(b,s.me,100000);assert(d.axe);
  for(const p of s.bots)p.hp=0;
  stand(s.me,d.axe);d.advance(.01,false);
  for(const q of d.wires){
    stand(s.me,q);d.advance(2.95,true);assert(!q.cut);d.advance(.05,true);assert(q.cut);
  }
  assert(d.done);
});

test('HIVEMIND can repeat a pad and exposes only the next unbroken lock on its side',()=>{
  const s=mission(2),d=s.nest;
  s.me.guard=30;
  stand(s.me,uv.pads[0]);advance(s,.85);
  d.shoot(d.lock,100,s.me);
  const next=d.towers[0].locks[1];
  assert.equal(d.lock,next);
  advance(s,8);assert.equal(d.lock,null);
  d.shoot(next,100,s.me);assert.equal(next.hp,90);
  advance(s,3.5);assert.equal(s.uv.index,0);
  assert.equal(d.lock,null);assert(s.uv.progress<1e-8);
  stand(s.me,uv.pads[0]);advance(s,.85);
  assert.equal(d.lock,next);
  assert.match(nestTask(s).hint,/A2/);
});

test('UV protection and ordered locks persist even if Alpha falls before the second pulse',()=>{
  const s=mission(2),d=s.nest;
  s.bots.forEach(p=>{p.hp=0;});
  s.me.guard=30;
  advance(s,7.2);
  const alpha=s.mobs.find(z=>z.type==='alpha');
  s.hit(alpha,s.me,100000);assert(alpha.hp);
  stand(s.me,uv.pads[0]);advance(s,.85);
  assert.equal(s.uv.active,8);assert.equal(d.lock,d.towers[0].locks[0]);
  s.hit(alpha,s.me,100000);assert(d.alphaKilled);
  d.shoot(d.towers[0].locks[1],500,s.me);assert.equal(d.towers[0].charge,0);
  d.shoot(d.lock,90,s.me);d.shoot(d.lock,90,s.me);assert(!d.done);
  advance(s,8);
  assert.equal(s.uv.active,0);assert(Math.abs(s.uv.cooldown-3.5)<1e-8);
  assert.deepEqual(d.markers(),[]);assert.equal(s.uv.helper,null);
  advance(s,3.5);
  assert.equal(s.uv.index,1);assert.equal(d.markers()[0].label,'Máy UV B');
  stand(s.me,uv.pads[1]);advance(s,.85);assert.equal(d.lock,d.towers[1].locks[0]);
  d.shoot(d.lock,90,s.me);d.shoot(d.lock,90,s.me);assert(d.proof>0&&!d.done);
  d.advance(1.3,false);assert(d.done);
});

test('Call cut-off measures actual core damage only, once per threshold and scaled by difficulty',()=>{
  for(const [difficulty,hp] of [['normal',22000],['hard',27500],['nightmare',38500]]){
    let cancelled=0;
    const {s,b,p}=encounter({difficulty,event:k=>{if(k==='silenced')cancelled++;}});
    assert.equal(b.maxHP,hp);
    advance(s,1.85);assert.equal(b.action.name,'HiveCall');
    s.hit(b,p,1200);assert.equal(b.action.damage,undefined);
    const goal=Math.ceil(.02*hp);
    s.hit(b,p,(goal-1)/2.64,'core');assert.equal(b.action.damage,goal-1);
    s.hit(b,p,1,'core');assert(!b.action);
    advance(s,2);assert.equal(s.remaining,1);assert.equal(cancelled,1);
  }
});

test('A last survivor faces half a brood, rounded up',()=>{
  const {s}=encounter();
  for(const p of s.bots)p.hp=0;
  advance(s,3.2);assert.equal(s.remaining,4);
});

test('Both pylons stop a real charge from either side and cancel enraged follow-up. Cooldowns are independent',()=>{
  for(const side of [-1,1])for(const dir of [-1,1]){
    const {s,d,b,p}=encounter();
    const tower=d.towers[side===1?1:0];
    for(const bot of s.bots)if(dir===1)bot.hp=0;
    stand(p,{x:tower.x,z:tower.z+dir*3.3});
    stand(b,{x:tower.x,z:tower.z+dir*11.5});
    Object.assign(b,{target:p,rethink:99,phase:3,enraged:true,combo:true,action:null,recover:0,special:0,callAt:0});
    s.tick(1/60);assert.equal(b.action.name,'Charge');assert.equal(b.action.tower?.sign,tower.sign);
    p.x+=4;
    advance(s,.75);
    assert(!b.action&&!b.combo);assert(b.coreOpen>3.9&&b.kit.stun>=2.9);
    assert.equal(tower.timer,dir===1?18:25);assert.equal(d.towers[side===1?0:1].timer,0);
    const a={sx:tower.x,sz:tower.z+dir*11.5,yaw:dir===1?Math.PI:0,length:8.2};
    d.extend(a);assert(!a.tower);
  }
});

test('Parasite bands warn for 1.8 seconds, allow escape and never trigger Quake inside that warning',()=>{
  const {s,d,b,p}=encounter();
  Object.assign(b,{action:null,recover:0,phase:2,callAt:0,special:5,target:p,rethink:99,x:0,z:-5});
  advance(s,1.85);assert(d.storm&&d.danger(p));assert(nestTask(s).danger);
  const escape=d.avoid(p);assert(escape&&!d.danger(escape));
  const start=p.hp;
  b.special=0;b.z=p.z-5.8;b.speed=0;
  advance(s,1.55);assert.equal(p.hp,start);assert.notEqual(b.action?.name,'Quake');
  stand(p,escape);advance(s,.24);
  assert(d.burst&&!d.storm);assert.equal(p.hp,start);
});

test('A second simultaneous lock does not cancel the first radio order',()=>{
  const s=mission(0),d=s.nest;
  const [left,right]=d.panels;
  stand(s.me,left);assert(d.orderBot());d.plan();
  const worker=d.worker;
  stand(worker,left);d.operate(worker,1,true);
  stand(s.me,right);d.operate(s.me,2.5,true);
  assert.equal(d.order,left);assert.equal(left.held,1);
  d.plan();assert.equal(worker,d.worker);
  assert.equal(nestTask(s).bar,.4);
  d.operate(worker,1.5,true);assert(d.done);assert.equal(d.openVent.gate,5);
});

test('At low health the second charge selects its own lane and bands hurt only those still inside',()=>{
  const {s,d,b,p}=encounter();
  Object.assign(b,{action:null,recover:0,phase:3,enraged:true,callAt:0,special:0,target:p,rethink:99,x:0,z:-7});
  advance(s,.05);const first=b.action;assert.equal(first.name,'Charge');
  p.x=4;
  advance(s,1.52);assert.equal(b.action?.name,'Charge');assert.notEqual(b.action.yaw,first.yaw);
  b.action=null;b.recover=0;b.special=99;b.speed=0;b.z=-11;b.x=0;
  advance(s,.34);assert(d.storm&&d.danger(p));
  const hp=p.hp;advance(s,1.79);assert(d.burst&&p.hp<hp);
});
