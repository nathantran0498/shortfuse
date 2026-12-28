import test from 'node:test';
import assert from 'node:assert/strict';
import * as module from 'node:module';
import {readFileSync} from 'node:fs';
import {jadestoneP228 as item,newWallet,readWallet,walletKey,buyGoldsmith,selectGoldsmith} from '../src/weapons/skin-choice.js';
import {freshGun} from '../src/weapons/loadout.js';
import {gripSurface} from './grip-surface.js';

test('Jadestone costs 3500 coins once and equips beside other weapon finishes',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let data=JSON.stringify({...newWallet(),coins:3499,owned:['goldsmith'],equipped:'goldsmith'});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem(key){assert.equal(key,walletKey);return data;},
    setItem(key,value){assert.equal(key,walletKey);data=value;}
  }});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  assert.equal(item.name,'Jadestone - P228');
  assert.equal(item.price,3500);
  assert(!selectGoldsmith(true,item));
  assert(!buyGoldsmith(item));
  data=JSON.stringify({...readWallet(),coins:3500});
  assert(buyGoldsmith(item));
  const ids=['goldsmith',item.id];
  assert.deepEqual(readWallet(),{coins:0,owned:ids,equipped:ids});
  data=JSON.stringify({...readWallet(),coins:3500});
  assert(!buyGoldsmith(item));
  assert.equal(readWallet().coins,3500);
  assert(selectGoldsmith(false,item));
  assert.equal(readWallet().equipped,'goldsmith');
});

test('Jadestone uses a slimmer polished slide, preserves glove contacts and restores the stock pistol on both rigs',
{skip:!module.registerHooks},async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=module.registerHooks({resolve(id,c,next){return next(id==='three'?three:id,c);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {goldsmithLibrary}=await import('../src/weapons/goldsmith.js');
  const {bindArsenal,restWeapon}=await import('../src/weapons/armory-models.js');
  const {createHandMotion}=await import('../src/agents/hand-motion.js');
  const {sleeves}=await import('../src/agents/uniforms.js');
  const {heroes}=await import('../src/agents/agents.js');
  const {Box3,Vector3}=await import('three');
  const loader=new GLTFLoader();
  function load(name){
    const data=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  }
  const [hands,driver,arsenal]=await Promise.all(['Hands','WeaponDriver','Arsenal'].map(load));
  const stock=arsenal.scene,parts=await goldsmithLibrary({loadAsync:url=>{
    assert.equal(url.split('?')[0],'./assets/models/'+item.model+'.glb');
    return load(item.model);
  }},stock,true,item.weapon);
  const skin=parts.skins.p228;
  const width=library=>{
    const part=library.getObjectByName('p228Slide').clone();
    part.rotation.y=-Math.PI/30;
    return new Box3().setFromObject(part,true).getSize(new Vector3()).x;
  };
  assert(width(skin)<width(stock));
  const polished=skin.getObjectByName('p228Slide').children.find(n=>n.material.clearcoat>.9);
  assert(polished.material.map&&polished.material.envMap);
  assert(polished.material.clearcoatRoughness<.2&&polished.material.metalness<.1);
  const rigs=[hands.scene,driver.scene],actor={motion:createHandMotion(hands),guns:{2:{...freshGun('p228'),skin:item.id}}};
  bindArsenal(actor,{stock,variants:new Map([[item.id,parts]])},...rigs);
  actor.motion.equip(2,true);
  for(const rig of rigs){
    const get=name=>rig.getObjectByName(name);
    assert.equal(get('p228Slide').parent,get('SlideAssembly'));
    for(const part of ['Trigger','Hammer_1','Magazine_plate','Fresh_Magazine_plate'])
      assert.equal(get(part).material,skin.getObjectByName(part).material);
  }
  const rig=hands.scene,gun=rig.getObjectByName('USP');
  const dropped=restWeapon(rig,'p228',parts);
  assert(!dropped.getObjectByName('FreshMagazine'));
  for(const hero of heroes){
    sleeves(rig,hero,await load(hero+'Arms'));
    for(const time of [0,.025,.06,.14]){
      actor.motion.play('Fire',time);
      rig.updateMatrixWorld(true);
      const check=gripSurface(gun);
      for(const side of ['R','L']){
        const {collisions,gap}=check(rig.getObjectByName(hero+'Glove'+side),side);
        assert.deepEqual(collisions,{},hero+' '+side+' at '+time);
        for(const finger of ['thumb','index','middle','ring','little'])
          assert(gap[finger]<.0015,hero+' '+side+' '+finger+' at '+time);
      }
    }
  }
  actor.guns[2].skin=null;
  actor.motion.onEquip(2);
  for(const rig of rigs){
    assert.equal(rig.getObjectByName('Magazine_plate').material.name,'Black oxide');
    assert.equal(rig.getObjectByName('Fresh_Magazine_plate').material.name,'Black oxide');
    assert.equal(width(rig),width(stock));
  }
});
