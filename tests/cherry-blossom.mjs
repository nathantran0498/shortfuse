import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import {Vector3} from '../vendor/three.module.min.js';
import {heroes} from '../src/agents/agents.js';
import {sleeves} from '../src/agents/uniforms.js';
import {createHandMotion} from '../src/agents/hand-motion.js';
import {noiseKind} from '../src/audio/acoustics.js';
import {bindWeaponCues,synthesize} from '../src/audio/weapon-audio.js';
import {rewindInspect} from '../src/weapons/rewind-inspect.js';
import {gripSurface} from './grip-surface.js';

test('Cherry Blossom times its wind to the draw and keeps the USP suppression radius',()=>{
  const motion={slot:2,weaponId:'usp',blossom:true},events=[];
  bindWeaponCues(motion,cue=>events.push(cue));
  motion.onInterval('Draw',-1,.135);
  motion.onInterval('Draw',.135,.24);
  motion.onInterval('Draw',.24,.78);
  motion.onInterval('Fire',-1,0);
  motion.onInterval('Fire',0,.29);
  motion.onInterval('Reload',0,1.94);
  motion.onInspect(0,3.85);
  assert.deepEqual(events,['blossomWind','blossomRack','blossomLock','blossomShot',
    'catch','remove','slide','blossomSeat','blossomRack','blossomLock','blossomTurn','blossomTurn','blossomTurn']);
  assert.equal(noiseKind('blossomShot','usp'),noiseKind('pistol','usp'));
  assert.equal(noiseKind('blossomWind','usp'),undefined);
  for(const cue of new Set(events)) {
    const samples=synthesize(cue,44100,'usp');
    assert(samples.every(x=>Number.isFinite(x) && Math.abs(x)<=1));
    assert(samples.some(x=>Math.abs(x)>.04),cue);
  }
  events.length=0;
  motion.onInterval('Draw',-1,.41);
  assert.deepEqual(events,[]);
  motion.blossom=false;
  motion.onInterval('Draw',0,.78);
  motion.onInterval('Fire',-1,0);
  assert.deepEqual(events,['lift','rack','lock','pistol']);
});

