import {operateDock} from './dock-driver.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages,types} from '../src/modes/campaign/scenario-rules.js';
import {reload,advanceWeapon} from '../src/weapons/inventory.js';
import {guns,magazineSize} from '../src/weapons/loadout.js';
import {demolition} from '../src/modes/campaign/scenario-ammo.js';
import {demolitionModel} from '../src/modes/campaign/scenario-grenade.js';
import {distance} from '../src/maps/arena.js';
import {actionCode,keyLabel} from '../src/core/controls.js';
import {upgrades,shopItems,equipBots} from '../src/modes/campaign/scenario-kit.js';

function squad(event,stage=stages[0]){
  const s=scenario('Warden',event,()=>.48,null,stage);
  s.me.cash=50000;
  return s;
}
function start(s){
  assert(s.start());
  for(const p of s.bots)p.kit.wait=p.fireIn=999;
}
function step(s,n){for(let i=0;i<n;i++)s.tick(1/120);}
function enemies(s){
  step(s,294);
  for(const [j,z] of s.mobs.entries())Object.assign(z,{x:j*2,z:-4,hp:500,maxHP:500,action:null,recover:60});
  return s.mobs;
}
test('Each teammate gets the full bounty even if a different agent finishes the zombie',()=>{
  const s=squad();start(s);
  const [z]=enemies(s);
  const balances=s.party.map(p=>p.cash);
  s.hit(z,s.bots[1],500);
  s.hit(z,s.me,500);
  assert.deepEqual(s.party.map((p,i)=>p.cash-balances[i]),[10,10,10,10]);
  assert.deepEqual(Object.fromEntries(Object.entries(types).map(([id,t])=>[id,t.bounty])),{
    walker:10,runner:25,spitter:35,leap:40,bloater:50,stalker:55,screamer:60,
    brute:80,butcher:90,alpha:100,hive:0
  });
});
test('All 16 shops preserve squad supplies across waves and maps. Only new purchases can be refunded',()=>{
  const s=squad();
  const bonuses=[150,150,150,1500,200,200,200,2500,300,300,300,4000,400,400,400,0];
  const bounties=[215,440,550,720,785,920,1150,1035,935,1235,1440,1185,1110,1315,1415,0];
  assert(s.buy('med'));assert(s.buy('med'));assert(!s.buy('med'));
  for(const p of s.bots)Object.assign(p,{med:3,grenade:1});
  for(let i=0;i<16;i++){
    assert.equal(s.med,3-Math.floor(i/4));
    const carried=i>0&&i%4!==2;
    assert.equal(s.grenade,Number(carried));
    assert.equal(s.count('grenade'),s.grenade);
    assert(!s.refund('grenade'));
    if(i)assert(!s.refund('med'));
    for(const p of s.bots)assert.deepEqual([p.med,p.grenade],[3,1]);
    const before=s.cash;
    if(i===4){
      assert.equal(s.med,2);
      assert(s.buy('med'));assert(!s.buy('med'));
      assert.equal(s.med,3);assert.equal(s.cash,before-300);
      assert(s.refund('med'));assert(!s.refund('med'));
      assert.equal(s.med,2);assert.equal(s.cash,before);
    }
    if(!carried){
      assert.equal(s.price('grenade'),400);
      assert(s.buy('grenade'));assert(!s.buy('grenade'));
      assert(s.refund('grenade'));assert(!s.refund('grenade'));
      assert.equal(s.cash,before);assert.equal(s.grenade,0);
      assert(s.buy('grenade'));
    }
    assert.equal(s.price('grenade'),0);
    assert(!s.buy('grenade'));assert.equal(s.grenade,1);
    assert.equal(s.cash,before-(carried?0:400));
    const balance=s.cash;
    start(s);
    assert(!s.buy('grenade'));assert(!s.refund('grenade'));
    // Throw in wave 2 of each stage and keep the replacement across the map change.
    if(i%4===1){
      assert(s.use('grenade'));assert(!s.use('grenade'));assert(!s.buy('grenade'));
    }
    // Use one medkit just before each map change, including the last available kit.
    if(i%4===3&&i<15){
      s.me.hp=40;
      assert(s.use('med'));
    }
    while(s.phase==='wave'&&s.clock<85){
      operateDock(s);
      for(const z of s.mobs)if(z.hp)s.hit(z,s.me,100000);
      s.tick(1/30);
    }
    if(s.phase==='won'&&i!==15)assert(s.nextStage());
    assert.equal(s.cash,balance+bounties[i]+bonuses[i],'wave '+(i+1));
  }
  assert.equal(s.phase,'won');assert.equal(s.grenade,1);
  assert(s.bots.every(p=>upgrades.every(id=>p.upgrades[id]>0)));
  const fresh=squad();
  assert.deepEqual([fresh.med,fresh.grenade],[1,0]);
});
test('Grenade fuse starts on landing. Boundary, fixed 150 damage, owner credit, ally safety and no elemental chain',()=>{
  const effects=[];
  const s=squad((kind,p)=>{if(['detonate','landGrenade','splash'].includes(kind))effects.push([kind,s.time,p.z]);});
  for(const id of [...upgrades,'grenade'])assert(s.buy(id));
  assert(!s.use('grenade'));
  start(s);
  const [a,b,c]=enemies(s);
  assert(s.use('grenade',0,-.2));assert(!s.use('grenade'));
  const g=s.grenades[0];step(s,6);
  assert(g.flying&&g.fuse===undefined);
  for(let i=0;g.flying&&i<240;i++)step(s,1);
  assert(!g.flying);assert.equal(g.fuse,1.25);
  assert.deepEqual(effects,[['landGrenade',s.time,g.z]]);
  Object.assign(a,{x:0,z:g.z});a.kit.weak=5;
  Object.assign(b,{x:3.5,z:g.z});Object.assign(c,{x:-3.501,z:g.z});
  for(const [i,p] of s.party.entries())Object.assign(p,{x:i%2?1.5:-1.5,z:g.z+(i<2?1.5:-1.5),armor:50,casting:90});
  const hp=s.party.map(p=>p.hp);
  step(s,149);assert.equal(a.hp,500);step(s,1);
  assert.equal(s.grenades.length,0);
  assert.equal(effects.length,2);assert.equal(effects[1][0],'detonate');
  assert(Math.abs(effects[1][1]-effects[0][1]-1.25)<1e-8);
  assert.deepEqual([a.hp,b.hp,c.hp],[350,350,500]);
  assert.equal(s.me.damage,300);
  assert(s.party.every((p,i)=>p.hp===hp[i]&&p.armor===50));
  assert(!a.burns);
});
test('Throw collision at STATION ceiling and side wall does not arm the fuse before floor contact',()=>{
  for(const pitch of [1.3,0]){
    const s=squad(undefined,stages[1]);s.buy('grenade');start(s);
    Object.assign(s.me,{x:0,z:pitch?0:-s.stage.layout.bounds[1]+.85});
    assert(s.use('grenade',0,pitch));
    const g=s.grenades[0];
    let reflected=false;
    for(let i=0;i<600&&g.flying;i++){
      step(s,1);
      assert(g.y<=6.4+.001&&Math.abs(g.z)<s.stage.layout.bounds[1]);
      if(g.flying)assert.equal(g.fuse,undefined);
      if(pitch?g.velocity.y<0:g.velocity.z>0)reflected=true;
    }
    assert(reflected);assert(!g.flying);assert.equal(g.fuse,demolition.fuse);
  }
});
test('Flame refresh preserves the next tick. Splash hits the victim and nearby targets once, not melee or skill hits',()=>{
  const s=squad();s.buy('blast');s.buy('fire');start(s);
  const [a,b,c]=enemies(s);
  b.x=1.55;c.x=-1.65;
  s.bullet(a,s.me,20);
  assert.deepEqual([a.hp,b.hp,c.hp],[475,495,500]);assert(!b.burns);
  step(s,48);s.bullet(a,s.me,20);step(s,12);
  assert.equal(a.hp,447);
  step(s,180);assert.equal(a.hp,438);assert.equal(a.burns.size,0);
  assert.equal(s.me.damage,72);
  s.hit(c,s.me,25);assert(!c.burns);assert.equal(c.hp,475);
  s.bullet(a,s.me,5000);
  assert.equal(a.hp,0);assert.equal(b.hp,485);assert.equal(s.me.kills,1);
});
test('A solid wall shields zombies from splash damage',()=>{
  const s=squad();s.buy('blast');start(s);
  const [a,b]=enemies(s);
  const wall={left:.5,right:.8,near:-6,far:-2,height:2.4,base:0};
  s.arena.boxes.push(wall);b.x=1.32;s.bullet(a,s.me,10);
  assert.equal(a.hp,485);assert.equal(b.hp,500);
});
test('Squad members fire on the move with distinct, effective upgrades and stay on valid ground',()=>{
  const shots=[];
  const s=squad((kind,p)=>{if(kind==='shot')shots.push({p,at:{x:p.x,z:p.z},moving:p.travel>.001});});
  s.wave=1;start(s);
  const [a]=enemies(s);
  // Use the open power gate lane in front of the second checkpoint.
  for(const [j,z] of s.mobs.entries())Object.assign(z,{x:-22-j*1.3,z:-9});
  a.hp=50000;a.maxHP=50000;
  for(const b of s.bots){b.fireIn=.04;b.yaw=Math.PI;}
  for(let i=0;i<155;i++){
    s.tick(1/60);
    for(const b of s.bots)assert(s.arena.clear(b.x,b.z));
  }
  for(const b of s.bots){
    const group=shots.filter(o=>o.p===b&&o.moving);
    assert(group.length>1,b.hero);
    assert(group.some(o=>distance(o.at,group[0].at)>.2));
  }
});
test('Held and airborne canisters can animate separately without duplicating meshes',()=>{
  const a=demolitionModel(),b=demolitionModel();
  assert.notEqual(a,b);
  a.getObjectByName('Vòng chốt').visible=false;
  assert(b.getObjectByName('Vòng chốt').visible);
  assert.equal(a.children[0].geometry,b.children[0].geometry);
});

