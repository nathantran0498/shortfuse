import test from 'node:test';
import assert from 'node:assert/strict';
import {startKit,tickKit,heroes,keys,agents} from '../agents.js';
import {effectFraction,duration} from '../status-effects.js';
import {skillSlot,skillIcon} from '../skill-icons.js';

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
  Object.assign(p.kit,{stunDuration:duration.glance,stun:duration.glance,regen:2});
  assert.equal(effectFraction(p,'regen'),0);
  assert.equal(effectFraction(p,'stun'),1);
  tickKit(p,duration.glance/2);
  assert.equal(effectFraction(p,'stun'),.5);
  p.hp=0;
  for(const key of ['shield','stun','boost']) assert.equal(effectFraction(p,key),0);
});

test('Twenty distinct white SVGs, charge segments and seven or eight ultimate pips',()=>{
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
  assert.equal(icons.size,20);
});

test('Only equipped Suture E shows the two mouse buttons, without visible instructions',()=>{
  for(const hero of heroes) for(const key of keys) for(const active of [true,false]) {
    const html=skillSlot({hero,kit:{[key]:1}},key,active,false);
    const show=hero==='Suture' && key==='E' && active;
    assert.equal(html.includes('class="tetherHint"'),show);
    assert(!html.replace(/<[^>]*>/g,'').includes('Chuột'));
    if(show) assert.equal((html.match(/<rect /g)||[]).length,2);
  }
  assert(!skillSlot({hero:'Suture',kit:{E:0}},'E',true,false).includes('tetherHint'));
});
