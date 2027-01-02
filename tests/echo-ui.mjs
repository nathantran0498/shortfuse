import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {battle,areas} from '../src/modes/campaign/breach-combat.js';
import {campaign,advance,attach,draft,echoCard,chips} from '../src/modes/campaign/echo-campaign.js';
import {modelsFor} from '../src/modes/campaign/echo/assets.js';
import {echoShopState} from '../src/modes/campaign/echo-panels.js';
import {icon} from '../src/modes/campaign/scenario-card-art.js';
import {lastCardId} from '../src/modes/campaign/scenario-kit.js';
import {pool} from '../src/modes/campaign/echo-supplies.js';
import {modelURL} from '../src/core/model-paths.js';
import {agents} from '../src/agents/agents.js';

function game(chip='failsafe'){
  const run=campaign(),choices=draft(run);
  choices[0][0]=chip;
  const g=attach(battle(),advance(run,run,choices,0));
  g.mode='shop';g.openStore(true);
  return g;
}
test('All agents can display shared and exclusive ECHO cards with separate vector art',()=>{
  const special=Object.values(chips);
  assert.equal(special.length,6);
  assert.ok(special.every(c=>c.id>lastCardId&&c.family==='ECHO'));
  assert.equal(new Set(special.map(c=>icon(c.id,'white'))).size,6);
  for(const hero in agents){
    for(const key of [...Object.keys(pool(hero)),...Object.keys(chips)]){
      const c=echoCard(hero,key);
      assert.ok(c.title&&c.style&&c.body&&c.tint&&icon(c.id,c.tint));
      assert.doesNotMatch(c.body,/zombie|undefined/i);
      if(c.key)assert.equal(c.agent,hero);
    }
  }
});
test('The shared shop has local artwork for every advertised ECHO threat and stage-specific advice',()=>{
  const g=game(),tips=new Set();
  for(let i=0;i<4;i++){
    g.mapIndex=i;
    const {enemies}=modelsFor(g.party.map(p=>p.hero),i);
    for(let n=1;n<=4;n++){
      const shop=echoShopState(g,areas,n);
      tips.add(shop.wavePlan.tip);
      for(const id of shop.wavePlan.threats){
        assert.ok(enemies.includes(id));
        assert.ok(existsSync(shop.enemyArt(id).src),id);
      }
    }
  }
  assert.equal(tips.size,16);
});
test('Weapon and equipment refunds restore the actual loadout, balance and magazine upgrades',()=>{
  const g=game(),s=echoShopState(g,areas,1),p=g.me;
  p.money=30000;
  for(const key of ['ak','p228','damage','magazine','health','grenade','med','heavy']){
    const gun=['ak','p228','heavy'].includes(key);
    const amount=gun?null:s.count(key),cost=s.price(key);
    assert.ok(s.buy(key),key);
    assert.equal(p.cash,30000-cost);
    if(key==='ak')assert.equal(p.gun,key);
    if(key==='p228')assert.equal(p.sidearm,key);
    if(!gun)assert.equal(s.count(key),amount+1);
    assert.ok((gun?s.refundStore:s.refund)(key));
    assert.equal(p.cash,30000);
    assert.equal(p.gun,'mp5');assert.equal(p.sidearm,'usp');
    if(!gun)assert.equal(s.count(key),amount);
    assert.equal(s.refundPrice(key),0);
  }
});
test('Failsafe armor persists through the next shop as heavy protection',()=>{
  const g=game();
  g.mode='live';g.me.inv=0;g.damage(g.me,80,g.boss);
  g.mode='shop';g.openStore(false);
  assert.equal(g.me.armor,50);
  assert.equal(g.me.armorTier,'heavy');
  assert.equal(g.refundable('heavy'),0);
});
test('Every map requests only squad gear and its own boss pack',()=>{
  const roster=['Bruma','Scout','Miro','Warden'];
  const bosses=['Sentinel','Griffin','Alpha','Architect'];
  for(let i=0;i<4;i++){
    const {shared,enemies}=modelsFor(roster,i);
    assert.deepEqual(shared,['Arsenal','Hands','WeaponDriver','BrumaArms',...roster]);
    assert.deepEqual(bosses.filter(x=>enemies.includes(x)),[bosses[i]]);
    for(const k of shared)assert.ok(existsSync(modelURL(k).split('?')[0]));
    for(const k of enemies)assert.ok(existsSync('assets/models/echo/'+k+'.bin'));
  }
});
