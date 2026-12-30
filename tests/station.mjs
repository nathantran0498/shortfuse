import {operateDock} from './dock-driver.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenario,stages,types} from '../src/modes/campaign/scenario-rules.js';
import {tracks,attacks} from '../src/modes/campaign/scenario-stages.js';
import {synthesize} from '../src/audio/weapon-audio.js';
import {effectFraction} from '../src/effects/status-effects.js';

const [port,station]=stages;
const simulate=(hero='Warden',event,stage=station)=>scenario(hero,event,()=>.43,null,stage);
function step(s,t){
  for(let i=0;i<Math.ceil(t*60);i++)s.tick(1/60);
}
function fight(type='bloater'){
  const s=simulate();s.start();
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  step(s,1.62);
  const z=s.mobs[0];
  Object.assign(z,{type,hp:types[type].hp,maxHP:types[type].hp,x:0,z:1.6,target:s.me,rethink:100,recover:0});
  s.tick(1/60);
  return {s,z,me:s.me};
}
function clearStage(s){
  for(let i=0;i<4;i++){
    assert(s.start());assert(!s.nextStage());
    while(s.phase==='wave'&&s.clock<70){
      operateDock(s);
      for(const z of s.mobs)if(z.hp)s.hit(z,s.bots[0],10000);
      s.tick(1/30);
    }
    assert.equal(s.phase,i===3?'won':'shop');
    assert.equal(s.rail,null);assert.equal(s.uv,null);assert(!s.skills.objects.size);
    assert.equal(s.remaining,0);assert(!s.mobs.length);
  }
}