test('Elemental levels scale separately. Two shooters keep separate burns and receive their own damage credit',()=>{
  for(let level=1;level<=3;level++){
    const s=squad();
    for(let i=0;i<level;i++){assert(s.buy('fire'));assert(s.buy('blast'));}
    start(s);
    const [a,b]=enemies(s);
    const friend=s.bots[0];
    friend.upgrades.fire=1;
    b.x=1.5;
    s.bullet(a,s.me,10);s.bullet(a,friend,10);
    step(s,240);
    assert.equal(a.hp,500-20-17*level-12);
    assert.equal(b.hp,500-5*level);
    assert.equal(s.me.damage,10+22*level);
    assert.equal(friend.damage,22);
    assert.equal(a.burns.size,0);
  }
});

test('Zombie quick slots map grenade to 4 and medkit to 5, including numpad aliases',()=>{
  const ids=Object.keys(shopItems).filter(id=>shopItems[id].key);
  assert.deepEqual(ids,['grenade','med']);
  for(const [n,id] of [[4,'grenade'],[5,'med']]){
    const code='Digit'+shopItems[id].key;
    assert.equal(keyLabel(code),String(n));
    assert.equal(actionCode('Digit'+n),code);assert.equal(actionCode('Numpad'+n),code);
  }
});

test('An ordinary shop keeps missing HP. A downed agent gets half, with no free heal from reopening or refunding',()=>{
  const s=squad();start(s);s.me.hp=39;
  // Clear the last live zombie before a rescue can finish.
  while(s.phase==='wave'&&s.clock<60){
    operateDock(s);
    for(const z of s.mobs)if(z.hp){
      if(s.remaining===1)s.bots[0].hp=0;
      s.hit(z,s.me,10000);
    }
    s.tick(1/30);
  }
  assert.equal(s.phase,'shop');assert.equal(s.me.hp,39);
  assert.equal(s.bots[0].hp,50);
  assert(s.buy('health'));assert.equal(s.me.hp,69);
  assert(s.refund('health'));assert.equal(s.me.hp,39);
  assert(s.start());assert.equal(s.me.hp,39);
});

