import {handsBusy} from '../src/agents/hand-actions.js';
import {fireGun,reload} from '../src/weapons/inventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,Quaternion,Group} from '../vendor/three.module.min.js';
import {startKit,purchaseSkill,full} from '../src/agents/agents.js';
import {createSkills,metre} from '../src/agents/skills.js';
import {createArena} from '../src/maps/arena.js';
import {Recoil} from '../src/weapons/recoil.js';
import {createDevice} from '../src/effects/skill-view.js';
import {faceMask,faceEffects} from '../src/effects/face-effects.js';
import {inWild} from '../src/agents/amore/amore.js';
import {limitedSight,viewKit} from '../src/effects/remote-effects.js';
import {effectFraction} from '../src/effects/status-effects.js';

function demo(onDetect) {
  const layout={walls:[[0,12,10,.2,4]],bounds:[40,40],spawns:[]};
  const arena=createArena(layout);
  const walls=[new Box3(new Vector3(-5,0,11.9),new Vector3(5,4,12.1))];
  const roster=['Amore','Scout','Dune','Miro'].map((hero,i)=>{
    const p={hero,x:i?10:0,z:16,team:i===1||i===2?1:0,hp:100,height:0,duck:0,cash:800};
    startKit(p,true,true);return p;
  });
  const [a,b,c,ally]=roster;
  const s=createSkills({roster,walls,arena,layout,onDetect,fx(){},sound(){}});
  function step(t,buy=false) {
    while(t>1e-8) {const dt=Math.min(.01,t);s.tick(dt,buy);t-=dt;}
  }
  const cast=(key,buy=false,pitch=0)=>s.cast(a,key,0,pitch,buy);
  return {s,step,cast,a,b,c,ally,walls};
}

test('Calm frees the right hand for 800 ms and reduces spread for six seconds',()=>{
  const {a,step,cast}=demo(),kick=new Recoil();
  assert(purchaseSkill(a,'Q'));assert.equal(a.cash,550);
  assert(!cast('Q',true));assert(cast('Q'));
  kick.advance(.01,6.6);
  assert.equal(kick.spread('ak',false,a.kit),kick.spread('ak',false)*.35);
  assert.equal(a.kit.calm,6);
  step(.79);assert(handsBusy(a));assert(!fireGun(a));reload(a);
  step(.01);assert(!handsBusy(a));
  step(5.19);assert.equal(kick.spread('ak',false,a.kit),kick.spread('ak',false)*.35);
  step(.011);assert.equal(a.kit.calm,0);
  const shot=kit=>{const r=new Recoil();r.fire('ak',false,new Vector3(),new Quaternion(),Math.random,kit);return r;};
  const high=shot({intoxicated:2}),normal=shot({});
  assert(Math.abs(high.peakPitch/normal.peakPitch-1.65)<1e-6);
  assert(Math.abs(high.peakYaw/normal.peakYaw-1.65)<1e-6);
});

test('Atomizer arms during setup, locks in its cone and fires separate jets every five seconds',()=>{
  const {a,b,c,step,cast,s,ally}=demo();
  assert(purchaseSkill(a,'C'));assert(!cast('C',true,.36));
  assert(cast('C',true));a.x=-8;
  Object.assign(b,{x:0,z:21});Object.assign(c,{x:3,z:20});
  const o=s.owned(a,'atomizer');
  assert.equal(o.hp,40);
  const device=createDevice(o),led=device.getObjectByName('ArmLight');
  step(.99);assert(!o.locks);
  device.userData.animate();assert.equal(led.material.color.getHex(),0xff1936);
  step(.01);assert.equal(o.locks.size,2);
  device.userData.animate();assert.equal(led.material.color.getHex(),0x36ff94);
  o.disabled=1;device.userData.animate();assert.equal(led.material.color.getHex(),0xff1936);
  o.disabled=0;
  step(1.49);assert(!s.owned(a,'oilJet'));
  step(.01);assert.equal(s.objects.size,3);
  const jet=s.owned(a,'oilJet'),before=new Vector3().copy(jet);
  step(.1);assert(Math.abs(before.distanceTo(jet)-1.8*metre)<1e-6);
  step(.4);
  for(const p of [b,c]) assert(p.kit.flash>1.8 && p.kit.reveal>1.8);
  step(4.49);assert(!s.owned(a,'oilJet'));step(.01);
  assert(s.owned(a,'oilJet'));
  Object.assign(ally,{x:0,z:17,lookYaw:Math.PI});
  step(.5);assert(ally.kit.flash && !ally.kit.reveal);
  assert(!b.kit.flash && c.kit.flash);
  s.hitObject(o,39,1-o.owner.team);assert.equal(o.hp,1);
  s.hitObject(o,1,1-o.owner.team);assert(!s.owned(a,'atomizer'));
});

