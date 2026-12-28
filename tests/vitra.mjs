import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Vector3} from '../vendor/three.module.min.js';
import {startKit,pointFor,purchaseSkill,pace} from '../src/agents/agents.js';
import {createSkills,metre} from '../src/agents/skills.js';
import {createArena} from '../src/maps/arena.js';
import {applyDamage} from '../src/weapons/loadout.js';
import {fieldContact} from '../src/agents/vitra/vitra.js';
import {abilityBar} from '../src/ui/skill-icons.js';

function game() {
  const layout={bounds:[40,40],spawns:[],walls:[]};
  const roster=['Vitra','Scout','Miro','Vitra'].map((hero,i)=>{
    const p={hero,slot:i,team:i%2,x:i,z:0,duck:0,height:0,rise:0,ground:0,hp:100,cash:800,armor:0};
    startKit(p,true,true);
    return p;
  });
  const [a,b,c,d]=roster,walls=[];
  const s=createSkills({roster,walls,layout,arena:createArena(layout),sound(){},alert(){},fx(){},damage:applyDamage});
  const tick=t=>{while(t>1e-9){s.tick(Math.min(t,1/120),false);t-=1/120;}};
  const cast=(key,bounce=false)=>s.cast(a,key,0,0,false,{bounce});
  const pulse=kind=>{
    const o={kind,x:0,y:1.5,z:-2,owner:b,radius:5};
    s.objects.add(o);s.burst(o);
  };
  return {a,b,c,d,s,k:a.kit,cast,pulse,tick,walls};
}

test('Vitra buys Q and C but cannot activate any ability before the barriers drop',()=>{
  const {a,s,k}=game();
  for(const key of ['Q','C']) {
    assert(purchaseSkill(a,key));assert(!purchaseSkill(a,key));
  }
  assert.equal(a.cash,250);k.X=8;
  for(const key of 'QCEX') assert(!s.cast(a,key,0,0,true));
  assert.deepEqual([k.Q,k.C,k.E,k.X],[1,1,1,8]);
});

test('Reflect preserves ongoing effects, passes damage and breaks once on a new debuff',()=>{
  const {a,k,cast,pulse,tick}=game();
  k.Q=1;k.flash=1;assert(cast('Q'));
  assert.equal(k.flash,1);
  applyDamage(a,26);assert.equal(a.hp,74);assert.equal(k.reflect,8);
  pulse('shockorb');assert.equal(k.stun,0);assert.equal(k.reflect,0);
  pulse('shockorb');assert.equal(k.stun,2.25);
  tick(3);k.Q=1;cast('Q');tick(8);assert.equal(k.reflect,0);
  pulse('shockorb');assert.equal(k.stun,2.25);
});

test('Reflection of a field lasts until exit, then the same field can affect Vitra',()=>{
  const {a,k,cast}=game();k.Q=1;cast('Q');
  const field={};
  for(let i=0;i<20;i++) assert(!fieldContact(field,a,'quicksand',true));
  assert(!fieldContact(field,a,'quicksand',false));
  assert(fieldContact(field,a,'quicksand',true));
});

test('Prism blinds allies, enemies and self only when facing an unobstructed flash',()=>{
  const {a,b,c,d,pulse,walls}=game();
  for(const p of [a,b,c,d]) p.x=0;
  d.lookYaw=Math.PI;
  pulse('prism');
  assert.deepEqual([a,b,c,d].map(p=>p.kit.flash),[2.25,2.25,2.25,0]);
  d.lookYaw=0;walls.push(new Box3(new Vector3(-1,0,-1.2),new Vector3(1,4,-1)));
  pulse('prism');assert.equal(d.kit.flash,0);
});

for(const bounce of [false,true]) test('Prism starts fuse at contact '+(bounce?2:1),()=>{
  const {a,s,k,cast,tick,walls}=game();
  walls.push(new Box3(new Vector3(-5,0,-3),new Vector3(5,5,-2.95)));
  k.C=1;assert(cast('C',bounce));
  const o=s.owned(a,'prism');
  tick(.2);
  if(bounce) {
    assert.equal(o.bounces,1);assert(o.flying && o.velocity.z>0);assert.equal(o.fuse,undefined);
  } else assert(!o.flying && o.fuse>0);
  for(let i=0;i<240 && o.flying;i++) tick(1/120);
  assert(!o.flying);assert.equal(o.bounces||0,+bounce);
  tick(o.fuse-1/120);assert(s.objects.has(o));tick(1/120);assert(!s.objects.has(o));
});