test('Emergency first aid, upgrade savings and one grenade per bot are independent of player cash',()=>{
  const s=squad();s.wave=1;
  const [saving,urgent,rich]=s.bots;
  Object.assign(saving,{cash:600,med:0,grenade:0});
  Object.assign(urgent,{cash:550,med:0,hp:32,grenade:0});
  Object.assign(rich,{cash:2450,med:0,grenade:0});
  equipBots(s);
  assert.equal(saving.cash,600);assert.equal(saving.grenade,0);
  assert.equal(urgent.cash,250);assert.equal(urgent.med,1);
  assert.equal(rich.grenade,1);assert.equal(rich.med,1);assert.equal(rich.upgrades.fire,1);
  const left=rich.cash;
  equipBots(s);assert.equal(left,rich.cash);assert.equal(s.me.cash,50000);
  start(s);s.tick(1/60);
  assert.equal(urgent.med,0);assert.equal(urgent.hp,92);
  assert.equal(s.me.med,1);assert.equal(s.grenade,0);
});

test('The final shop lets a bot spend savings on affordable levels after stocking supplies',()=>{
  const s=squad(undefined,stages[3]);
  const p=s.bots[1];
  Object.assign(p,{cash:5745,med:1,grenade:0,planStep:1});
  Object.assign(p.upgrades,{health:3,blast:2,damage:2,rapid:2,fire:2});
  s.wave=2;
  equipBots(s);
  assert.equal(p.cash,5745); // Waiting for Blast 3 at $6000.
  s.wave=3;
  equipBots(s);
  assert.equal(p.grenade,1);assert.equal(p.med,2);
  assert.equal(p.upgrades.blast,2);assert.equal(p.upgrades.damage,3);assert.equal(p.upgrades.rapid,3);
  assert.equal(p.cash,245);
  equipBots(s);assert.equal(p.cash,245);
});