test('Atomizer rejects out-of-cone and out-of-range targets, and cover stops an airborne shot',()=>{
  const {a,b,c,s,step,cast,walls}=demo();
  purchaseSkill(a,'C');assert(cast('C'));a.x=9;
  b.x=6;c.x=0;c.z=26;
  step(1);assert.equal(s.owned(a,'atomizer').locks.size,0);
  b.x=0;b.z=19;step(1.52);assert(s.owned(a,'oilJet'));
  walls.push(new Box3(new Vector3(-1,0,14),new Vector3(1,2,14.08)));
  step(.5);assert(!s.owned(a,'oilJet'));assert.equal(b.kit.flash,0);
});

test('Perfume activates remotely once, debuffs entries only and starts cooldown at expiry',()=>{
  const {a,b,c,s,step,cast,ally}=demo();
  assert(cast('E',true,-.8));const o=s.owned(a,'perfume');
  for(const q of [a,b,c,ally]) Object.assign(q,{x:o.x,z:o.z});
  b.hero='Amore';
  step(.5,true);assert.equal(o.kind,'perfume');
  assert(!cast('E',true));step(2,true);assert(!o.trigger);
  step(.1);assert.equal(o.kind,'perfume');assert(!b.kit.intoxicated);
  assert(cast('E'));assert(!cast('E'));
  step(.44);assert(!b.kit.intoxicated);
  step(.01);assert.equal(o.kind,'smoke');
  assert.equal(o.radius,2.75*metre);
  assert.equal(a.kit.intoxicated,0);
  for(const q of [b,c,ally]) assert.equal(q.kit.intoxicated,2.25);
  step(2.3);assert(!b.kit.intoxicated);
  b.x=5;step(.1);b.x=0;step(.01);assert.equal(b.kit.intoxicated,2.25);step(.09);
  step(13.49);assert.equal(a.kit.cooldown,0);
  step(.01);assert.equal(a.kit.cooldown,45);assert.equal(s.objects.size,0);
  s.tick(45,false);assert.equal(a.kit.E,1);
});

test('Wild Mist grows for four seconds with clipped geometry, universal nearsight and enemy-only paranoia, and a two second death fade',()=>{
  const {a,b,c,ally,s,step,cast}=demo();
  assert.equal(full(a),9);
  a.kit.X=8;assert(!cast('X'));a.kit.X=9;assert(!cast('X',true));assert(cast('X'));
  const o=s.owned(a,'wild');const view=createDevice(o);
  Object.assign(c,{x:0,z:11});step(2);assert(Math.abs(o.reach/metre-7.5)<1e-6);
  assert.equal(b.kit.paranoia,0);
  step(2);view.userData.animate();
  assert.equal(o.h,2.75*metre);assert(Math.abs(o.reach/metre-15)<1e-6);
  assert(!inWild(o,10,3.1,16));
  assert(!inWild(o,0,1,11));assert(!c.kit.nearsight);
  assert.equal(b.kit.paranoia,2);assert.equal(b.kit.nearsight,2);
  for(const p of [a,ally]) {
    assert(limitedSight(p));
    assert.equal(effectFraction(p,'nearsight'),1);
    assert(faceMask(p)&8);
    assert.equal(p.kit.paranoia,0);
  }
  const eye={x:0,y:1.6,z:16};
  assert(!s.blocked(eye,{...eye,x:7*metre},a));
  assert(s.blocked(eye,{...eye,x:7.01*metre},a));
  ally.x=18;
  b.x=18;step(.01);
  assert(!limitedSight(ally));assert.equal(effectFraction(ally,'nearsight'),0);
  assert.equal(faceMask(ally)&8,0);
  assert(limitedSight(b)&&b.kit.paranoia>0);
  step(1.98);assert(b.kit.paranoia>0);step(.01);assert(!b.kit.paranoia);
  assert.equal(ally.kit.nearsight,0);
  assert(limitedSight(a));
  ally.x=10;step(.01);assert(limitedSight(ally));
  a.hp=0;step(1);assert(Math.abs(o.opacity-.5)<1e-6);
  step(1);assert(!s.owned(a,'wild'));assert(!limitedSight(ally));view.userData.dispose();
});

