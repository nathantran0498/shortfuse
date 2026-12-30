import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {heroes} from '../src/agents/agents.js';
import {gripVolume} from '../src/agents/grip-volume.js';
import {gripSurface} from './grip-surface.js';

test('Gun fits preserve the source mesh, release exactly, and clear the porcelain rim', async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {fitWeapon}=await import('../src/weapons/armory-models.js');
  const {createHandMotion}=await import('../src/agents/hand-motion.js');
  const {sleeves}=await import('../src/agents/uniforms.js');
  const loader=new GLTFLoader();
  function load(name) {
    const raw=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  }
  const hands=await load('Hands'),motion=createHandMotion(hands);
  const rig=hands.scene,gun=rig.getObjectByName('USP');
  const porcelain=(await load('Oriental-Pottery-USP-S')).scene.getObjectByName('USP');
  fitWeapon(rig,'usp',{skins:{usp:porcelain}});
  motion.weaponId='usp';
  for(const hero of heroes) {
    const arms=await load(hero+'Arms');
    sleeves(rig,hero,arms);
    const gloves=['R','L'].map(s=>rig.getObjectByName(hero+'Glove'+s));
    for(const glove of gloves) {
      const source=arms.scene.getObjectByName(glove.name).geometry;
      const base=source.attributes.position.array.slice(),w=source.attributes.skinWeight.array.slice();
      const fit=gripVolume(source);
      const {position,skinWeight}=fit.geometry.attributes;
      for(const mode of ['gun','rifle']) {
        fit.apply(mode,1);
        assert(position.array.some((x,i)=>Math.abs(x-base[i])>.0001),glove.name+' volume');
        assert(skinWeight.array.some((x,i)=>Math.abs(x-w[i])>.001),glove.name+' weights');
        const v=position.version;
        fit.apply(mode,1);
        assert.equal(position.version,v,'no buffer update on idle frames');
        for(let i=0;i<skinWeight.array.length;i+=4) {
          let sum=0;
          for(let k=i;k<i+4;k++) {
            const value=skinWeight.array[k];
            assert(value>=0 && (w[k] || !value));
            sum+=value;
          }
          assert(Math.abs(sum-1)<1e-5);
        }
        fit.apply(mode,.37);
        fit.apply('utility',0);
        assert.deepEqual(position.array,base);
        assert.deepEqual(skinWeight.array,w);
      }
      // Weapon pads are sparse. Changing from one gun to another without
      // releasing pressure must produce the same mesh as a fresh equip.
      const ids=Object.keys(source.userData.gripPads);
      assert(ids.length,glove.name+' per-weapon correctives');
      const mode=id=>['usp','p228','bm93r','deagle'].includes(id)?'gun':'rifle';
      const fresh=gripVolume(source);
      for(const id of ids) {
        fit.apply(mode(id),1,id);
        fresh.apply(mode(id),1);
        assert.notDeepEqual(position.array,fresh.geometry.attributes.position.array);
        fresh.apply(mode(id),1,id);
        assert.deepEqual(position.array,fresh.geometry.attributes.position.array);
        fresh.apply('utility',0);
      }
      fit.apply('knife',0);
      assert.deepEqual(position.array,base);
      assert.deepEqual(source.attributes.position.array,base);
      assert.deepEqual(source.attributes.skinWeight.array,w);
    }
    for(const time of [0,.025,.06,.14]) {
      motion.play('Fire',time);
      rig.updateMatrixWorld(true);
      const check=gripSurface(gun);
      for(const glove of gloves) {
        const {collisions,gap}=check(glove);
        assert.deepEqual(collisions,{},glove.name+' at '+time);
        assert(gap.little<.0015);
      }
    }
    motion.play('KnifeHold');
    rig.updateMatrixWorld(true);
    for(const glove of gloves) {
      const {attributes}=arms.scene.getObjectByName(glove.name).geometry;
      assert.deepEqual(glove.geometry.attributes.position.array,attributes.position.array);
      assert.deepEqual(glove.geometry.attributes.skinWeight.array,attributes.skinWeight.array);
    }
  }
  fitWeapon(rig,'usp',(await load('Arsenal')).scene);
  assert.equal(gun.userData.porcelainRim,false);
});
