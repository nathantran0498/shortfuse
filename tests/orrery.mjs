import test from 'node:test';
import assert from 'node:assert/strict';
import * as module from 'node:module';
import {readFileSync} from 'node:fs';
import {orreryM700,orreryM1A,buyGoldsmith,hasGoldsmith,newWallet,readWallet} from '../src/weapons/skin-choice.js';
import {freshGun} from '../src/weapons/loadout.js';
import {fireGun,advanceWeapon,reload,boltEjection} from '../src/weapons/inventory.js';
import {bindWeaponCues,synthesize} from '../src/audio/weapon-audio.js';
import {createHandMotion} from '../src/agents/hand-motion.js';
import {rewindInspect} from '../src/weapons/rewind-inspect.js';
import {orreryDial} from '../src/weapons/orrery.js';
import {gripSurface} from './grip-surface.js';

test('Luna costs 5500 once and equips in the M700 slot',t=>{
  let data=JSON.stringify({...newWallet(),coins:5499});
  const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem(){return data;},setItem(key,value){data=value;}
  }});
  t.after(()=>{
    if(storage) Object.defineProperty(globalThis,'localStorage',storage);
    else delete globalThis.localStorage;
  });
  assert.equal(buyGoldsmith(orreryM700),false);
  data=JSON.stringify({...newWallet(),coins:5500});
  assert(buyGoldsmith(orreryM700));
  assert.equal(readWallet().coins,0);
  assert(hasGoldsmith(orreryM700));
  assert.equal(orreryM700.weapon,'m700');
  assert.equal(buyGoldsmith(orreryM700),false);
});

test('Luna preview counts shots independently, a spectator follows the active gun',()=>{
  const a=orreryDial('m700'),b=orreryDial('m700');
  const motion={weaponId:'m700',slot:1,orrery:a};
  const sounds=[];
  bindWeaponCues(motion,cue=>sounds.push(cue));
  motion.onInterval('AKFire',-1,0);
  motion.onInterval('AKFire',0,.6);
  assert.deepEqual(sounds,['rifle','unlock','lunaRack','return','lunaLock']);
  assert.equal(a.read().ammo,4);
  assert.equal(b.read().ammo,5);
  b.follow=a;
  assert.equal(b.read().ammo,4);
  motion.onInterval('AKReload',0,2.2);
  assert.equal(a.read().ammo,4);
  motion.onInterval('AKReload',2.2,2.4);
  assert.equal(b.read().ammo,5);
  assert(sounds.includes('lunaSeat'));
  for(const cue of ['lunaWind','lunaRack','lunaSeat','lunaLock']) {
    const samples=synthesize(cue,44100,'m700');
    assert(samples.every(Number.isFinite) && samples.some(x=>Math.abs(x)>.05));
  }
});

test('Sol counts twelve shots, restores rays only at lock and keeps the standard rifle report',()=>{
  assert.equal(orreryM1A.price,5500);
  const motion={weaponId:'m1a',slot:1,orrery:orreryDial('m1a')},sounds=[];
  bindWeaponCues(motion,cue=>sounds.push(cue));
  motion.onInspect();
  assert.equal(sounds.pop(),'solWind');
  for(let n=12;n>0;n--) {
    assert.equal(motion.orrery.read().ammo,n);
    motion.onInterval('AKFire',-1,0);
    assert.equal(sounds.pop(),'rifle');
  }
  motion.onInterval('AKReload',0,2.2);
  assert.equal(motion.orrery.read().ammo,0);
  motion.onInterval('AKReload',2.2,2.216);
  assert.equal(motion.orrery.read().ammo,12);
  assert.deepEqual(sounds,['catch','remove','slide','solSeat','solRack','solLock']);
  for(const cue of ['solWind','solRack','solSeat','solLock']) {
    const samples=synthesize(cue,44100,'m1a');
    assert(samples.every(Number.isFinite) && samples.some(x=>Math.abs(x)>.05));
  }
});