test('Wild Mist respects a reflected entry and preserves overlapping sandstorm time at round end',()=>{
  const {a,c,ally,s,cast,step}=demo();
  a.kit.X=9;assert(cast('X'));
  ally.kit.reflect=8;
  step(4);
  assert(!ally.kit.reflect && !limitedSight(ally));
  ally.x=23;step(.01);ally.x=10;step(.01);
  assert(limitedSight(ally));
  c.kit.X=8;assert(s.cast(c,'X',0,0,false));
  a.x=-2;step(.01);
  assert.equal(a.kit.stormSource,c);
  step(1);
  assert.equal(effectFraction(a,'nearsight'),1);
  assert(Math.abs(a.kit.nearsight-1.5)<1e-6);
  s.endRound();
  assert(Math.abs(a.kit.nearsight-1.5)<1e-6);
  assert.equal(a.kit.nearsightDuration,2.5);
  assert.equal(ally.kit.nearsight,0);
});

test('Face effects stack independently, and healing only shows while health rises',()=>{
  const p={hp:55,kit:{flash:1,stun:1,deaf:1,nearsight:1,boost:true,haste:1}};
  assert.equal(faceMask(p),63);
  p.kit.regen=.5;assert.equal(faceMask(p),47);
  p.kit.regen=0;p.hp=100;assert.equal(faceMask(p),47);
  p.hp=0;assert.equal(faceMask(p),0);
});

test('A round ending clears the mist and restores team recognition',()=>{
  const {a,b,ally,step,s,cast}=demo();
  a.kit.X=9;assert(cast('X'));step(4);assert(b.kit.paranoia);
  s.endRound();
  assert(!b.kit.paranoia && !b.kit.nearsight);
  assert(!limitedSight(a) && !limitedSight(ally));
  assert(!s.owned(a,'wild'));
});

test('Badges follow crouching heads and disappear behind cover, inside opposing smoke, and on death',t=>{
  const {s,b,a}=demo(),world=new Group(),head=new Group();
  const ctx=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document;});
  b.group=new Group();head.name='Head';b.group.add(head);b.model={scene:b.group};
  b.kit.stun=1;
  const update=faceEffects(world),cam={position:new Vector3(0,1.68,18)};
  const draw=(buy=false)=>{update([b],a,cam,.1,s,buy);return world.children[0];};
  head.position.set(0,1.59,16);const badge=draw();
  assert(badge.visible && badge.material.depthTest);
  const standing=badge.position.y;
  head.position.y-=.44;assert(draw().position.y<standing-.35);
  assert(!draw(true).visible);
  head.position.z=10;assert(!draw().visible);
  head.position.z=16;
  s.objects.add({kind:'smoke',x:0,y:1,z:16,radius:1,age:1});
  assert(!draw().visible);s.objects.clear();assert(draw().visible);
  b.hp=0;assert(!draw().visible);
});

test('Amoré reports confirmed enemies once per volley, not a lock or an intercepted shot',()=>{
  const calls=[];
  const {a,b,c,ally,step,cast}=demo((p,key)=>calls.push([p,key]));
  purchaseSkill(a,'C');assert(cast('C'));a.x=-9;
  Object.assign(b,{x:0,z:21});Object.assign(c,{x:3,z:20});
  step(2.51);assert.equal(calls.length,0);
  step(.7);assert.deepEqual(calls,[[a,'c-detect']]);
  c.x=18;ally.x=0;ally.z=17;
  step(5);assert(ally.kit.flash);assert.equal(calls.length,1);
  ally.x=-12;step(5);
  assert.deepEqual(calls,[[a,'c-detect'],[a,'c-detect']]);
});

test('Smoke compositor selects the red rim by observer and preserves the fade clock',async()=>{
  const {createSmokePass,smokeOpacity}=await import('../src/effects/smoke.js');
  let timing;
  const renderer={capabilities:{isWebGL2:true},setRenderTarget(){},clear(){},getDrawingBufferSize:v=>v.set(128,96),
    render(scene){if(scene.children) timing=scene.children[0].material.uniforms.timing.value;}};
  const pass=createSmokePass(renderer);
  for(const kind of ['sand','perfume','standard']) {
    const objs=[0,1].map(team=>({kind:'smoke',x:0,y:0,z:0,owner:{team},radius:3,age:11.9,duration:12,[kind]:true}));
    for(const team of [0,1]) {
      pass({}, {},objs,0,false,team);
      assert.equal(timing[3],team);assert.equal(timing[7],1-team);
      assert(Math.abs(timing[1]-smokeOpacity(11.9,12))<1e-6);
      assert.equal(timing[1],timing[5]);
    }
  }
});

