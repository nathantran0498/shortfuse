import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages,types} from '../src/modes/campaign/scenario-rules.js';
import {uv} from '../src/modes/campaign/scenario-stages.js';
import {concealed,threatened,scan} from '../src/modes/campaign/scenario-hunters.js';

const garden=stages[2];
const simulate=event=>scenario('Warden',event,()=>.43,null,garden);
function step(s,t){
  for(let i=0;i<Math.ceil(t*60);i++)s.tick(1/60);
}
function target(type){
  const s=simulate();s.wave=1;s.start();
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  step(s,1.62);
  const z=s.mobs[0];
  Object.assign(z,{type,hp:types[type].hp,maxHP:types[type].hp,x:0,z:-1.75,target:s.me,rethink:100,recover:0});
  return {s,z,me:s.me};
}

test('GREENHOUSE connects all eight gates to the spawn and UV pads. The glass roof catches equipment',()=>{
  const s=simulate();assert.equal(garden.gates.length,8);
  for(const [x,z] of garden.gates){
    assert(s.arena.clear(x,z));
    for(const p of [...s.party,...uv.pads])assert(s.arena.next({x,z},p));
  }
  for(const p of uv.pads){
    assert(s.arena.clear(p.x,p.z));
    for(let n=0;n<32;n++){
      const a=n*Math.PI/16;
      assert(s.arena.clear(p.x+uv.radius*Math.cos(a),p.z+uv.radius*Math.sin(a)));
    }
  }
  for(const [x,z] of garden.layout.walls)assert(!s.arena.clear(x,z));
  assert.equal(s.arena.ceiling(0,0),8.2);
  assert(s.arena.open({x:0,z:-21},{x:0,z:21}));
  s.start();assert(s.uv);assert(s.garden.tutorial);
  const pr=s.skills.preview(s.me,'interceptor',0,1.4);
  assert(pr.valid);assert.equal(pr.at.y,8.2);assert.equal(pr.at.normal.y,-1);
});

test('GREENHOUSE practice starts with two level-2 upgrades. Damage and health have five levels',()=>{
  const s=simulate();
  assert.deepEqual([s.cash,s.health,s.damage,s.me.hp],[7000,2,2,160]);
  for(const [id,value] of [['health',2000],['damage',3000]]){
    assert(!s.refund(id));assert(s.buy(id));assert.equal(s.price(id),value);
    assert(s.buy(id));assert.equal(s.limit(id),5);assert.equal(s.refundPrice(id),value);
    assert(s.refund(id));assert(s.refund(id));assert(!s.refund(id));
  }
  assert.deepEqual([s.cash,s.me.maxHP],[7000,160]);
  assert(s.buy('med'));assert(s.buy('med'));assert(!s.buy('med'));
  assert(s.buy('grenade'));assert(!s.buy('grenade'));
  for(const id of ['rapid','med','fire','blast'])assert.equal(s.limit(id),3);
});

test('Leap leaves the floor, locks one point and can miss or be interrupted',()=>{
  const {s,z,me}=target('leap');step(s,.62);
  assert.equal(z.action.name,'Leap');assert(z.height>1);assert(threatened(z.action,me));
  step(s,.34);assert.equal(me.hp,160);
  step(s,.08);assert.equal(me.hp,131);assert.equal(z.height,0);
  const dodge=target('leap');step(dodge.s,.5);dodge.me.x=3;
  assert(!threatened(dodge.z.action,dodge.me));step(dodge.s,.55);assert.equal(dodge.me.hp,160);
  const stun=target('leap');step(stun.s,.6);stun.z.kit.stun=1;step(stun.s,.5);
  assert(!stun.z.action);assert.equal(stun.z.height,0);assert.equal(stun.me.hp,160);
});

