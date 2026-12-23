import test from 'node:test';
import assert from 'node:assert/strict';
import {startKit,tickKit,heroes,keys,agents} from '../agents.js';
import {effectFraction,duration} from '../status-effects.js';
import {kindOf} from '../skills.js';
import {abilityBar,skillSlot,skillIcon} from '../skill-icons.js';

test('Temporary effects expire, but Myth keeps a complete ring during the healing delay',()=>{
  const p={hero:'Myth',hp:70};
  startKit(p,true,true);
  Object.assign(p.kit,{boost:true,regen:2,slow:4,haste:6,reveal:2});
  tickKit(p,1);
  assert.equal(effectFraction(p,'boost'),1);
  assert.equal(effectFraction(p,'regen'),.5);
  assert.equal(effectFraction(p,'slow'),.75);
  assert.equal(effectFraction(p,'haste'),5/6);
  assert.equal(effectFraction(p,'reveal'),.5);
  tickKit(p,5);
  assert.equal(effectFraction(p,'boost'),1);
  for(const key of ['regen','haste','slow','reveal']) assert.equal(effectFraction(p,key),0);
  startKit(p,false,true);
  assert.equal(effectFraction(p,'boost'),0);
});

test('Flash timer uses the applied duration, and hidden effects stay off the HUD',()=>{
  const p={hero:'Scout',hp:100,shield:duration.shield};
  startKit(p,true,true);
  Object.assign(p.kit,{flashDuration:duration.glance,flash:duration.glance,stun:duration.stun,regen:2});
  assert.equal(effectFraction(p,'regen'),0);
  assert.equal(effectFraction(p,'stun'),1);
  tickKit(p,duration.glance/2);
  assert.equal(effectFraction(p,'flash'),.5);
  assert(effectFraction(p,'stun')>.8);
  p.hp=0;
  for(const key of ['shield','stun','flash','boost']) assert.equal(effectFraction(p,key),0);
});

test('Distinct white SVGs, charge segments and seven or eight ultimate pips',()=>{
  const icons=new Set();
  for(const hero of heroes) for(const key of keys) {
    const icon=skillIcon(hero,key),ability=agents[hero][key];
    icons.add(icon);
    assert.match(icon,/viewBox="0 0 48 48"/);
    assert(!/<rect|<image|background|#(?!fff)/.test(icon));
    for(let n=0;n<=ability.max;n++) {
      const html=skillSlot({hero,kit:{[key]:n,kills:0}},key,false,false);
      assert.equal((html.match(/<i[ >]/g)||[]).length,ability.max);
      assert.equal((html.match(/class="filled"/g)||[]).length,n);
      assert(html.includes('<kbd>'+key+'</kbd>'));
      assert(!html.replace(/<[^>]*>/g,'').includes(ability.name));
      assert(html.includes(key==='X'?'ultPoints':'charges'));
    }
  }
  assert.equal(icons.size,heroes.length*keys.length);
});

test('Equipped actions show only valid mouse gestures, without visible instructions',()=>{
  const expected={
    Coda:['place cancel','toss shortToss','fire cancel','fire cancel'],
    Amore:['','mount cancel','place cancel','fire cancel'],
    Vitra:['','throwPrism bounce','','fire cancel'],
    Speare:['toss shortToss','toss shortToss','','fire cancel'],
    Dune:['place cancel','toss shortToss','toss shortToss','place cancel'],
    Scout:['toss shortToss','drive cancel','toss shortToss','fire'],
    Bastion:['','place rotate','pin confirm','pin confirm'],
    Myth:['','toss shortToss','',''],
    Miro:['place cancel','toss shortToss','mount cancel','place cancel'],
    Suture:['fire cancel','mount cancel','ally self','place cancel']
  };
  for(const hero of heroes) for(const [i,key] of keys.entries()) {
    const p={hero,kit:{[key]:agents[hero][key].max}},kind=kindOf(p,key);
    const html=skillSlot(p,key,true,false,kind);
    const actions=[...html.matchAll(/data-action="(\w+)"/g)].map(m=>m[1]);
    assert.equal(actions.join(' '),expected[hero][i],hero+key);
    assert.equal((html.match(/<rect /g)||[]).length,actions.length);
    if(actions.length) {
      assert.match(html,/class="skillHint[^"]*"[^>]+aria-label="Chuột trái /);
      assert.equal(html.includes('chuột phải'),actions.length===2);
    } else assert(!html.includes('skillHint'));
    assert(!html.replace(/<[^>]*>/g,'').includes('Chuột'));
    assert(!skillSlot(p,key,false,false,kind).includes('skillHint'));
    p.kit[key]=0;
    assert(!skillSlot(p,key,true,false,kind).includes('skillHint'));
  }
});

test('Release animations and active cameras never display equip prompts',()=>{
  const kit={},draw=abilityBar(kit),skills={owned:()=>false};
  const p={hp:100,hero:'Miro'};
  startKit(p,true,true);
  const camera={key:'E',kind:'camera'};
  draw(p,skills,camera,null);
  assert(kit.innerHTML.includes('skillHint'));
  draw(p,skills,null,camera);
  assert(!kit.innerHTML.includes('skillHint'));
  p.hero='Suture';
  draw(p,skills,{key:'E',kind:'tether',release:.1},null);
  assert(!kit.innerHTML.includes('skillHint'));
});

test('A spent Scout Q shows a waiting bubble, then a detonation key and countdown until removal',()=>{
  const kit={},draw=abilityBar(kit),p={hp:100,hero:'Scout'};
  startKit(p,true,true);
  let bag={flying:true,age:1};
  const skills={owned:()=>bag};
  const render=()=>{draw(p,skills,null,null);return kit.innerHTML;};
  assert.match(render(),/Chờ Túi Mù/);
  Object.assign(bag,{flying:false,age:.49});
  assert.match(render(),/Chờ Túi Mù/);
  bag.age=.5;
  assert.match(render(),/Bấm Q để kích nổ Túi Mù/);
  assert.match(render(),/<small>5s<\/small>/);
  bag.age=4.95;
  assert.match(render(),/<small>1s<\/small>/);
  bag=null;
  assert(!render().includes('detonate'));
});
