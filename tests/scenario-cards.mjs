import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {agents,full,heroes,keys} from '../src/agents/agents.js';
import {agentCards,dealCards,awardCard} from '../src/modes/campaign/scenario-cards.js';
import {shopItems,upgrades} from '../src/modes/campaign/scenario-kit.js';
import {advanceJump} from '../src/core/movement.js';
import {kindOf} from '../src/agents/skills.js';
import {ultimateState} from '../src/ui/hud.js';

const get=(p,id,key)=>agentCards(p.hero).find(c=>c.id===id&&(!key||c.key===key));
function play(hero){
  const s=scenario(hero,()=>{},()=>.42);
  s.start();
  for(const b of s.bots)b.kit.wait=b.fireIn=999;
  return s;
}
function step(s,t){for(let i=0;i<Math.round(60*t);i++)s.tick(1/60);}

test('Each personal pool binds its copy and effect to a real native ability, for all human and bot slots',()=>{
  const ids=new Set();
  let seed=3;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const hero of heroes){
    const cards=agentCards(hero);
    for(const c of cards){
      ids.add(c.id);
      assert.equal(c.agent,hero);
      if(c.key){
        assert.equal(c.skill,c.key+' - '+agents[hero][c.key].name);
        assert(c.body.includes(c.skill));
        assert(!c.body.includes('undefined'));
      }else assert(c.id>=56);
    }
    const p=scenario(hero).me;
    for(let i=0;i<100;i++){
      p.seenCards.clear();p.cards=[];
      for(let j=0;j<=3;j++){
        const [a,b]=dealCards(p,random,stages.slice(j));
        assert(a.key&&a.key!=='X'&&a.key!==b.key);
        assert(a.group!==b.group&&a.id!==b.id);
        for(const c of [a,b]){
          assert(cards.includes(c)&&!p.seenCards.has(c.id));
          if(c.key)assert(p.cards.filter(o=>o.key===c.key).length<2);
          p.seenCards.add(c.id);
        }
        p.cards.push(random()<.5?a:b);
      }
    }
  }
  assert.equal(ids.size,66);
});

test('The opening draw and three transfers each offer two choices, retiring eight and keeping four per agent',()=>{
  const s=scenario('Myth',()=>{},()=>.42,['Myth','Warden','Bruma','Coda']);
  const opening=s.offerCards();
  assert.equal(opening,s.offerCards());
  assert(!s.start());assert(!s.buy('med'));assert(!s.pickOpeningCard(2));
  assert(s.pickOpeningCard(0));assert(!s.pickOpeningCard(1));
  assert.equal(s.me.cards[0],opening[0]);assert.equal(s.phase,'shop');
  assert.equal(s.offerCards(),null);
  for(let i=1;i<4;i++){
    s.phase='won';s.cleared=4;
    const pair=s.offerCards();
    assert.equal(pair,s.offerCards());
    assert(!s.nextStage());assert(!s.nextStage(2));
    assert(s.nextStage(1));assert(!s.nextStage(1));
    assert.equal(s.me.cards[i],pair[1]);
    for(const p of s.party){
      assert.equal(p.cards.length,i+1);
      assert.equal(p.cards[i].agent,p.hero);
      assert.equal(p.seenCards.size,2*(i+1));
    }
  }
  s.phase='won';assert.equal(s.offerCards(),null);assert(!s.nextStage(0));
  assert.equal(scenario('Myth').me.cards.length,0);
});

test('Utility cards pay once, select two different uncapped stats and avoid useless rewards',()=>{
  const {me:p}=scenario('Vitra'),cash=p.cash;
  const rng=()=>0;
  awardCard(p,get(p,56),rng);assert.equal(p.cash,cash+2500);
  for(const id of upgrades)p.upgrades[id]=shopItems[id].prices.length;
  p.upgrades.rapid--;p.upgrades.blast--;
  awardCard(p,get(p,57),rng);
  assert.deepEqual(p.cards[1].stats,['rapid','blast']);
  assert.equal(p.upgrades.blast,3);assert.equal(p.upgrades.rapid,3);
  p.hp=4;p.maxHP=220;
  awardCard(p,get(p,58),rng);assert.equal(p.hp,220);assert.equal(p.armor,50);
  p.seenCards.add(56);
  assert.equal(dealCards(p,rng)[1].id,59);
  for(const id of [59,60,61,62,64,65])p.seenCards.add(id);
  assert(dealCards(p,rng).every(c=>c.key));
});

test('Nổ Phụ fires once at the actual Myth C burst, damages only zombies within 3.75 and does not scale with gun upgrades',()=>{
  const s=play('Myth'),p=s.me;
  p.cards.push(get(p,0));p.upgrades.damage=5;
  assert.match(p.cards[0].body,/C - Bom Choáng/);
  step(s,2.1);
  const [a,b]=s.mobs;
  Object.assign(a,{x:0,z:-3.74});Object.assign(b,{x:0,z:-3.76});
  const obj={owner:p,kind:'flash',key:'C',x:0,y:1,z:0};
  const health=s.party.map(q=>q.hp);
  s.skills.burst(obj);
  s.perks.signal('burst',obj);
  assert.equal(a.maxHP-a.hp,75);assert.equal(b.hp,b.maxHP);
  assert.equal(p.damage,75);assert.deepEqual(s.party.map(q=>q.hp),health);
});