test('The bounce bubble changes both ways and the anchor prompt survives an empty slot',()=>{
  const {a,k,s,cast}=game(),node={},update=abilityBar(node);
  k.C=1;
  for(const bounce of [false,true,false]) {
    update(a,s,{kind:'prism',key:'C',bounce});
    assert(node.innerHTML.includes('data-action="'+(bounce?'bounceOn':'bounce')+'"'));
  }
  cast('E');update(a,s);assert(node.innerHTML.includes('↻'));
});

test('An anchor is personal and indestructible, and recall keeps a newly earned charge',()=>{
  const {a,d,k,s,cast,tick}=game();
  assert(cast('E'));const mark=s.owned(a,'anchor');
  s.hitObject(mark,999,1-mark.owner.team);assert(s.objects.has(mark));
  a.x=8;assert(s.cast(d,'E',0,0));assert.equal(d.x,3);
  pointFor(a,'kill');assert.equal(k.E,0);pointFor(a,'kill');assert.equal(k.E,1);
  assert(cast('E'));assert.equal(a.x,0);assert.equal(k.E,1);assert(!s.objects.has(mark));
  cast('E');tick(10);assert(!s.owned(a,'anchor'));assert(!cast('E'));
});

test('Wave roots the caster, pings only swept enemies and doubles damage once for four seconds',()=>{
  const {a,b,c,d,k,s,cast,tick}=game();
  k.X=8;b.x=12.5*metre;d.x=12.51*metre;
  assert(cast('X'));assert.equal(pace(a),0);assert(!cast('E'));
  tick(2.24);assert.equal(s.blasts.size,0);
  tick(.01);assert.equal(pace(a),1);assert.equal(s.blasts.size,1);
  tick(.59);assert.equal(b.kit.weak,0);
  tick(.01);assert.equal(b.kit.weak,4);
  assert.deepEqual([a,c,d].map(p=>p.kit.weak),[0,0,0]);
  assert.equal(b.hp,100);assert.equal(b.kit.reveal,0);
  assert.equal(s.pings.size,1);assert.equal([...s.pings][0].team,a.team);
  applyDamage(b,20);assert.equal(b.hp,60);
  tick(1);assert.equal(s.pings.size,0);tick(3);
  applyDamage(b,20);assert.equal(b.hp,40);
});

test('Death during charge cancels the wave and deletes the return point',()=>{
  const {s,a,k,cast,tick}=game();k.X=8;cast('E');cast('X');a.hp=0;tick(2.6);
  assert.equal(s.objects.size,0);assert.equal(s.blasts.size,0);assert.equal(k.channel,0);
});

test('Reflect frees the hand after the fist, even if the shield breaks early',async()=>{
  const {handsBusy}=await import('../src/agents/hand-actions.js');
  const {a,k,cast,pulse,tick}=game();
  k.Q=1;assert(cast('Q'));assert(handsBusy(a));
  pulse('shockorb');assert(!k.reflect);
  tick(.33);assert(handsBusy(a));
  tick(.01);assert(!handsBusy(a));
  assert(cast('E'));assert.equal(k.lightRecall,false);
  tick(.6);assert(cast('E'));assert(k.lightRecall && k.lightAge===0);
});

test('Prism has no release delay, X charges from the click even during draw',async()=>{
  const {castMotion}=await import('../src/agents/cast-motion.js');
  const {chargeValue}=await import('../src/agents/vitra/vitra-optics.js');
  const prism=castMotion('prism');
  prism.advance(.5,()=>true);prism.commit();
  prism.advance(0,()=>true);assert(prism.spent);
  for(const delay of [.03,1.5]){
    const wave=castMotion('optic');
    wave.advance(delay,()=>true);
    assert.equal(chargeValue(wave.sample()),0);
    wave.commit(true);
    wave.advance(1.125,()=>true);
    assert.equal(chargeValue(wave.sample()),.5);
    wave.advance(1.125,()=>true);
    assert.equal(chargeValue(wave.sample()),1);
    assert.equal(wave.advance(.24,()=>true),false);
  }
});

test('The anchor stays fixed under the spinning crystal and both recall effects expire',async()=>{
  const {anchorView,refraction}=await import('../src/agents/vitra/vitra-optics.js');
  const o={x:3,y:1,z:-4,age:0};
  const marker=anchorView(o),crystal=marker.children[0];
  const y=crystal.position.y;
  o.age=.4;marker.userData.animate();
  assert.notEqual(crystal.position.y,y);assert(crystal.rotation.y>0);
  assert.deepEqual(marker.position.toArray(),[3,1,-4]);
  marker.userData.dispose();
  for(const arrive of [true,false]){
    const g=refraction(o,arrive);
    g.userData.sample(g.userData.duration);
    assert.equal(g.getObjectByName('ReflectDiamond').material.uniforms.power.value,0);
    g.userData.dispose();
  }
});
