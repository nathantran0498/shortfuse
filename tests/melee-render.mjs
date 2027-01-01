import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Vector3} from '../vendor/three.module.min.js';
import {heroes} from '../src/agents/agents.js';
import {createHandMotion} from '../src/agents/hand-motion.js';
import {weaponVisibility} from '../src/core/weapon-visibility.js';
import {makeFanGrip} from '../src/weapons/war-fan.js';
import {bodyGrips} from '../src/weapons/hatchet-grips.js';
import {knifeGrips} from '../src/weapons/knife-grips.js';

const skins=[null];
let hook,loader,fitWeapon;
test.before(async()=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  hook=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  ({fitWeapon}=await import('../src/weapons/armory-models.js'));
  loader=new GLTFLoader();
  for(const [file,part] of [['Goldsmith-Hatchet','Hatchet'],['The-Hive-Keris','Keris'],
    ['Gilded-Spring-War-Fan','WarFan']]){
    const skin=(await load(file)).scene.getObjectByName(part);
    assert.ok(skin,part);
    skins.push(skin);
  }
});
test.after(()=>{
  hook.deregister();
  delete globalThis.self;
  delete globalThis.createImageBitmap;
});

function load(name){
  const raw=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
  return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
}

test('Culling the holstered pistol preserves both gloves during melee and rifle animations',async()=>{
  const {sleeves}=await import('../src/agents/uniforms.js');
  const {rewindInspect}=await import('../src/weapons/rewind-inspect.js');
  const hands=await load('Hands'),rig=hands.scene,motion=createHandMotion(hands);
  const draw=weaponVisibility(),inspect=rewindInspect(rig);
  const blade=rig.getObjectByName('Dagger'),pistol=rig.getObjectByName('USP');
  // OUTBREAK can mirror a teammate immediately, before their arm GLB arrives.
  sleeves(rig,'Bruma');
  const stock=rig.getObjectByName('wristR');
  let stockGrip;
  for(const dagger of skins){
    fitWeapon(rig,'dagger',{skins:{dagger}});
    for(const [active,time] of [['KnifeHold',0],['Slash',.23],['Stab',.3]]){
      motion.mirror({slot:3,active,time,slashSide:-1});
      draw.hide(rig);
      try{rig.updateMatrixWorld(true);}finally{draw.restore();}
      const wrist=blade.worldToLocal(stock.getWorldPosition(new Vector3()));
      stockGrip??=wrist;
      assert.ok(wrist.distanceTo(stockGrip)<.001,(dagger?.name??'Dagger')+' stock grip '+active);
    }
  }
  for(const hero of heroes){
    sleeves(rig,hero,await load(hero+'Arms'));
    const joints=['R','L'].flatMap(side=>{
      const glove=rig.getObjectByName(hero+'Glove'+side);
      return ['wrist','thumb02','index03'].map(name=>glove.skeleton.getBoneByName('Glove_'+name+side));
    });
    const fan=makeFanGrip(hero,[],true);
    function check(weapon,label){
      // Render traversal evaluates ArmPose after hide(), unlike a standalone mixer seek.
      const parts=[weapon,...joints];
      draw.hide(rig);
      let rendered;
      try{
        assert.equal(pistol.visible,false,label);
        rig.updateMatrixWorld(true);
        rendered=parts.map(part=>part.matrixWorld.clone());
      }finally{draw.restore();}
      assert.equal(pistol.visible,true,label);
      rig.updateMatrixWorld(true);
      for(const [i,part] of parts.entries())
        assert.ok(part.matrixWorld.equals(rendered[i]),label+' '+part.name);
    }
    for(const dagger of skins){
      fitWeapon(rig,'dagger',{skins:{dagger}});
      let hold;
      function checkGrip(){
        const label=[hero,dagger?.name??'Dagger',motion.active,motion.time,motion.slashSide].join(' ');
        check(blade,label);
        const wrist=blade.worldToLocal(joints[0].getWorldPosition(new Vector3()));
        hold??=wrist;
        // The fan's grip travels with its outer rib as it closes.
        const target=motion.warFan?fan.follow(blade.userData.fanSpread).target(new Vector3()):hold;
        assert.ok(wrist.distanceTo(target)<.001,label+' wrist drift');
      }
      for(const [clip,time,side] of [['KnifeHold',0],['KnifeDraw',.16],['KnifeDraw',.4],
        ['Slash',.14,1],['Slash',.23,-1],['Stab',.3],['Stab',.59]]){
        motion.play(clip,time,side);
        checkGrip();
      }
      motion.mirror({slot:3,active:'Slash',time:.14,slashSide:-1,weaponId:motion.weaponId});
      checkGrip();
      if(motion.warFan){
        motion.play('KnifeHold');
        const restore=inspect.pose(.28,'dagger');
        checkGrip();
        restore();
      }
    }
    motion.weaponId='ak';
    motion.play('AKHold');
    check(rig.getObjectByName('AK47'),hero+' AKHold');
  }
});

test('Third-person melee follows the native hand through flinches, swaps and skill holsters',async()=>{
  const {createScout}=await import('../src/agents/scout.js');
  const {castMotion}=await import('../src/agents/cast-motion.js');
  const {dress}=await import('../src/agents/uniforms.js');
  const model=createScout(await load('WeaponDriver')),{motion,scene,reaction}=model;
  const draw=weaponVisibility(),blade=scene.getObjectByName('Dagger');
  for(const hero of heroes){
    dress(scene,await load(hero),hero);
    const body=scene.userData.deform,wrist=body.root.getObjectByName('R_Hand');
    const fan=makeFanGrip(hero,[],false);
    for(const dagger of skins){
      fitWeapon(scene,'dagger',{skins:{dagger}});
      const offset=dagger?bodyGrips[hero].R:knifeGrips[hero].slice(1,4);
      const reference=new Vector3().fromArray(offset).multiplyScalar(.001);
      function hold(){
        reaction.reset();
        motion.play('KnifeHold');
        model.update(.25,0);
        body.pose(.25,motion);
      }
      function check(label,dt,cast=null){
        model.update(dt,0,0,!!cast);
        reaction.update(dt);
        body.pose(dt,motion,0,0,cast);
        reaction.apply();
        draw.hide(scene);
        try{
          scene.updateMatrixWorld(true);
          assert.ok(blade.visible && blade.scale.x>.001);
          const actual=new Vector3().setFromMatrixPosition(wrist.matrixWorld);
          const grip=motion.warFan?fan.follow(blade.userData.fanSpread).target(new Vector3()):reference.clone();
          assert.ok(grip.applyMatrix4(blade.matrixWorld).distanceTo(actual)<.001,
            [hero,dagger?.name??'Dagger',label].join(' '));
        }finally{draw.restore();reaction.restore();}
      }
      for(const zone of ['HitBody','HitHead','HitLegL','HitLegR']){
        hold();
        motion.attack(false);
        model.update(.09,0);
        body.pose(.09,motion);
        reaction.play(zone);
        check(zone,.08);
      }
      for(const slot of [1,2]){
        hold();
        motion.equip(slot);
        check('holster for slot '+slot,.115);
      }
      hold();
      const gesture=castMotion('grenade',{motion,model});
      gesture.advance(.083);
      check('skill',.083,{gesture,kind:'grenade',key:'C'});
      gesture.restore();
    }
  }
});
