import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import {heroes} from '../src/agents/agents.js';
import {sleeves} from '../src/agents/uniforms.js';
import {createHandMotion} from '../src/agents/hand-motion.js';
import {noiseKind} from '../src/audio/acoustics.js';
import {bindWeaponCues,synthesize} from '../src/audio/weapon-audio.js';
import {rewindInspect,firecrackerInspectTime} from '../src/weapons/rewind-inspect.js';
import {gripSurface} from './grip-surface.js';

test('Firecracker fits both ACR magazines, the charging handle and each glove', {skip:!module.registerHooks},async t=>{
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
  const [asset,skin,stock]=await Promise.all(['Hands','Gilded-Spring-ACR','Arsenal'].map(load));
  const gun=skin.scene.getObjectByName('AK47');
  assert.equal(gun.userData.weaponId,'acr');
  const hands=asset.scene,primary=hands.getObjectByName('AK47');
  const motion=createHandMotion(asset);
  const body=(await load('WeaponDriver')).scene;
  const library={variants:new Map([['firecracker',{skins:{acr:gun}}]]),stock:stock.scene};
  const actor={motion,guns:{1:{id:'acr',skin:'firecracker'},2:{id:'usp'}}};
  bindArsenal(actor,library,hands,body);
  motion.equip(1,true);
  const inspect=rewindInspect(hands);
  assert.equal(rewindInspect(body).begin(motion),false);
  const mount=hands.getObjectByName('Presentation');
  const world=body.getObjectByName('Presentation');
  const original=world.quaternion.clone();
  assert.equal(primary.userData.firecracker,true);
  for(const hero of heroes) {
    sleeves(hands,hero,await load(hero+'Arms'));
    function check(clip,time,side,socket,region) {
      motion.play(clip,time);
      hands.updateMatrixWorld(true);
      const surface=gripSurface(primary.getObjectByName(socket),region);
      const {collisions,gap}=surface(hands.getObjectByName(hero+'Glove'+side),side);
      const label=[hero,side,clip,time,socket].join(' ');
      assert.deepEqual(collisions,{},label);
      const fingers=socket==='LeftCharge'?['index']:['thumb','index','middle','ring','little'];
      for(const finger of fingers) assert(gap[finger]<.002,label+' '+finger);
    }
    check('AKHold',0,'L','AK47','default');
    check('AKHold',0,'R','AK47','rear');
    check('AKDraw',.5,'L','LeftCharge','device');
    check('AKReload',.5,'L','AKMagazine','device');
    check('AKReload',1.54,'L','AKFreshMagazine','device');
    check('AKReload',2.07,'L','LeftCharge','device');
    motion.play('AKHold');
    const saved=mount.quaternion.clone();
    for(const t of [1.56,3.12]) {
      const undo=inspect.pose(t,'acr');
      assert(!mount.quaternion.equals(saved));
      assert(world.quaternion.equals(original));
      hands.updateMatrixWorld(true);
      for(const side of ['L','R']) {
        const contact=gripSurface(primary,side==='L'?'default':'rear');
        const {collisions,gap}=contact(hands.getObjectByName(hero+'Glove'+side),side);
        assert.deepEqual(collisions,{},hero+' Inspect '+side);
        for(const finger of ['thumb','index','middle','ring','little']) assert(gap[finger]<.002);
      }
      undo();
      assert(mount.quaternion.equals(saved));
    }
  }
  const events=[];
  bindWeaponCues(motion,cue=>events.push(cue));
  motion.play('AKHold');
  assert(inspect.begin(motion));
  for(let i=0;i<48;i++) inspect.advance(motion,.1,false);
  assert.deepEqual(events.splice(0),['firecrackerLift','firecrackerFuse','firecrackerTurn','firecrackerSettle']);
  assert(!inspect.show());
  assert(!inspect.pose(firecrackerInspectTime,'acr'));
  assert(inspect.begin(motion));
  inspect.advance(motion,.25,false);
  assert.deepEqual(events.splice(0),['firecrackerLift']);
  assert(!body.getObjectByName('FirecrackerSparks'));
  assert(!body.getObjectByName('FirecrackerBand'));
  const band=hands.getObjectByName('FirecrackerBand');
  assert.equal(band.parent,primary.getObjectByName('acrBody'));
  const sparks=hands.getObjectsByProperty('name','FirecrackerSparks');
  assert.equal(sparks.length,1);
  assert(sparks.every(m=>!m.visible && m.parent.name==='acrBody'));
  let last=-1;
  const anchors=new Set();
  for(let i=0;i<40;i++) {
    const undo=inspect.show();
    assert(band.visible);
    if(sparks[0].visible) {
      anchors.add(sparks[0].position.z);
      assert(sparks[0].position.z>-.4,'bursts stay on the rifle body');
      const age=sparks[0].material.uniforms.age.value;
      assert(age>=0 && age<.26);
    }
    assert(band.material.uniforms.clock.value>last);
    last=band.material.uniforms.clock.value;
    undo();
    assert(!band.visible && !sparks[0].visible);
    inspect.advance(motion,.1,false);
  }
  assert.deepEqual(events.splice(0),['firecrackerFuse','firecrackerTurn','firecrackerSettle']);
  assert.equal(anchors.size,3);
  // The viewer can seek into a burst or backwards between bursts.
  for(const [time,visible] of [[3.06,true],[1.46,false],[1.63,true],[1.24,true],[.5,false]]) {
    const undo=inspect.pose(time,'acr');
    assert.equal(sparks[0].visible,visible);
    undo();
    assert(!sparks[0].visible);
  }
  // Draw and reload keep the ribbon without any fireworks.
  for(const [clip,offset] of [['AKDraw',.48],['AKReload',1.4]]) {
    motion.play(clip,offset);
    assert(band.visible);
    assert(!sparks[0].visible);
    const dropped=restWeapon(hands,'acr',library.variants.get('firecracker'));
    assert(!dropped.getObjectByName('FirecrackerBand'));
  }
  // Interrupt an active burst with a shot. Neither the initial shot nor
  // a repeated shot should show anything beyond the stock ACR muzzle.
  inspect.advance(motion,0,true);
  motion.play('AKHold');
  assert(inspect.begin(motion));
  inspect.advance(motion,1.24,false);
  const restore=inspect.show();
  assert(sparks[0].visible);
  const dropped=restWeapon(hands,'acr',library.variants.get('firecracker'));
  assert(!dropped.getObjectByName('FirecrackerSparks'));
  restore();
  events.length=0;
  for(let i=0;i<2;i++){
    motion.play('AKFire');
    inspect.advance(motion,.01,false);
    assert(!inspect.show());
    for(const dt of [0,.04,.06]){
      motion.advance(dt);
      assert(!band.visible && !sparks[0].visible);
      assert(!primary.getObjectByName('AKFlash').visible);
    }
  }
  assert.deepEqual(events,['firecrackerShot','firecrackerShot']);
  motion.play('AKReload',1.1);
  assert(band.visible);
  motion.equip(2,true);
  assert(!band.visible);
  assert(sparks.every(m=>!m.visible));
  actor.guns[1].skin=null;
  motion.equip(1,true);
  assert(sparks.every(m=>!m.parent));
  assert(!band.parent);
  assert(!motion.firecracker);
  motion.play('AKHold');
  assert.equal(inspect.begin(motion),false);
  motion.play('AKFire');
  assert.equal(events.at(-1),'rifle');
  assert.equal(primary.userData.firecracker,false);
});

test('Firecracker has one suppressed event per shot and unique reload contacts',()=>{
  const motion={slot:1,weaponId:'acr',firecracker:true},events=[];
  bindWeaponCues(motion,cue=>events.push(cue));
  motion.onInterval('AKFire',-1,0);
  motion.onInterval('AKFire',0,.075);
  motion.onInterval('AKReload',0,2.48);
  assert.deepEqual(events,['firecrackerShot','catch','remove','slide','firecrackerSeat','rack','firecrackerLock']);
  assert.equal(noiseKind(events[0],'acr'),noiseKind('rifle','acr'));
  motion.onInspect(0,firecrackerInspectTime);
  for(const cue of events.filter(name=>name.startsWith('firecracker'))) {
    const samples=synthesize(cue,44100,'acr');
    assert(samples.every(x=>Number.isFinite(x) && Math.abs(x)<=1));
    assert(samples.some(x=>Math.abs(x)>.05),cue);
  }
});
