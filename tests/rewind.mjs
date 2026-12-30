import test from 'node:test';
import assert from 'node:assert/strict';
import * as module from 'node:module';
import {readFileSync} from 'node:fs';
import {rewindBM93R,rewindMP5} from '../src/weapons/skin-choice.js';
import {bindWeaponCues,synthesize} from '../src/audio/weapon-audio.js';
import {gripSurface} from './grip-surface.js';
import {createHandMotion} from '../src/agents/hand-motion.js';
import {rewindInspect,inspectDuration} from '../src/weapons/rewind-inspect.js';
import {rewindMeter} from '../src/weapons/rewind-meter.js';

test('Only Rewind flashes on shots and each cassette contact, with no idle pulses',t=>{
  let now=0;
  t.mock.method(performance,'now',()=>now);
  const events=[],meter=rewindMeter(),other=rewindMeter();
  const motion={slot:2,weaponId:'bm93r',rewind:meter};
  const data={level:{},phase:{}};
  bindWeaponCues(motion,name=>events.push(name));
  motion.onInterval('Draw',0,1);
  meter.read(data);
  assert.equal(data.level.value,0);
  events.length=0;
  let phase;
  for(let i=0;i<3;i++) {
    motion.onInterval('Fire',-1,0);
    motion.onInterval('Fire',0,.08);
    meter.read(data);
    assert.equal(data.level.value,1);
    assert.notEqual(data.phase.value,phase);
    phase=data.phase.value;
    now+=1000/11.75;
    meter.read(data);
    assert(data.level.value<.6);
  }
  assert.deepEqual(events.splice(0),['pistol','pistol','pistol']);
  other.read(data);
  assert.equal(data.level.value,0);
  let before=0;
  for(const time of [.27,.35,1.08,1.34,1.58,1.77]) {
    now+=1000*(time-before);
    motion.onInterval('Reload',before,time);
    meter.read(data);
    assert(data.level.value>.6);
    before=time;
  }
  assert.deepEqual(events,['tapeEject','tapeLift','tapeSlide','tapeSeat','rack','lock']);
  for(const cue of events.slice(0,4)) {
    const samples=synthesize(cue,44100,'bm93r');
    assert(samples.every(Number.isFinite) && samples.some(x=>Math.abs(x)>.05));
  }
  now+=1000;
  meter.read(data);
  assert(data.level.value<.001);
  events.length=0;
  motion.rewind=null;
  motion.onInterval('Reload',0,2);
  assert.deepEqual(events,['catch','remove','slide','seat','rack','lock']);
});

test('Rewind MP5 responds to automatic fire and the six left-handed reload cues',()=>{
  const events=[],pulses=[];
  const motion={slot:1,weaponId:'mp5',rewind:{pulse:name=>pulses.push(name)}};
  bindWeaponCues(motion,name=>events.push(name));
  motion.onInterval('AKDraw',0,1);
  assert.deepEqual(pulses,[]);
  events.length=0;
  for(let i=0;i<30;i++) motion.onInterval('AKFire',-1,0);
  motion.onInterval('AKReload',0,1.7);
  motion.onInterval('AKReload',1.7,2.216);
  assert.deepEqual(events,[...Array(30).fill('rifle'),'tapeEject','tapeLift','tapeSlide','tapeSeat','rack','lock']);
  assert.deepEqual(pulses,events);
  motion.rewind=null;
  events.length=0;
  motion.onInterval('AKReload',0,2.216);
  assert.deepEqual(events,['catch','remove','slide','seat','rack','lock']);
});