test('Vitra E movement card waits for actual recall, short-lived benefits reset separately from cards',()=>{
  const s=play('Vitra'),p=s.me;
  p.cards.push(get(p,4));
  assert(s.skills.cast(p,'E',0,0));step(s,.75);
  assert.equal(p.kit.cardKick,1);p.z-=2;
  assert(s.skills.cast(p,'E',0,0));step(s,.12);
  assert.equal(p.kit.cardKick,.6);assert.equal(p.kit.cardSpread,.8);
  s.perks.reset();
  assert.equal(p.kit.cardKick,1);assert.equal(p.cards.length,1);
});

test('Myth X triggers its healing card immediately and stays active past all timed effects',()=>{
  const s=play('Myth'),p=s.me;
  p.cards.push(get(p,31,'X'),get(p,55));
  p.hp=20;p.kit.regen=60;p.kit.X=full(p);
  assert.equal(ultimateState(p),'ready');
  assert(s.skills.cast(p,'X',0,0));assert.equal(p.kit.X,0);
  assert.equal(s.perks.value(s.bots[0],'haste'),.12);
  step(s,4.1);assert.equal(p.hp,40);
  step(s,2.1);
  assert.equal(s.perks.value(s.bots[0],'haste'),0);
  assert.equal(ultimateState(p,s.skills.objects),'active');
});

test('Every native Q/C/E/X can run with its matching cards attached, without affecting other agents’ cast counts',()=>{
  for(const hero of heroes)for(const key of keys){
    const s=play(hero),p=s.me,kind=kindOf(p,key),wall=['atomizer','camera','rift','gate'].includes(kind);
    p.cards.push(...agentCards(hero).filter(c=>c.key===key));
    if(wall)p.z=2;
    p.kit.X=full(p);
    assert(s.skills.cast(p,key,wall?-Math.PI/2:0,wall?-.15:-.45,false,kind==='tether'?p:{x:0,z:-5}),hero+key);
    assert.equal(p.castCounts[key],1,hero+key);
    if(key==='X')assert.equal(ultimateState(p,s.skills.objects),'active',hero);
    step(s,7);
    assert(s.party.every(q=>Number.isFinite(q.hp+q.x+q.z+q.damage)));
    assert(s.bots.every(q=>!Object.keys(q.castCounts).length));
  }
});

test('Sóng đáp pulses once at recall, with a single sound and separate hits for visible targets in range',()=>{
  const events=[];
  const s=scenario('Vitra',(...e)=>events.push(e),()=>.42),p=s.me;
  s.start();
  for(const b of s.bots)b.kit.wait=b.fireIn=999;
  p.cards.push(get(p,6));
  const landing={x:p.x,z:p.z,r:3};
  assert(s.skills.cast(p,'E',0,0));step(s,3);
  assert(!events.some(([kind])=>kind==='landingPulse'));
  const [a,b,c]=s.mobs;
  Object.assign(a,{x:p.x,z:p.z-2});
  Object.assign(b,{x:p.x-3.1,z:p.z});
  Object.assign(c,{x:p.x+1,z:p.z,type:'stalker'});
  p.z-=4;events.length=0;
  assert(s.skills.cast(p,'E',0,0));
  assert.deepEqual(events.filter(([k])=>k==='landingPulse'),[['landingPulse',landing]]);
  assert.deepEqual(events.filter(([k,n])=>k==='sound'&&n==='landingPulse'),[['sound','landingPulse',landing]]);
  assert.deepEqual(events.filter(([k])=>k==='hit'),[['hit',a,p,55,'card']]);
  assert.equal(a.maxHP-a.hp,55);assert.equal(a.wound.zone,'body');
  assert.equal(b.hp,b.maxHP);assert.equal(c.hp,c.maxHP);
  assert.equal(a.z,landing.z-3.25);
});

test('Sóng đáp follows the pulled teammate and fires on an empty landing only with the card',()=>{
  const events=[];
  const s=scenario('Suture',(...e)=>events.push(e),()=>.42),p=s.me;
  s.start();
  const q=s.bots[0],pull={owner:p,key:'E'};
  s.perks.signal('moved',pull,q);
  assert(!events.some(([kind])=>kind==='landingPulse'));
  p.cards.push(get(p,6));events.length=0;
  const at={x:p.x,z:p.z,r:3};
  q.x=p.x;q.z=p.z-3;
  assert(s.skills.cast(p,'E',0,-.08));assert.equal(s.skills.tetherFor(p).target,q);
  assert(s.skills.pull(p));p.x+=1;
  step(s,.3);assert(!events.some(([kind])=>kind==='landingPulse'));
  step(s,.1);
  const effects=events.filter(([kind,name])=>kind==='landingPulse'||name==='landingPulse'||kind==='hit');
  assert.deepEqual(effects,[['landingPulse',at],['sound','landingPulse',at]]);
});

for(const hero of ['Speare','Myth'])test(hero+' E waits for the dash or jump to end before emitting one landing pulse',()=>{
  const pulses=[];
  const s=scenario(hero,(kind,p)=>{if(kind==='landingPulse')pulses.push(p);},()=>.42);
  s.start();
  const p=s.me;
  p.cards.push(get(p,6));
  assert(s.skills.cast(p,'E',0,0));
  assert.equal(pulses.length,0);
  for(let i=0;i<120;i++){
    advanceJump(p,1/60);
    s.tick(1/60);
    if(p.kit.dash||p.kit.flight||p.height||p.rise)assert.equal(pulses.length,0);
  }
  assert.deepEqual(pulses,[{x:p.x,z:p.z,r:3}]);
});