test('STATION paths from all train doors and collision on ceiling, cars and pillars',()=>{
  const s=simulate();
  assert.equal(station.gates.length,6);
  for(const [x,z] of station.gates){
    assert(s.arena.clear(x,z));
    for(const p of s.party)assert(s.arena.next({x,z},p));
  }
  for(const [x,z] of station.layout.walls)assert(!s.arena.clear(x,z));
  assert.equal(s.arena.ceiling(0,0),6.4);
  assert(!s.arena.open({x:4,z:5},{x:8,z:5}));
  assert(s.arena.open({x:0,z:-23},{x:0,z:23}));
  s.start();
  const pr=s.skills.preview(s.me,'interceptor',0,1.3);
  assert(pr.valid);assert.equal(pr.at.y,6.4);assert.equal(pr.at.normal.y,-1);
  assert(s.skills.cast(s.me,'Q',0,1.3));
});
test('Sixteen waves share an inventory, loadout, agents, scores and X, but no map or purchase receipts',()=>{
  let spawned=0;
  const seen=new Set(),s=simulate('Bruma',(kind,z)=>{if(kind==='spawn'){spawned++;seen.add(z.type);}},port);
  const before=s.arena,team=[...s.party],kit=s.skills;
  assert(!s.nextStage());
  s.me.cash=8500;
  for(const id of ['damage','health','ak','deagle','med','grenade','rapid','heavy'])assert(s.buy(id));
  clearStage(s);
  assert.equal(s.kills,spawned);assert.equal(s.stage,port);
  const cash=s.cash,t=s.time;
  const beforeRevive=s.bots[0].maxHP;
  s.me.kit.X=4;s.me.hp=45;s.bots[0].hp=0;
  assert(s.nextStage());assert(!s.nextStage());
  assert.equal(s.stage,station);assert.equal(s.phase,'shop');assert.equal(s.wave,0);assert.equal(s.cleared,0);
  assert.equal(s.time,t);assert.equal(s.cash,cash+1500);assert.equal(s.me.kit.X,6);
  assert.notEqual(s.arena,before);assert.notEqual(s.skills,kit);assert.equal(s.arena.ceiling(0,0),6.4);
  assert(s.party.every((p,i)=>p===team[i]&&p.hp>0&&p.hp<=p.maxHP));assert.equal(s.me.hp,45);
  assert.equal(s.bots[0].hp,Math.ceil(beforeRevive/2)+s.bots[0].maxHP-beforeRevive);
  assert.deepEqual([s.me.maxHP,s.me.armor,s.damage,s.health],[130,50,1,1]);
  assert.deepEqual([s.me.guns[1].id,s.me.guns[2].id,s.med,s.me.upgrades.rapid,s.grenade],['ak','deagle',2,1,1]);
  assert(!s.refund('health'));assert.equal(s.me.vestReceipt,null);
  assert.deepEqual(s.me.gunReceipts,{});
  clearStage(s);
  assert.equal(s.kills,spawned);assert.equal(s.party.reduce((n,p)=>n+p.kills,0)+s.railKills,spawned);
  assert.deepEqual(seen,new Set([...port.enemies,...station.enemies]));
  assert.equal(s.destination,stages[2]);
  const gateCash=s.cash;
  assert(s.nextStage());assert.equal(s.stage,stages[2]);
  assert.equal(s.cash,gateCash+2500);assert(s.party.every((p,i)=>p===team[i]&&p.hp>0&&p.hp<=p.maxHP));assert.equal(s.me.hp,45);
  assert.deepEqual([s.me.guns[1].id,s.health,s.damage,s.med,s.me.upgrades.rapid,s.grenade],['ak',1,1,2,1,1]);
  clearStage(s);
  assert.equal(s.kills,spawned);assert.equal(s.party.reduce((n,p)=>n+p.kills,0)+s.railKills,spawned);
  const earned=s.cash;
  assert.equal(s.destination,stages[3]);assert(s.nextStage());assert.equal(s.cash,earned+4000);
  assert(s.party.every((p,i)=>p===team[i]&&p.hp>0&&p.hp<=p.maxHP));assert.equal(s.me.hp,45);
  assert.deepEqual([s.me.guns[1].id,s.health,s.damage,s.med,s.me.upgrades.rapid,s.grenade],['ak',1,1,2,1,1]);
  assert.equal(s.limit('health'),5);assert.equal(s.limit('med'),3);
  clearStage(s);
  assert.equal(s.kills,spawned);assert.equal(s.party.reduce((n,p)=>n+p.kills,0)+s.railKills,spawned);
  assert.deepEqual(seen,new Set(stages.flatMap(st=>st.enemies)));
  assert(!s.destination);assert(!s.nextStage());
  const another=simulate();assert.equal(another.cash,5000);assert.equal(another.me.kit.X,3);
  assert.equal(another.me.maxHP,130);assert.equal(another.kills,0);assert.equal(another.me.guns[1].id,'mp5');
  assert.equal(simulate('Warden',undefined,port).cash,900);
});
test('Every new special has a matching animation, duration and authored impact',()=>{
  for(const [type,names] of Object.entries({hive:['HiveCall','Charge','Quake'],leap:['Leap'],stalker:['Ambush'],bloater:['Rupture'],screamer:['Shriek'],butcher:['Cleave','Roar']})){
    const b=readFileSync(new URL('../assets/models/outbreak/'+type+'.glb',import.meta.url));
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    for(const name of names){
      const clip=gltf.animations.find(c=>c.name===name);
      assert.equal(clip.extras.actionTime,attacks[name].impact);
      assert(Math.abs(gltf.accessors[clip.samplers[0].input].max[0]-attacks[name].duration)<.0001);
    }
    for(const name of ['Hit','Run','Death','Idle','AttackL',...type==='butcher'?[]:['AttackR']])
      assert(gltf.animations.some(c=>c.name===name));
  }
  for(const name of ['hiveCall','hiveImpact','hiveRush','hiveDown','hiveTremor','zShriek','zRoar','zArc','harbourIdle','boatStart','boatDrive','plunge','stationHorn','stationLatch','stationRoll','stationDoors','stationRelay','stationLift','uvScan','ambush','leapRise']){
    const data=synthesize(name,22050);
    assert(data.every(Number.isFinite)&&data.some(n=>Math.abs(n)>.02));
  }
});
test('Bloater telegraphs a disruptible burst and cannot hit through station pillars',()=>{
  const {s,z,me}=fight();assert.equal(z.action.name,'Rupture');
  step(s,.77);assert.equal(me.hp,130);
  step(s,.09);assert.equal(me.hp,98);assert(me.kit.chill>0);assert(effectFraction(me,'chill')>.85);
  const blocked=fight();
  Object.assign(blocked.z,{x:4.2,z:5});Object.assign(blocked.me,{x:7,z:5});
  step(blocked.s,.9);assert.equal(blocked.me.hp,130);assert(!blocked.me.kit.chill);
  for(const k of ['stun','disarmed','suppressed']){
    const q=fight();q.z.kit[k]=1;
    // Keep it inside the burst radius but out of melee reach during suppression.
    q.me.z=5.1;step(q.s,.94);
    assert.equal(q.me.hp,130);assert.notEqual(q.z.action?.name,'Rupture');
  }
});
test('Screamer pulse hits exposed agents and boosts nearby zombies, with shield counterplay',()=>{
  const {s,z,me}=fight('screamer');assert.equal(z.action.name,'Shriek');
  step(s,.6);
  const add=s.mobs[1];Object.assign(add,{x:2,z:1.6,recover:1});
  step(s,.27);assert(me.kit.deaf>2&&me.kit.chill>1);assert(add.rage>3.8);assert(z.rage>3.8);
  const q=fight('screamer');q.me.kit.reflect=3;
  step(q.s,1);assert(!q.me.kit.deaf&&!q.me.kit.chill&&!q.me.kit.reflect);
});
test('Butcher locks its fan before impact, roars at half health and uses its one-handed attack',()=>{
  const {s,z,me}=fight('butcher');assert.equal(z.action.name,'Cleave');
  step(s,.8);assert.equal(me.hp,130);
  step(s,.1);assert.equal(me.hp,72);
  const q=fight('butcher');Object.assign(q.me,{x:3,z:1.6});
  step(q.s,1);assert.equal(q.me.hp,130);
  z.hp=z.maxHP/2;step(s,.88);
  assert.equal(z.action.name,'Roar');step(s,1.04);assert(z.enraged&&z.rage>5);
  const f=fight('butcher');f.z.action=null;f.z.special=5;f.z.z=2.5;
  f.s.tick(1/60);assert.equal(f.z.action.name,'AttackL');
});
test('Rails warn before energizing, allow jumping, give no fake agent kill and reset on failure',()=>{
  const s=simulate('Warden',(kind,z)=>{if(kind==='spawn')z.recover=40;});
  s.wave=1;s.start();
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  step(s,6.1);assert(s.rail&&!s.rail.live);
  const {me,rail}=s;me.x=rail.x;me.z=5;
  const bot=s.bots[1];bot.x=rail.x;bot.z=1;
  step(s,2.15);assert.equal(me.hp,130);assert(Math.abs(bot.x-rail.x)>tracks.half);
  const z=s.mobs.find(z=>z.hp);
  Object.assign(z,{hp:80,x:rail.x,z:-4,recover:3});me.height=.7;
  const points=me.kit.X;
  step(s,.24);assert(rail.live);assert.equal(me.hp,130);assert.equal(z.hp,0);
  assert(s.railKills>0);assert.equal(me.kit.X,points);
  me.height=0;step(s,.49);assert.equal(me.hp,118);
  step(s,1.58);assert.equal(s.rail,null);
  for(const p of s.party)p.hp=0;
  s.tick(1/60);assert.equal(s.phase,'lost');assert(!s.nextStage());assert(!s.mobs.length);
});