test('Spectating an ally skips the fallen local player and keeps other face effects working',t=>{
  const {s,a,ally,b}=demo(),world=new Group();
  // The player model is attached directly to the scene. Only bots have a group.
  a.model={scene:new Group()};a.hp=0;a.kit.flash=1;
  for(const bot of [ally,b]) {
    bot.group=new Group();bot.model={scene:new Group()};bot.group.add(bot.model.scene);
  }
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},
    {get:(obj,key)=>obj[key]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document;});
  const draw=faceEffects(world),camera={position:new Vector3(0,1.68,18)};
  b.x=0;b.kit.flash=1;
  draw([a,ally,b],ally,camera,.016,s,false);
  assert.equal(world.children.length,1);
  assert(world.children[0].visible);
  ally.hp=0;
  draw([a,ally,b],a,camera,.016,s,false);
  assert(world.children[0].visible);
  a.hp=100;
  draw([a,ally,b],a,camera,.016,s,true);
  assert(!world.children[0].visible);
});

test('Diffuser blooms from the nozzle during its fuse, with no early debuff, and joins the usual smoke fade',async()=>{
  const {smokeOpacity,perfumeDelay,perfumeDuration,centreHeight}=await import('../src/effects/smoke.js');
  const {a,b,s,cast,step}=demo();
  assert(cast('E',false,-.8));
  const o=s.owned(a,'perfume'),device=createDevice(o);
  Object.assign(b,{x:o.x,z:o.z});
  device.userData.animate(.01,a);
  assert(!device.getObjectByName('RoseBloom'));
  assert(cast('E'));
  let radius=0,opacity=0;
  for(let i=0;i<4;i++){
    step(.11);device.userData.animate(.11,b);
    const cloud=device.getObjectByName('RoseBloom'),u=cloud.material.uniforms;
    assert(cloud.scale.x>radius && cloud.scale.x<o.radius);
    assert(u.opacity.value>opacity && u.opacity.value<1);
    assert.equal(u.hostile.value,1);
    radius=cloud.scale.x;opacity=u.opacity.value;
    assert(!b.kit.intoxicated);
  }
  assert(radius>o.radius*.99);
  step(perfumeDelay-.44);
  assert.equal(o.kind,'smoke');assert.equal(o.duration,perfumeDuration);
  assert.equal(b.kit.intoxicated,2.25);
  const live=createDevice(o).children[0];
  assert.equal(live.position.y,centreHeight);assert.equal(live.scale.x,o.radius);
  step(14);assert(o.warned);
  assert(Math.abs(smokeOpacity(15.825,o.duration)-.5)<1e-6);
  assert.equal(smokeOpacity(16,o.duration),0);
  device.userData.dispose();
});

test('Wild Mist expires at 20 s including growth, even if death starts a late fade',()=>{
  for(const alive of [true,false]) {
    const {a,s,ally,b,step,cast}=demo();
    a.kit.X=9;
    assert(cast('X'));
    step(19);
    if(!alive) a.hp=0;
    step(.99);
    assert(s.owned(a,'wild'));
    assert(limitedSight(ally));
    step(.01);
    assert(!s.owned(a,'wild'));
    assert(!limitedSight(a)&&!limitedSight(ally));
    assert(limitedSight(b)&&b.kit.paranoia>0);
  }
});

test('Oil fully blinds on contact from behind and refreshes the entire duration on a second hit',()=>{
  const {s,step,a,b}=demo();
  Object.assign(b,{x:0,z:18,lookYaw:0});
  const spray=()=>{
    s.objects.add({kind:'oilJet',owner:a,key:'C',x:0,y:1.2,z:18.32,dir:new Vector3(0,0,-1),left:8,age:0});
    step(.01);
    assert.equal(b.kit.flashSource,'atomizer');
    assert.equal(b.kit.flash,2.25);
    assert.equal(b.kit.flashDuration,2.25);
  };
  spray();step(1.4);spray();
  step(2.01);assert(!b.kit.reveal && b.kit.flash>0);
  step(.24);assert.equal(b.kit.flash,0);
});

test('Leaving friendly mist removes only that field, including the caster and the remote feed',()=>{
  const {a,ally,s,cast,step}=demo();
  a.kit.X=9;assert(cast('X'));step(4);
  assert(limitedSight(a));
  a.x=22;step(.01);assert(!limitedSight(a));assert(!a.kit.paranoia);
  a.x=0;step(.01);assert(limitedSight(a));assert(!a.kit.paranoia);
  Object.assign(ally.kit,{mistSight:1.5,nearsight:1.5,nearsightDuration:2.5});
  ally.x=22;step(.01);
  assert(limitedSight(ally));assert(Math.abs(ally.kit.nearsight-1.49)<1e-6);
  assert.equal(ally.kit.nearsightDuration,2.5);step(1.5);assert(!limitedSight(ally));
  const remote={kit:a.kit};ally.remote=remote;
  assert(limitedSight(ally));assert(viewKit(ally).wildSight);
  s.remove(s.owned(a,'wild'));
  assert(!limitedSight(ally)&&!limitedSight(a));
});
