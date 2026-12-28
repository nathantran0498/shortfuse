import {sand} from '../src/effects/sand.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {startKit,tickKit,heroes,keys,agents} from '../src/agents/agents.js';
import {effectFraction,duration} from '../src/effects/status-effects.js';
import {kindOf} from '../src/agents/skills.js';
import {abilityBar,skillSlot,skillIcon} from '../src/ui/skill-icons.js';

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
    Warden:['place cancel','toss cancel','mount cancel','toss cancel'],
    Coda:['place cancel','toss shortToss','fire cancel','fire cancel'],
    Amore:['','mount cancel','place cancel','fire cancel'],
    Vitra:['','throwPrism bounce','','fire cancel'],
    Speare:['toss shortToss','toss shortToss','','fire cancel'],
    Bruma:['fire cancel','toss cancel','pin confirm','place cancel'],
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
    assert.equal((html.match(/<rect /g)||[]).length,actions.length+(kind==='laser'?2:0));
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

test('Timed recast bars follow actual disc travel, wall travel, anchor and tether clocks',()=>{
  for(const [hero,kind,initial,half] of [
    ['Coda','footdisc',{limit:4,travel:0},{travel:2}],
    ['Dune','sandwall',{moving:true,traveled:0},{traveled:sand.wallTravel/2}],
    ['Vitra','anchor',{age:0},{age:5}],
    ['Suture','tether',{age:0},{age:duration.tether/2}],
    ['Scout','satchel',{age:0,flying:false},{age:2.5}]
  ]) {
    const p={hero,hp:100};
    startKit(p,true,true);
    let live={owner:p,...initial};
    const skills={owned:(_,name)=>name===kind && live,tetherFor:()=>live};
    const fill={setAttribute(k,v){this[k]=v;}};
    const kit={querySelector(){return this.innerHTML.includes('recastFill')?fill:null;}};
    const render=abilityBar(kit);
    render(p,skills);
    assert.match(kit.innerHTML,/recastFill/,hero);
    assert.equal(fill.transform,'scale(1 1)');
    Object.assign(live,half);
    render(p,skills);
    assert.equal(fill.transform,'scale(0.5 1)');
    live=null;
    render(p,skills);
    assert(!kit.innerHTML.includes('recastFill'));
  }
});

test('Scout drone and laser bars clear on exit or firing, persistent devices have no deadline',()=>{
  const p={hp:100,hero:'Scout'},kit={};
  const render=abilityBar(kit),skills={owned:()=>null};
  startKit(p,true,true);
  render(p,skills,null,{kind:'drone',key:'C',age:2});
  assert.match(kit.innerHTML,/recastFill/);
  render(p,skills);
  assert(!kit.innerHTML.includes('recastFill'));
  const laser={kind:'laser',key:'X',time:8};
  render(p,skills,laser);
  assert.match(kit.innerHTML,/recastFill/);
  laser.release=true;
  render(p,skills,laser);
  assert(!kit.innerHTML.includes('recastFill'));
  for(const hero of ['Miro','Amore']) {
    p.hero=hero;
    render(p,{owned:()=>({})});
    assert(kit.innerHTML.includes('↻') && !kit.innerHTML.includes('recastFill'));
  }
});

test('Personal effect bubbles follow the same clock as status badges and disappear on early breaks',()=>{
  for(const [hero,effect] of [['Vitra','reflect'],['Bastion','armor'],['Myth','haste'],['Amore','calm'],
      ['Myth','flight'],['Coda','channel']]) {
    const p={hero,hp:100},skills={owned:()=>null};
    startKit(p,true,true);
    const total=effect==='channel'?(p.kit.channelDuration=1.5):duration[effect];
    const bar={setAttribute(k,v){this[k]=v;}},label={};
    const node={dataset:{buff:effect},ownerSVGElement:{querySelector:s=>s==='text'?label:bar}};
    const kit={querySelectorAll(){return this.innerHTML.includes('effectFill')?[node]:[];}};
    const render=abilityBar(kit);
    p.kit[effect]=total;
    render(p,skills);
    assert(kit.innerHTML.includes('data-buff="'+effect+'"'));
    assert.equal(bar.transform,'scale(1 1)');
    p.kit[effect]=total/2;
    render(p,skills);
    assert.equal(bar.transform,'scale(0.5 1)');
    assert(label.textContent.endsWith('s'));
    p.kit[effect]=0;
    render(p,skills);
    assert(!kit.innerHTML.includes('effectFill'));
  }
});

test('Vitra can see her shield and anchor windows together',()=>{
  const p={hero:'Vitra',hp:100},kit={},skills={owned:()=>({age:4})};
  startKit(p,true,true);
  p.kit.reflect=3.8;
  const render=abilityBar(kit);
  render(p,skills);
  assert(kit.innerHTML.includes('effectFill') && kit.innerHTML.includes('recastFill'));
  p.kit.reflect=0;
  render(p,skills);
  assert(!kit.innerHTML.includes('effectFill') && kit.innerHTML.includes('recastFill'));
});

test('Deployed effect timers ignore flight, outages and untriggered seams and use the nearest smoke expiry',()=>{
  const p={hero:'Bastion',hp:100};
  startKit(p,true,true);
  const bar={setAttribute(k,v){this[k]=v;}},label={};
  const node={dataset:{buff:'smoke'},ownerSVGElement:{querySelector:s=>s==='text'?label:bar}};
  const kit={querySelectorAll(){return this.innerHTML.includes('effectFill')?[node]:[];}};
  const render=abilityBar(kit);
  const smoke={owner:p,key:'E',kind:'smoke',age:8};
  const objects=new Set([smoke,{...smoke,age:14},{...smoke,owner:{},age:15},
    {...smoke,kind:'grenade',key:'C',age:1,flying:true},{...smoke,kind:'rift',age:0},
    {...smoke,kind:'wall',disabled:2,key:'C'}]);
  render(p,{objects});
  assert.equal(label.textContent,'2s');
  assert.equal(bar.transform,'scale(0.125 1)');
  assert.equal((kit.innerHTML.match(/effectFill/g)||[]).length,1);
  render(p,{objects:[smoke]});
  assert.equal(label.textContent,'8s');
  assert.equal(bar.transform,'scale(0.5 1)');
});