for(const item of [orreryM700,orreryM1A]) {
  const id=item.weapon,solar=id==='m1a',capacity=solar?12:5;
  const light=solar?'SolGlints':'LunaGlints';
  test(item.name+' limits animated dials to the hands and clears it on a stock pickup',
  {skip:!module.registerHooks},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {bindArsenal}=await import('../src/weapons/armory-models.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    }
    const assets=await Promise.all(['Hands','WeaponDriver','Arsenal',item.model].map(load));
    const [hands,body,stock,asset]=assets.map(a=>a.scene);
    const parts={skins:{[id]:asset.getObjectByName('AK47')},getObjectByName:n=>stock.getObjectByName(n)};
    const motion=createHandMotion(assets[0]),inspect=rewindInspect(hands);
    const gun={...freshGun(id),skin:item.id,reserve:1};
    const actor={motion,guns:{1:gun},cooldown:0};
    const sounds=[];
    bindArsenal(actor,{stock,variants:new Map([[item.id,parts]])},hands,body);
    bindWeaponCues(motion,cue=>sounds.push(cue));
    motion.equip(1,true);
    motion.advance(2);
    // Sample both cameras at the same instant after the normal bolt pulse.
    const now=performance.now()+1500;
    t.mock.method(performance,'now',()=>now);
    function checkAmmo(n) {
      for(const rig of [hands,body]) {
        const stars=rig.getObjectByName(solar?'SolRays':'LunaStars');
        if(rig===body) {
          assert(!rig.getObjectByName(light));
          assert(!stars.material.isShaderMaterial);
          continue;
        }
        assert(rig.getObjectByName(light).isPoints);
        stars.onBeforeRender();
        assert.equal(stars.material.uniforms.ammo.value,n);
      }
    }
    checkAmmo(capacity);
    const mount=hands.getObjectByName('Presentation');
    const start=mount.quaternion.clone();
    const halo=solar?'Sunlight':'Moonlight';
    // Both rigs use the same inventory. Sample the world *during* the
    // local render, before restore, so a shared inspect clock cannot pass.
    const world=rewindInspect(body);
    assert.equal(world.begin(motion),false);
    assert.equal(world.pose(1.5,id),undefined);
    body.updateMatrixWorld(true);
    const wheels=['OrbitL','OrbitR','NodeL','NodeR','PinionL','PinionR','CrownL','CrownR'];
    hands.updateMatrixWorld(true);
    const resting=wheels.map(key=>hands.getObjectByName(key).matrix.clone());
    const neutral=wheels.map(key=>body.getObjectByName(key).matrix.clone());
    assert(inspect.begin(motion));
    inspect.advance(motion,1.5,false);
    assert.equal(sounds.at(-1),solar?'solWind':'lunaWind');
    const restore=inspect.show();
    hands.updateMatrixWorld(true);
    assert(hands.getObjectByName(halo).visible);
    assert(!body.getObjectByName(halo));
    body.updateMatrixWorld(true);
    for(const [i,key] of wheels.entries())assert(body.getObjectByName(key).matrix.equals(neutral[i]),key);
    assert(!hands.getObjectByName('OrbitL').matrix.equals(resting[0]));
    assert.equal(motion.orrery.read().open,0);
    assert.equal(motion.active,'AKHold');
    checkAmmo(capacity);
    const stars=solar?'SolRays':'LunaStars';
    assert(!body.getObjectByName(stars).material.isShaderMaterial);
    hands.getObjectByName(stars).onBeforeRender();
    assert(hands.getObjectByName(stars).material.uniforms.glint.value>0);
    assert(!mount.quaternion.equals(start));
    restore();
    assert(mount.quaternion.equals(start));
    hands.updateMatrixWorld(true);
    assert(!hands.getObjectByName(halo).visible);
    for(const [i,key] of wheels.entries())assert(hands.getObjectByName(key).matrix.equals(resting[i]),key);
    assert(fireGun(actor));
    inspect.advance(motion,.01,false);
    assert.equal(inspect.show(),undefined);
    advanceWeapon(actor,boltEjection-.01);
    checkAmmo(solar?capacity-1:capacity);
    advanceWeapon(actor,.02);
    checkAmmo(capacity-1);
    advanceWeapon(actor,1);
    actor.cooldown=0;
    assert(fireGun(actor));
    advanceWeapon(actor,1);
    checkAmmo(capacity-2);
    reload(actor);
    advanceWeapon(actor,solar?2.49:2.30);
    checkAmmo(capacity-2);
    advanceWeapon(actor,.02);
    checkAmmo(capacity-1);
    assert.equal(gun.reserve,0);
    await t.test('Each glove fits the stock, handguard and action',async()=>{
      const {sleeves}=await import('../src/agents/uniforms.js');
      const {heroes}=await import('../src/agents/agents.js');
      const primary=hands.getObjectByName('AK47');
      for(const hero of heroes) {
        sleeves(hands,hero,await load(hero+'Arms'));
        motion.play('AKHold');
        hands.updateMatrixWorld(true);
        for(const side of ['L','R']) {
          const check=gripSurface(primary,side==='L'?'default':'rear');
          const {collisions,gap}=check(hands.getObjectByName(hero+'Glove'+side),side);
          assert.deepEqual(collisions,{},hero+' '+side);
          for(const finger of ['thumb','index','middle','ring','little'])
            assert(gap[finger]<.002,hero+' '+side+' '+finger);
        }
        if(solar) {
          for(const time of [.5,1.54]) {
            motion.play('AKReload',time);
            hands.updateMatrixWorld(true);
            const mag=primary.getObjectByName(time<1?'AKMagazine':'AKFreshMagazine');
            const check=gripSurface(mag,'device');
            const {collisions,gap}=check(hands.getObjectByName(hero+'GloveL'),'L');
            assert.deepEqual(collisions,{},hero+' '+time);
            for(const finger of ['thumb','index','middle','ring','little'])
              assert(gap[finger]<.002,hero+' '+time+' '+finger);
          }
        }
        const pull=solar?[['AKDraw',.5],['AKReload',2.05]]:[['AKDraw',.55],['AKFire',.33],['AKReload',2.13]];
        for(const [clip,time] of pull) {
          motion.play(clip,time);
          hands.updateMatrixWorld(true);
          const check=gripSurface(primary.getObjectByName(solar?'AKCarrier':'BoltTravel'),'device');
          const {collisions,gap}=check(hands.getObjectByName(hero+'GloveR'),'R');
          assert.deepEqual(collisions,{},hero+' '+clip);
          assert(gap.middle<.002,hero+' '+clip);
        }
      }
    });
    actor.guns[1]={...freshGun(id),skin:null};
    motion.onEquip(1);
    assert.equal(motion.orrery,null);
    for(const rig of [hands,body]) assert(!rig.getObjectByName(light));
    sounds.length=0;
    motion.onInterval('AKFire',0,1);
    assert.deepEqual(sounds,solar?[]:['unlock','rack','return','lock']);
  });
}