test('Cloaked Stalker stays intangible at close range, through damage, reveal and wind-up',()=>{
  const {s,z,me}=target('stalker');
  assert(concealed(z,me));assert(concealed(z,{x:0,z:2}));
  z.kit.reveal=1;assert(concealed(z,me));z.kit.reveal=0;
  s.hit(z,me,3);assert.equal(z.hp,z.maxHP);assert(concealed(z,me));
  s.tick(1/60);assert.equal(z.action.name,'Ambush');assert(concealed(z,me));
  assert(threatened(z.action,me));me.x=2.5;assert(!threatened(z.action,me));
  step(s,.8);assert.equal(me.hp,160);
  const hit=target('stalker');step(hit.s,.68);assert.equal(hit.me.hp,160);
  step(hit.s,.08);assert.equal(hit.me.hp,134);
});

test('Alpha attacks twice at half health and does not chain indefinitely',()=>{
  const {s,z,me}=target('alpha');z.hp=z.maxHP/2;
  step(s,.23);assert(z.enraged);assert.equal(z.action.name,'Ambush');
  me.x=2.5;step(s,1);assert(z.combo);assert.equal(z.action.name,'Ambush');
  assert.equal(z.action.x,2.5);step(s,.94);
  assert.equal(me.hp,114);assert(!z.combo);assert(z.special>1.8);
});

test('UV capture needs uninterrupted contact. Reinforcements are revealed for the remaining pulse',()=>{
  let pulses=0;
  const s=simulate((kind,z)=>{if(kind==='scan')pulses++;if(kind==='spawn')z.recover=99;});
  s.wave=1;s.start();
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  const {me}=s;
  assert.equal(s.uv.index,1);
  Object.assign(me,uv.pads[1]);step(s,.5);assert(s.uv.progress>.48);
  me.x=0;s.tick(1/60);assert.equal(s.uv.progress,0);
  Object.assign(me,uv.pads[1]);step(s,.8);assert(!s.uv.active);
  step(s,.1);assert(s.uv.active>7.9);assert.equal(s.uv.index,1);assert.equal(pulses,1);
  step(s,1);const z=s.mobs[0];assert.equal(z.type,'stalker');assert(z.kit.reveal>4.8);
  assert(!concealed(z,me));step(s,7.2);assert(!s.uv.active);assert(concealed(z,me));
  assert(s.uv.cooldown>3.2);step(s,3.5);assert.equal(s.uv.cooldown,0);assert.equal(s.uv.index,0);
  Object.assign(me,uv.pads[0]);step(s,.9);assert.equal(pulses,2);
  for(const p of s.party)p.hp=0;s.tick(1/60);assert.equal(s.phase,'lost');assert(!s.uv);
});

test('Bot can reach and operate a UV switch without help',()=>{
  const s=simulate((kind,z)=>{if(kind==='spawn')z.recover=99;});
  s.wave=1;s.start();
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  step(s,2);assert(s.bots.includes(s.uv.helper));
  step(s,5);assert(s.uv.active>0);assert.equal(s.uv.index,1);
});

test('GREENHOUSE picks one pad only after 8 s on and 3.5 s off, including repeat picks',()=>{
  const s=simulate();s.wave=1;s.start();
  const rolls=[.76,.23],requests=[];
  const advance=dt=>scan(s,dt,(kind,text)=>{if(kind==='garden')requests.push(text);},()=>rolls.shift());
  const u=s.uv;
  for(const [i,next] of [1,0].entries()){
    Object.assign(s.me,uv.pads[1]);
    advance(.85);assert.equal(u.active,8);
    advance(7.99);assert(u.active>0);
    advance(.01);assert.equal(u.active,0);assert(Math.abs(u.cooldown-3.5)<1e-8);
    advance(3.49);assert.equal(rolls.length,2-i);
    assert.equal(u.helper,null);assert.equal(u.progress,0);assert.deepEqual(s.garden.markers(),[]);
    advance(.01);assert.equal(u.cooldown,0);assert.equal(u.index,next);
    assert.equal(rolls.length,1-i);assert.equal(requests.length,i+1);
    assert.match(requests[i],next?/UV B/:/UV A/);
    assert.deepEqual(s.garden.markers().map(m=>m.id),['uv'+next]);
    assert(u.progress<1e-8);
  }
  advance(1);assert.equal(u.progress,0);assert.equal(u.active,0);
});