test('Only first-person Rewind meters animate and both magazine pivots retain the cassette',
  {skip:!module.registerHooks},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {bindArsenal,restWeapon}=await import('../src/weapons/armory-models.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    }
    assert.equal(rewindBM93R.price,4900);
    const assets=await Promise.all(['Hands','WeaponDriver','Arsenal',rewindBM93R.model].map(load));
    const [hands,body,stock,asset]=assets.map(a=>a.scene);
    const parts={skins:{bm93r:asset.getObjectByName('USP')},getObjectByName:n=>stock.getObjectByName(n)};
    const motion=createHandMotion(assets[0]),inspect=rewindInspect(hands);
    const actor={motion,guns:{2:{id:'bm93r',skin:rewindBM93R.id}}};
    bindArsenal(actor,{stock,variants:new Map([[rewindBM93R.id,parts]])},hands,body);
    motion.equip(2,true);
    motion.advance(2);
    actor.motion.rewind.pulse('pistol');
    for(const rig of [hands,body]) {
      const panel=rig.getObjectByName('Signal');
      assert.equal(!!panel.material.isShaderMaterial,rig===hands);
      if(rig===hands) {
        panel.onBeforeRender();
        assert(panel.material.uniforms.level.value>0);
      }
      for(const pivot of ['Magazine','FreshMagazine'])
        assert(rig.getObjectByName(pivot).getObjectByName('bm93rExtension'));
    }
    await t.test('Rewind clears each glove and Vitra retains contact through inspect and reload',async()=>{
      const {sleeves}=await import('../src/agents/uniforms.js');
      const {heroes}=await import('../src/agents/agents.js');
      const pistol=hands.getObjectByName('USP');
      for(const hero of heroes) {
        sleeves(hands,hero,await load(hero+'Arms'));
        const right=hands.getObjectByName(hero+'GloveR'),left=hands.getObjectByName(hero+'GloveL');
        for(const t of hero==='Vitra'?[0,.76,1.59,2.13,2.58,3.32]:[0]) {
          const undo=inspect.pose(t);
          hands.updateMatrixWorld(true);
          const check=gripSurface(pistol);
          for(const glove of t?[right]:[right,left]) {
            const {collisions,gap}=check(glove);
            assert.deepEqual(collisions,{},glove.name+' inspect '+t);
            for(const digit of ['thumb','index','middle','ring','little'])
              assert(gap[digit]<.0015,glove.name+' '+digit+' lost contact');
          }
          undo?.();
        }
        for(const t of hero==='Vitra'?[.59,.61,.67,.73,.85,1.08,1.3,1.44,1.52,1.58,1.63,1.7,1.78,1.85,1.92]:[1.08,1.65]) {
          motion.play('Reload',t);
          hands.updateMatrixWorld(true);
          const {collisions,gap}=gripSurface(pistol,'device')(left,'L');
          assert.deepEqual(collisions,{},hero+' reload '+t);
          if((t>=.67 && t<1.34) || (t>=1.58 && t<=1.7))
            assert(Math.min(...Object.values(gap))<.004,hero+' missed contact at '+t);
        }
        motion.reset();
      }
    });
    const drop=restWeapon(hands,'bm93r',parts);
    assert(!drop.getObjectByName('Signal').material.isShaderMaterial);
    const pivot=hands.getObjectByName('Presentation'),support=hands.getObjectByName('SupportHand');
    const original=pivot.position.clone(),base=pivot.quaternion.clone(),off=support.position.clone();
    for(const interrupt of ['Fire','Reload','ability','timeout']) {
      inspect.begin(motion);
      inspect.advance(motion,.94,false);
      const restore=inspect.show();
      assert(pivot.position.distanceTo(original)>.05);
      assert.equal(motion.fireBlocked,false);
      restore();
      assert(pivot.position.equals(original) && pivot.quaternion.equals(base) && support.position.equals(off));
      if(['Fire','Reload'].includes(interrupt)) motion.play(interrupt);
      inspect.advance(motion,interrupt==='timeout'?inspectDuration:.01,interrupt==='ability');
      assert.equal(inspect.show(),undefined);
      motion.advance(3);
    }
    inspect.begin(motion);
    motion.equip(3);
    inspect.advance(motion,.05,false);
    assert.equal(inspect.show(),undefined);
    actor.guns[2].skin=null;
    motion.equip(2,true);motion.advance(2);
    assert.equal(actor.motion.rewind,null);
    inspect.begin(motion);inspect.advance(motion,.5,false);
    assert.equal(inspect.show(),undefined);
    for(const rig of [hands,body]) assert(!rig.getObjectByName('Signal'));

    await t.test('MP5 keeps its moving parts and supports two-handed inspect on Y',async()=>{
      const {sleeves}=await import('../src/agents/uniforms.js');
      const {heroes}=await import('../src/agents/agents.js');
      assert.equal(rewindMP5.price,4900);
      const finish=(await load(rewindMP5.model)).scene.getObjectByName('AK47');
      const library={skins:{mp5:finish},getObjectByName:n=>stock.getObjectByName(n)};
      const gun=actor.guns[1]={id:'mp5',skin:rewindMP5.id};
      bindArsenal(actor,{stock,variants:new Map([[rewindMP5.id,library]])},hands,body);
      motion.equip(1,true);
      motion.advance(2);
      assert.equal(motion.active,'AKHold');
      const rifle=hands.getObjectByName('AK47');
      for(const rig of [hands,body]) {
        const panel=rig.getObjectByName('Signal');
        assert.equal(!!panel.material.isShaderMaterial,rig===hands);
        if(rig===hands) {
          motion.rewind.pulse('rifle');
          panel.onBeforeRender();
          assert(panel.material.uniforms.level.value>.5);
        }
        for(const name of ['AKMagazine','AKFreshMagazine','LeftCharge'])
          assert(rig.getObjectByName(name).children.some(o=>o.userData.variant));
      }
      const rest=restWeapon(hands,'mp5',library);
      assert(rest.getObjectByName('mp5Body') && !rest.getObjectByName('Signal').material.isShaderMaterial);
      for(const hero of heroes) {
        sleeves(hands,hero,await load(hero+'Arms'));
        const left=hands.getObjectByName(hero+'GloveL'),right=hands.getObjectByName(hero+'GloveR');
        motion.play('AKHold');
        for(const t of hero==='Vitra'?[0,.82,1.62,2.44,3.56]:[1.14]) {
          const restore=inspect.pose(t,'mp5');
          hands.updateMatrixWorld(true);
          for(const [glove,region] of [[right,'rear'],[left,'default']]) {
            const {collisions,gap}=gripSurface(rifle,region)(glove);
            assert.deepEqual(collisions,{},hero+' inspect '+t);
            for(const digit of ['thumb','index','middle','ring','little'])
              assert(gap[digit]<.0015,glove.name+' '+digit+' lost contact');
          }
          restore?.();
        }
        for(const t of hero==='Vitra'||hero==='Myth'?[.06,.2,.39,.54,1.51,1.76,1.957,2.07,2.15,2.28,2.397]:[.54,1.51,1.96,2.07]) {
          motion.play('AKReload',t);
          hands.updateMatrixWorld(true);
          const {collisions,gap}=gripSurface(rifle)(left,'L');
          assert.deepEqual(collisions,{},hero+' reload '+t);
          if(t===.54 || t===1.51)
            for(const digit of ['thumb','index','middle','ring','little'])
              assert(gap[digit]<.0015,hero+' '+digit+' missed magazine '+t);
          if(t===2.07) assert(gap.index<.0015,hero+' missed charging handle');
        }
        motion.play('AKDraw',.45);
        hands.updateMatrixWorld(true);
        const contact=gripSurface(rifle)(left,'L');
        assert.deepEqual(contact.collisions,{},hero+' draw');
        assert(contact.gap.index<.0015,hero+' missed handle during draw');
      }
      for(const action of ['AKFire','AKReload']) {
        motion.play('AKHold');
        inspect.begin(motion);
        inspect.advance(motion,.87,false);
        const restore=inspect.show();
        assert.equal(typeof restore,'function');
        restore();
        motion.play(action);
        inspect.advance(motion,.01,false);
        assert.equal(inspect.show(),undefined);
      }
      gun.skin=null;
      motion.equip(1,true);
      motion.advance(2);
      assert.equal(motion.rewind,null);
      inspect.begin(motion);inspect.advance(motion,.5,false);
      assert.equal(inspect.show(),undefined);
      for(const rig of [hands,body]) assert(!rig.getObjectByName('Signal'));
    });
  });
