import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {agentCards,awardCard} from '../src/modes/campaign/scenario-cards.js';
import {trait} from '../src/modes/campaign/scenario-kit.js';
import {campaignSnapshot} from '../src/modes/campaign/scenario-checkpoint.js';
import {stamp,validCheckpoint} from '../src/core/checkpoint.js';
import {guns,magazineSize} from '../src/weapons/loadout.js';
import {fireGun,reload} from '../src/weapons/inventory.js';
import {chamberTime} from '../src/agents/hand-motion.js';
import {agents} from '../src/agents/agents.js';

function grant(p,...ids){
  for(const id of ids)awardCard(p,agentCards(p.hero).find(c=>c.id===id),Math.random);
}
function dummy(s,x=1,hp=500,type='walker'){
  const z={type,x:s.me.x+x,z:s.me.z,hp,height:0,yaw:0,kit:{}};
  s.mobs.push(z);
  return z;
}
function advance(s,dt){s.time+=dt;s.perks.advance(dt);}

test('Drone Khai Hoả picks the nearest visible enemy and cannot shoot through cover or inactive UV',()=>{
  const s=scenario(),p=s.me;grant(p,trait.gunner);s.start();p.upgrades.damage=5;
  const a=dummy(s,3.5),b=dummy(s,2,4),c=dummy(s,3.51),d=dummy(s,1,30,'stalker'),e=dummy(s,.5);
  s.arena.open=(_,q)=>q!==e;
  advance(s,.01);assert.equal(b.hp,2);
  advance(s,.31);assert.equal(b.hp,2);
  advance(s,.01);assert.equal(b.hp,0);assert.equal(p.kills,1);
  advance(s,.33);assert.equal(a.hp,498);
  advance(s,.66);assert.equal(a.hp,494);
  assert.deepEqual([c.hp,d.hp,e.hp,p.damage],[500,30,500,10]);
  p.hp=0;advance(s,1);assert.equal(a.hp,494);
});
test('Drone Trợ Thủ runs without waiting for injuries, exactly ten pulses then 45s cooldown, no resurrection',()=>{
  const s=scenario(),[p,a,b,c]=s.party;grant(p,trait.medic);s.start();
  advance(s,.5);assert(!p.perk.mending);
  for(const [q,x] of [[a,3.5],[b,3.501],[c,1]])Object.assign(q,{x:p.x+x,z:p.z});
  p.hp=a.hp=b.hp=60;c.hp=0;
  for(let i=0;i<270;i++)advance(s,1/60);
  assert.deepEqual(s.party.map(q=>q.hp),[78,78,60,0]);
  assert.equal(p.medicCycle,5);assert.equal(a.perk.mending.amount,2);
  s.perks.reset();advance(s,44.999);
  assert.equal(p.hp,78);
  advance(s,.5);assert.equal(p.hp,78);
  advance(s,.001);assert.equal(p.hp,80);
  a.hp=99;advance(s,.5);assert.equal(a.hp,100);assert.equal(a.perk.mending.amount,1);
  p.hp=0;a.hp=60;advance(s,.5);assert.equal(a.hp,60);
});
test('Upgraded grenades carry two, explode on landing and use the extended boundary for damage and VFX',()=>{
  const events=[];
  const s=scenario('Warden',(kind,g,owner,r)=>{
    if(kind==='landGrenade'){
      for(const [i,z] of s.mobs.entries())Object.assign(z,{x:g.x+[0,4.5,-4.501][i],z:g.z});
      events.push([kind,s.time]);
    }
    if(kind==='detonate')events.push([kind,s.time,r]);
  },()=>.48);
  grant(s.me,trait.demolition);assert.equal(s.limit('grenade'),2);
  assert(s.buy('grenade'));assert(s.buy('grenade'));assert(!s.buy('grenade'));
  assert(s.refund('grenade'));assert(s.buy('grenade'));
  s.start();for(const p of s.bots)p.fireIn=p.kit.wait=999;
  for(let i=0;i<294;i++)s.tick(1/120);
  const victims=s.mobs.slice(0,3);
  for(const z of victims)Object.assign(z,{hp:500,recover:60,action:null});
  assert(s.use('grenade',0,-.2));
  for(let i=0;i<240&&s.grenades.length;i++)s.tick(1/120);
  assert.deepEqual(events,[['landGrenade',s.time],['detonate',s.time,4.5]]);
  assert.deepEqual(victims.map(z=>z.hp),[275,275,500]);assert.equal(s.me.grenade,1);
});
test('Only a melee killing blow heals, with both knife and heavy base damage amplified',()=>{
  const s=scenario(),p=s.me;grant(p,trait.assassin);s.start();p.hp=93;
  const z=dummy(s,1,180);
  s.melee(z,p,50);assert.equal(z.hp,105);assert.equal(p.hp,93);
  s.melee(z,p,75);s.melee(z,p,75);assert.equal(p.hp,98);
  s.hit(dummy(s,1,1),p,500);assert.equal(p.hp,98);
  s.melee(dummy(s,1,1),p,50);assert.equal(p.hp,100);
});
test('Băng Đạn Ma uses 15% chance, current gun and upgraded size, and never overfills',()=>{
  let roll=.15;
  const s=scenario('Scout',()=>{},()=>roll),p=s.me;
  grant(p,trait.ghost);s.start();assert.equal(p.upgrades.magazine,1);
  p.motion={slot:2};const item=p.guns[2],capacity=magazineSize(p,guns[item.id]);
  item.ammo=0;p.guns[1].ammo=5;
  const kill=()=>s.hit(dummy(s,1,1),p,5);
  kill();assert.equal(item.ammo,0);
  roll=.1499;kill();assert.equal(item.ammo,Math.ceil(capacity*.2));assert.equal(p.guns[1].ammo,5);
  item.ammo=capacity-1;kill();assert.equal(item.ammo,capacity);
});
test('Unlimited sidearm bypasses reload and deals 60% damage. The primary is unchanged',()=>{
  const s=scenario(),p=s.me;grant(p,trait.frenzy);s.start();
  const plays=[];p.motion={slot:2,play:n=>plays.push(n)};
  const item=p.guns[2],z=dummy(s);item.ammo=1;
  for(let i=0;i<25;i++){p.cooldown=0;assert(fireGun(p));}
  reload(p);assert.equal(item.ammo,1);assert(!plays.includes('Reload'));
  s.bullet(z,p,50);assert.equal(z.hp,470);
  p.motion.slot=1;p.cooldown=0;const prior=p.guns[1].ammo;
  assert(fireGun(p));assert.equal(p.guns[1].ammo,prior-1);
  s.bullet(z,p,50);assert.equal(z.hp,420);
});
test('Ma Lực Linh Động chooses only one cooling key below 10%, X returns all queued charges immediately',()=>{
  let roll=.1;
  const s=scenario('Bruma',()=>{},()=>roll),p=s.me;grant(p,trait.magic);s.start();
  const k=p.kit;Object.assign(k,{Q:0,C:0,E:0,refills:{Q:[.4],C:[7],E:[5,6]}});
  s.hit(dummy(s,1,1),p,10);assert.equal(k.Q,0);
  roll=.099;s.hit(dummy(s,1,1),p,10);assert.equal(k.Q,1);assert.deepEqual(k.refills,{Q:[],C:[7],E:[5,6]});
  s.perks.signal('spend',{owner:p,key:'X',kind:'cyclone'});
  for(const key of ['Q','C','E']){assert.equal(k[key],agents[p.hero][key].max);assert.deepEqual(k.refills[key],[]);}
});
test('Checkpoint preserves personal card IDs, grenade capacity and medical cycle without a second free level',()=>{
  const s=scenario();s.runId=crypto.randomUUID();
  const ids=[trait.ghost,trait.medic,trait.demolition,trait.magic];
  for(const p of s.party){p.name=p.hero;grant(p,ids[p.slot]);p.seenCards.add(ids[p.slot]);}
  s.start();advance(s,7);s.party[2].grenade=2;
  const c=stamp(campaignSnapshot(s));
  assert(validCheckpoint(c));assert(!JSON.stringify(c).includes('mending'));
  const next=scenario(s.me.hero,()=>{},()=>.5,s.party.map(p=>p.hero),stages[0],'normal',false,c);
  next.start();
  assert.equal(next.me.upgrades.magazine,1);assert.equal(next.bots[0].medicCycle,7);
  assert.equal(next.bots[1].grenade,2);assert.equal(next.bots[2].cards[0].id,trait.magic);
  c.party[0].grenade=2;assert(!validCheckpoint(c));
});
test('Bots finish close enemies with a slash or switch to an unlimited sidearm while under pressure',()=>{
  for(const id of [trait.assassin,trait.frenzy]){
    const events=[];
    const s=scenario('Scout',(kind,q)=>{
      if(q===p&&['slash','shot','reload'].includes(kind))events.push([kind,q.botSlot]);
    },()=>.41);
    const p=s.bots[0];grant(p,id);s.start();
    for(const q of s.bots){q.kit.wait=q.fireIn=999;q.grenade=0;}
    for(let i=0;i<195;i++)s.tick(.01);
    const z=s.mobs[0],close=id===trait.assassin;
    Object.assign(p,{x:0,z:-3,yaw:Math.PI,fireIn:0,focus:z,hp:80});
    Object.assign(z,{x:0,z:close?-4.1:-9,hp:close?74:500,action:null,recover:80});
    if(!close)p.guns[1].ammo=0;
    const reserve=p.guns[2].ammo;
    for(let i=0;i<40;i++)s.tick(.01);
    if(close){
      assert.deepEqual(events,[['slash',3]]);assert.equal(p.hp,85);assert.equal(p.kills,1);
    }else{
      assert.equal(p.botSlot,2);
      assert.deepEqual(events,[]);
      for(let i=40;i<=Math.ceil(chamberTime.Draw/.01);i++)s.tick(.01);
      assert.deepEqual(events,[['shot',2]]);assert.equal(p.guns[2].ammo,reserve);
      assert.equal(p.damage,Math.round(guns[p.guns[2].id].damage.body*.6));
    }
  }
});
