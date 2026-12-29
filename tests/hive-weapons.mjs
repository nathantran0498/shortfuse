import test from 'node:test';
import assert from 'node:assert/strict';
import * as module from 'node:module';
import {readFileSync} from 'node:fs';
import {outbreakPreviews,finishes,validateWallet,newWallet} from '../src/weapons/skin-choice.js';
import {matchSkins} from '../src/weapons/match-skins.js';
import {gripSurface} from './grip-surface.js';

test('OUTBREAK rewards stay outside shop purchases, imported wallets and bot rolls',()=>{
  assert.deepEqual(outbreakPreviews.map(item=>item.weapon),['ak','p228','dagger']);
  for(const item of outbreakPreviews) {
    assert(!finishes.some(f=>f.id===item.id));
    assert(!matchSkins.some(f=>f.id===item.id));
    assert.throws(()=>validateWallet({...newWallet(),owned:[item.id]}));
    assert.equal(readFileSync(new URL('../'+item.image,import.meta.url)).toString('ascii',8,12),'WEBP');
  }
});

test('The Hive keeps the animation pivots and isolates effects across cameras and weapon changes',
{skip:!module.registerHooks},async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=module.registerHooks({resolve(id,c,next){return next(id==='three'?three:id,c);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {loadHive,hiveEffects}=await import('../src/weapons/hive.js');
  const {fitWeapon}=await import('../src/weapons/armory-models.js');
  const {createHandMotion,actionRate}=await import('../src/agents/hand-motion.js');
  const {sleeves}=await import('../src/agents/uniforms.js');
  const {heroes}=await import('../src/agents/agents.js');
  const loader=new GLTFLoader();
  function load(name) {
    const data=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  }
  const [hands,body,arsenal]=await Promise.all(['Hands','WeaponDriver','Arsenal'].map(load));
  for(const item of outbreakPreviews) {
    const id=item.weapon,ak=id==='ak',root=ak?'AK47':'USP';
    const skin=await loadHive({loadAsync:url=>{
      assert.equal(url,'./assets/models/'+item.model+'.glb');
      return load(item.model);
    }},item);
    if(id==='dagger'){
      for(const rig of [hands.scene,body.scene]){
        fitWeapon(rig,id,{skins:{dagger:skin}});
        const blade=rig.getObjectByName('Dagger');
        assert(blade.userData.keris && !blade.userData.hatchet);
        assert.equal(blade.getObjectByName('Keris').position.length(),0);
        fitWeapon(rig,id,arsenal.scene);
        assert(!blade.userData.keris && !blade.getObjectByName('Keris'));
      }
      continue;
    }
    assert.equal(skin.userData.skin,item.name);
    const fx=[hands.scene,body.scene].map(rig=>{
      fitWeapon(rig,id,{skins:{[id]:skin}});
      for(const part of ak?['Rifle','AKCarrier','AKMagazine','AKFreshMagazine']:['SlideAssembly']) {
        const anchor=rig.getObjectByName(part);
        assert(anchor.children.some(n=>n.userData.variant));
      }
      return hiveEffects(rig,id);
    });
    const shot=ak?'AKFire':'Fire';
    fx[0].sample(shot,.03);
    assert(hands.scene.getObjectByName('HiveBurst').visible);
    assert(!body.scene.getObjectByName('HiveBurst').visible);
    fx[0].sample(shot,.17);
    assert(!hands.scene.getObjectByName('HiveBurst').visible);
    fx[1].sample(shot,.04);
    assert(body.scene.getObjectByName('HiveBurst').visible);
    fx[1].sample(ak?'AKReload':'Reload',0);
    assert(!body.scene.getObjectByName('HiveBurst').visible);
    for(const effect of fx) effect.dispose();
    assert(!hands.scene.getObjectByName('HiveBurst'));
    if(ak) {
      assert.equal(actionRate('AKReload','ak')*2.5,2.216);
      const rig=hands.scene,gun=rig.getObjectByName(root),motion=createHandMotion(hands);
      motion.weaponId='ak';
      for(const hero of heroes) {
        sleeves(rig,hero,await load(hero+'Arms'));
        for(const [clip,time] of [['AKHold',0],['AKFire',.055],['AKReload',.6],['AKReload',1.02],['AKReload',1.41],['AKReload',1.65]]) {
          motion.play(clip,time);
          rig.updateMatrixWorld(true);
          const reload=clip==='AKReload';
          for(const side of reload?['L']:['L','R']) {
            const part=reload?gun.getObjectByName('AKFreshMagazine'):gun;
            const check=gripSurface(part,reload?'device':side==='L'?'default':'rear');
            const {collisions,gap}=check(rig.getObjectByName(hero+'Glove'+side),side);
            const tag=[hero,side,clip,time].join(' ');
            assert.deepEqual(collisions,{},tag);
            for(const digit of ['thumb','index','middle','ring','little']) {
              if(!reload) assert(gap[digit]<.0015,tag+' '+digit+' '+gap[digit]);
            }
            if(reload) assert(Math.min(...Object.values(gap))<.003,tag+' detached magazine');
          }
        }
      }
    }
    for(const rig of [hands.scene,body.scene]) {
      fitWeapon(rig,id,arsenal.scene);
      assert(!rig.getObjectByName(ak?'RifleFinish':'HiveBurst'));
    }
  }
});
