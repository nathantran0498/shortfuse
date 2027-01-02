import test from 'node:test';
import assert from 'node:assert/strict';
import {battle} from '../src/modes/campaign/breach-combat.js';
import {nexusBattle} from '../src/modes/campaign/echo-nexus.js';
import {campaign,attach,advance,draft,restore,boundary,lifetime,defeat,describe} from '../src/modes/campaign/echo-campaign.js';
import {cast,kit} from '../src/modes/campaign/echo-kit.js';
import {kill,scaled,upkeep} from '../src/modes/campaign/echo-supplies.js';
import {agents} from '../src/agents/agents.js';
import {demolitionFor} from '../src/modes/campaign/scenario-ammo.js';
import {stages} from '../src/modes/campaign/scenario-stages.js';
import {campaignReward,rankSquad} from '../src/modes/campaign/campaign-payout.js';

const heroes=Object.keys(agents);
const team=i=>[0,1,2,3].map(j=>heroes[(i+j)%heroes.length]);
function opening(roster,level=0){
  const run=campaign(roster,level);
  return advance(run,run,draft(run,()=>0),1);
}
test('all agent presets cast four distinct keys and receive eligible, non-repeating drafts',()=>{
  assert.deepEqual(Object.keys(kit).sort(),heroes.slice().sort());
  for(const [i,hero] of heroes.entries()){
    const g=attach(battle(),opening(team(i)));
    assert.equal(g.me.hero,hero);
    for(const k of 'QCEX'){
      g.me.ultimate=g.me.ultMax;
      assert.ok(cast(g,g.me,k),hero+k);
      if(k==='X')assert.equal(g.me.ultimate,0);
      else assert.equal(g.me.refills[k][0],20);
    }
    g.mode='won';
    for(const [j,choices] of draft(g).entries()){
      assert.equal(new Set(choices).size,2);
      for(const key of choices){
        assert.ok(describe(g.party[j].hero,key)[0]);
        assert.equal(g.party[j].seen.includes(key),false);
      }
    }
  }
  assert.throws(()=>campaign(['Miro','Miro','Scout','Myth']));
});
test('reopen, retry, expiry and previous-stage totals are separate',()=>{
  const run=opening(),g=attach(battle(),run),p=g.me;
  g.mode='shop';g.openStore(true);
  p.money=11000;p.hp=42;
  for(const k of ['acr','deagle','damage','health','med','grenade'])assert.ok(g.buy(k),k);
  assert.ok(g.buy('health',true));
  assert.equal(p.hp,42);
  assert.equal(g.available('grenade'),false);
  g.swap(1,true); // leaveShop always draws the primary
  const time=20000000;
  run.resume=boundary(g,1);
  const saved=JSON.stringify({time,run});
  assert.equal(restore(saved,time+lifetime),null);
  assert.equal(restore('not json',time),null);
  const data=restore(saved,time+lifetime-1),resumed=attach(battle(),data);
  resumed.mode='shop';resumed.openStore(true);
  assert.equal(resumed.refundable('damage'),0);
  assert.deepEqual(boundary(resumed,1).party,run.resume.party);
  assert.equal(run.party[0].gun,'mp5');
  assert.equal(attach(battle(),{...run,resume:null}).me.damage,0);
  p.damage=1220;
  run.defeat=defeat(g);
  assert.equal(restore(JSON.stringify({run,time}),time).defeat.scores[0].damage,1220);
  g.mode='won';
  const next=advance(run,g,draft(g,()=>0),1);
  assert.equal(next.party[0].money,p.money+1500);
  assert.equal(next.party[0].damage,1220);
  assert.equal(next.party[0].hp,42);
  assert.equal(next.party[0].sidearm,'deagle');
  assert.equal(next.party[0].frag,1);
  assert.equal(next.party[0].upgrades.damage,1);
  assert.equal(next.defeat,undefined);
  assert.equal(next.resume,undefined);
});
test('three shared difficulties and bonuses, kill credit and grenade controls',()=>{
  for(const [i,cooldown] of [20,25,40].entries()){
    const run=opening(undefined,i),g=attach(battle(),run),p=g.me;
    assert.equal(scaled(g,[1,2,3,4]).length,[4,5,7][i]);
    cast(g,p,'Q');assert.equal(p.refills.Q[0],cooldown);
    for(let n=0;n<5;n++)kill(g,p,{type:'Trooper'});
    assert.equal(p.money,950);assert.equal(p.ultimate,4);
    g.bossCredit(p,80);assert.equal(p.ultimate,5);
    p.freeze=0;p.frag=1;
    g.skill('4');assert.equal(p.frag,1);
    g.tick(.016,{heavy:true});assert.equal(p.frag,1);
    for(let i=0;i<30;i++)g.tick(1/60,{});
    g.skill('4');g.tick(.016,{press:true,trigger:true});
    assert.equal(p.frag,0);assert.equal(g.shots[0].spec.fuse,1.25);
    assert.equal(g.shots[0].spec.radius,3.5);
    g.mode='shop';p.hp=26;g.openStore(false);
    assert.equal(p.hp,26);assert.equal(p.money,1030+stages[0].waveBonus);
  }
});
test('both drone cards and enhanced grenades function together',()=>{
  const run=opening();
  run.party[0].chips=['card59','card60','card61'];
  const g=attach(battle(),run),p=g.me;
  p.hp=60;
  const target=g.spawn('Trooper',p.x+1,p.z);
  const hp=target.hp;
  upkeep(g,.5);
  assert.equal(p.hp,62);assert.equal(target.hp,hp-4);
  assert.deepEqual(demolitionFor(p),{damage:225,radius:4.5,fuse:0});
  g.mode='shop';g.openStore(true);
  assert.ok(g.buy('grenade'));assert.ok(g.buy('grenade'));assert.ok(!g.buy('grenade'));
});
test('NEXUS locks the squad and drawn weapon at scan time, not the default roster',()=>{
  for(const i of [0,4,8]){
    const run=opening(team(i),2);run.stage=3;
    const g=attach(nexusBattle(null,()=>{},401,2),run);
    assert.equal(g.boss.max,64750);
    g.me.sidearm='bm93r';g.me.slot=2;
    g.echo.snapshot();g.me.slot=1;g.echo.deploy(0,4,false);
    const copies=g.enemies.filter(e=>e.copy);
    assert.deepEqual(copies.map(e=>e.identity),team(i));
    assert.equal(copies[0].gun,'bm93r');
    for(const [j,c] of copies.entries()){
      assert.equal(c.kit.X,agents[team(i)[j]].X.max);
      assert.equal(c.chips,undefined);
    }
    assert.equal(rankSquad(g.party)[0],g.me);
  }
  assert.equal(campaignReward(1000,1,2).total,23);
});