test('Cherry Blossom follows the first-person USP through draw, reload, inspect and skin swaps',{skip:!module.registerHooks},async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {bindArsenal,restWeapon}=await import('../src/weapons/armory-models.js');
  const loader=new GLTFLoader();
  function load(name) {
    const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  }
  const assets=await Promise.all(['Hands','WeaponDriver','Arsenal','Gilded-Spring-USP-S','Oriental-Pottery-USP-S'].map(load));
  const [hands,body,stock,art,pottery]=assets.map(a=>a.scene);
  const parts={skins:{usp:art.getObjectByName('USP')}};
  const variants=new Map([['cherry',parts],['pottery',{skins:{usp:pottery.getObjectByName('USP')}}]]);
  const motion=createHandMotion(assets[0]),inspect=rewindInspect(hands);
  const actor={motion,guns:{2:{id:'usp',skin:'cherry'}}};
  bindArsenal(actor,{stock,variants},hands,body);
  motion.equip(2,true);
  assert(!body.getObjectByName('BlossomDrift'));
  const petals=hands.getObjectsByProperty('name','BlossomDrift');
  assert.equal(petals.length,1);
  const [flow]=petals,pistol=hands.getObjectByName('USP');
  assert.equal(flow.parent,pistol.getObjectByName('uspBody'));
  // Centres measured on the baked model, in the USP pivot's local frame.
  // Both ends must move with the pistol as the wrist rolls during reload.
  function checkPath() {
    hands.updateMatrixWorld(true);
    const muzzle=pistol.localToWorld(new Vector3(.09278,-.078,-.83930));
    const rear=pistol.localToWorld(new Vector3(.13250,-.078,-.46138));
    assert(flow.localToWorld(new Vector3()).distanceTo(muzzle)<.0005);
    assert(flow.localToWorld(new Vector3(0,0,.38)).distanceTo(rear)<.0005);
  }
  assert(petals.every(p=>p && !p.visible));
  assert(motion.blossom);
  motion.advance(.45);
  assert(flow.visible && flow.material.uniforms.age.value>0);
  checkPath();
  assert(!restWeapon(body,'usp',parts).getObjectByName('BlossomDrift'));
  assert(!inspect.begin(motion));
  motion.advance(.32);
  assert(petals.every(p=>!p.visible));
  motion.advance(.1);
  assert(!rewindInspect(body).begin(motion));
  assert(inspect.begin(motion));
  inspect.advance(motion,.86,false);
  const undo=inspect.show();
  assert(undo);
  assert(flow.visible);
  checkPath();
  assert.equal(flow.material.uniforms.side.value,1);
  undo();
  assert(!flow.visible);
  inspect.advance(motion,1.71,false);
  const reverse=inspect.show();
  assert(flow.visible);
  checkPath();
  assert.equal(flow.material.uniforms.side.value,-1);
  reverse();
  assert(!flow.visible);
  motion.play('Fire');
  inspect.advance(motion,.01,false);
  assert(!inspect.show());
  assert(!flow.visible);
  motion.play('Reload');
  motion.advance(.32);
  assert(!flow.visible);
  motion.advance(.05);
  assert.equal(flow.material.uniforms.side.value,1);
  let progress=0;
  for(const dt of [.09,.42,.55,.22]) {
    motion.advance(dt);
    checkPath();
    assert(flow.visible);
    assert(flow.material.uniforms.age.value>progress);
    progress=flow.material.uniforms.age.value;
  }
  assert(!restWeapon(hands,'usp',parts).getObjectByName('BlossomDrift'));
  motion.advance(.12);
  assert(!flow.visible);
  motion.play('Reload',.8);
  assert(flow.visible);
  motion.play('Fire');
  assert(!flow.visible);
  motion.reset();
  for(const hero of heroes) {
    sleeves(hands,hero,await load(hero+'Arms'));
    const right=hands.getObjectByName(hero+'GloveR'),left=hands.getObjectByName(hero+'GloveL');
    for(const time of [0,.93,2.46]) {
      const undo=inspect.pose(time,'usp');
      hands.updateMatrixWorld(true);
      const check=gripSurface(pistol);
      for(const glove of time?[right]:[right,left]) {
        const {collisions,gap}=check(glove);
        assert.deepEqual(collisions,{},glove.name+' inspect '+time);
        for(const digit of ['thumb','index','middle','ring','little'])
          assert(gap[digit]<.002,glove.name+' '+digit+' lost contact');
      }
      undo?.();
    }
    for(const [clip,time] of [['Draw',.475],['Draw',.5],['Draw',.58],['Draw',.599],['Draw',.75],['Reload',1.08],['Reload',1.65]]) {
      motion.play(clip,time);
      hands.updateMatrixWorld(true);
      const {collisions,gap}=gripSurface(pistol,'device')(left,'L');
      assert.deepEqual(collisions,{},hero+' '+clip+' '+time);
      if(clip==='Reload' || time===.5)
        assert(Math.min(...Object.values(gap))<.004,hero+' missed contact at '+time);
    }
    motion.reset();
  }
  const world=createHandMotion(assets[1]),heard=[];
  bindArsenal({motion:world,guns:actor.guns},{stock,variants},body);
  bindWeaponCues(world,name=>heard.push(name));
  world.equip(2,true);
  world.advance(.48);
  assert(!body.getObjectByName('BlossomDrift'));
  assert(!world.blossom);
  world.advance(.37);
  world.play('Fire');
  assert.deepEqual(heard,['lift','rack','lock','pistol']);
  for(const skin of ['pottery',null]) {
    actor.guns[2].skin=skin;
    motion.equip(2,true);
    motion.advance(1);
    assert(petals.every(p=>!p.parent));
    assert(!motion.blossom);
    assert(!inspect.begin(motion));
    assert.equal(!!pistol.getObjectByName('uspBody'),!!skin);
  }
});