test('Bots throw at a group, leave an isolated target alone and avoid duplicating a teammate’s throw',()=>{
  const throws=[];
  const s=squad((kind,id,p)=>{if(kind==='used'&&id==='grenade')throws.push(p);});
  start(s);
  const [a,b,c]=enemies(s);
  Object.assign(a,{x:0,z:-7});
  Object.assign(b,{x:-13,z:-8});
  Object.assign(c,{x:13,z:-8});
  for(const p of s.bots){p.grenade=1;p.kit.wait=0;}
  step(s,1);
  assert(!s.bots.some(p=>p.action?.grenadeAt));
  for(const p of s.bots){s.skills.cancelBot(p);p.kit.wait=p.casting=0;}
  b.x=-1;c.x=1;
  step(s,1);
  assert.equal(s.bots.filter(p=>p.action?.grenadeAt).length,1);
  step(s,53);
  assert.equal(throws.length,1);
  assert.equal(s.grenades[0].owner,throws[0]);assert.equal(throws[0].grenade,0);
  assert.equal(s.bots.reduce((n,p)=>n+p.grenade,0),2);
  assert.equal(s.me.grenade,0);
});

test('Magazine upgrades apply to both slots and reloads, independently of bot levels and unmodified gun data',()=>{
  for(let level=0;level<=5;level++){
    const s=squad(),p=s.me,b=s.bots[0];
    for(let i=0;i<level;i++)assert(s.buy('magazine'));
    if(level===5)assert(!s.buy('magazine'));
    assert(s.buy('ak'));assert(s.buy('bm93r'));
    b.upgrades.magazine=5-level;
    start(s);
    for(const slot of [1,2]){
      const item=p.guns[slot],expected=Math.round((slot===1?25:15)*(10+level)/10);
      assert.equal(item.ammo,expected);
      p.motion={slot,play(){this.reloading=true;},advance(){this.reloading=false;}};
      item.ammo=expected-1;
      reload(p);assert(p.motion.reloading);
      advanceWeapon(p,1/60);
      assert.equal(item.ammo,expected);assert.equal(item.reserve,Infinity);
      reload(p);assert(!p.motion.reloading);
    }
    b.guns[1].ammo=0;b.loading=.05;step(s,8);
    assert.equal(b.guns[1].ammo,45-3*level);
    assert.equal(magazineSize({},guns.ak),25);
    assert.equal(guns.bm93r.capacity,15);
  }
});
