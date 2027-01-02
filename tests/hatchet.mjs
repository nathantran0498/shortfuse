import test from 'node:test';
import assert from 'node:assert/strict';
import {gripSurface} from './grip-surface.js';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import {buyGoldsmith,goldsmithHatchet,selectGoldsmith,readWallet} from '../src/weapons/skin-choice.js';
import {kerisPose} from '../src/weapons/keris-motion.js';
import {hatchetPose} from '../src/weapons/hatchet-motion.js';
import {createHandMotion,strikes} from '../src/agents/hand-motion.js';
import {bodyGrips,viewGrips} from '../src/weapons/hatchet-grips.js';
import {Vector3,Quaternion} from '../vendor/three.module.min.js';

test('Hatchet is a 4900 coin knife finish independent of the rifle',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let wallet={coins:4899,owned:['goldsmith-ak'],equipped:'goldsmith-ak'};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>JSON.stringify(wallet),setItem:(_,value)=>{wallet=JSON.parse(value);}
  }});
  t.after(()=>{
    if(previous) Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  });
  assert.equal(goldsmithHatchet.weapon,'dagger');
  assert(!selectGoldsmith(true,goldsmithHatchet));
  assert(!buyGoldsmith(goldsmithHatchet));
  wallet.coins++;
  assert(buyGoldsmith(goldsmithHatchet));
  assert.equal(readWallet().coins,0);
  assert.deepEqual(readWallet().equipped,['goldsmith-ak','goldsmith-hatchet']);
  assert(selectGoldsmith(false,goldsmithHatchet));
  assert.equal(readWallet().equipped,'goldsmith-ak');
});

test('The middle of the trapezoid edge crosses the reticle on contact',()=>{
  for(const [kind,side] of [['Slash',1],['Slash',-1],['Stab',1]]) {
    function tip(dt) {
      const p=new Vector3(),r=new Quaternion();
      hatchetPose(kind,strikes[kind].impact+dt,side,true,p,r);
      return new Vector3(0,.198,-.155).applyQuaternion(r).add(p);
    }
    const impact=tip(0),travel=tip(.025).sub(tip(-.025));
    assert(Math.hypot(impact.x,impact.y)<.002);
    assert(travel.y<-.05);
    if(kind==='Slash') assert(travel.x*side<-.1);
    else assert(Math.abs(travel.x)<.01);
  }
});

test('Keris keeps its edge and point on the original contact at impact',()=>{
  for(const [action,side,y] of [['Slash',1,.284],['Slash',-1,.284],['Stab',1,.418]]) {
    const p=new Vector3(),q=new Quaternion();
    kerisPose(action,strikes[action].impact,side,true,p,q);
    const impact=new Vector3(0,y,0).applyQuaternion(q).add(p);
    assert(Math.hypot(impact.x,impact.y)<.003,action+' '+side);
  }
});

test('Both rigs keep the grip through each swing and share the stock hit clock',
  {skip:!module.registerHooks}, async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {sleeves,dress}=await import('../src/agents/uniforms.js');
    const {fitWeapon}=await import('../src/weapons/armory-models.js');
    const {createScout}=await import('../src/agents/scout.js');
    const {heroes}=await import('../src/agents/agents.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    }
    const hands=await load('Hands'),driver=await load('WeaponDriver');
    const {scene:body,motion}=createScout(driver);
    const arms=hands.scene,first=createHandMotion(hands,motion);
    const skin=(await load(goldsmithHatchet.model)).scene.getObjectByName('Hatchet');
    const keris=(await load('The-Hive-Keris')).scene.getObjectByName('Keris');
    for(const mounted of [null,keris,skin]) {
      for(const rig of [arms,body]) fitWeapon(rig,'dagger',mounted?{skins:{dagger:mounted}}:{});
      first.reset();
      first.play('KnifeHold');
      for(const [heavy,side] of [[false,1],[false,-1],[true,-1],[false,1]]) {
        assert(first.attack(heavy));
        assert(!first.attack(false));
        assert.equal(first.slashSide,side);
        assert.equal(motion.slashSide,side);
        const strike=heavy?strikes.Stab:strikes.Slash;
        for(const m of [first,motion]) {
          assert.equal(m.hatchet,mounted===skin);
          assert.equal(m.keris,mounted===keris);
          assert.equal(m.advance(heavy?.299:.139),undefined);
          assert.deepEqual(m.advance(.002),strike);
          assert.equal(m.advance(.07),undefined);
        }
        motion.advance(1);
        first.advance(1);
      }
    }
    first.reset();
    const observer=createHandMotion(hands);
    for(const hero of heroes) {
      dress(body,await load(hero),hero);
      sleeves(arms,hero,await load(hero+'Arms'));
      const right=arms.getObjectByName(hero+'GloveR').skeleton;
      const left=arms.getObjectByName(hero+'GloveL').skeleton;
      const wrist=right.getBoneByName('Glove_wristR');
      const cuff=right.getBoneByName('Glove_upperSleeveR');
      const neutral=new Quaternion();
      for(const dagger of [keris,skin]) {
        fitWeapon(arms,'dagger',{skins:{dagger}});
        // The extreme wrist bends occur on recovery, after the hit clock.
        for(const [clip,time,dir] of [['KnifeHold',0,1],['KnifeDraw',.32,1],
          ['Slash',.21,1],['Slash',.25,1],['Slash',.125,-1],['Slash',.25,-1],
          ['Stab',.3,1],['Stab',.342,1]]) {
          observer.play(clip,time,dir);
          arms.updateMatrixWorld(true);
          const label=[hero,dagger.name,clip,time,dir].join(' ');
          assert(wrist.quaternion.angleTo(neutral)<=.78001,label+' wrist');
          if(dagger===skin && clip==='Stab')
            assert(left.getBoneByName('Glove_wristL').quaternion.angleTo(neutral)<=.78001,label+' support');
          if(cuff) {
            const p=new Vector3(0,-.2,0).applyMatrix4(cuff.matrixWorld);
            assert(p.z>.055 || p.y<.58*p.z-.07 || Math.abs(p.x)>-1.03*p.z+.09,label+' sleeve end');
          }
        }
      }
      observer.reset();
      const native=body.userData.deform;
      // The hooked pommel swings back toward the right sleeve on recovery.
      for(const rig of [arms,body])fitWeapon(rig,'dagger',{skins:{dagger:keris}});
      for(const [name,time] of [['KnifeHold',0],['Slash',.29],['Stab',.3]]){
        motion.play(name,time,1);
        observer.mirror(motion);
        native.pose(.25,motion);
        for(const root of [arms,body]){
          root.updateMatrixWorld(true);
          const surface=gripSurface(root.getObjectByName('Dagger'),'rear');
          const mesh=root===arms?root.getObjectByName(hero+'GloveR'):
            body.userData.outfit.getObjectByName(hero==='Amore'?'AmorePart10':hero);
          const {collisions,gap}=surface(mesh,'R');
          assert.deepEqual(collisions,{},[hero,'Keris',name,time]);
          assert(Object.keys(gap).length>=6);
        }
      }
      for(const rig of [arms,body])fitWeapon(rig,'dagger',{skins:{dagger:skin}});
      for(const [name,time,dir] of [['KnifeHold',0],['Slash',.14,1],['Slash',.14,-1],['Slash',.29,1],
        ['Stab',.11],['Stab',.21],['Stab',.30],['Stab',.39],['Stab',.56],['Stab',.62]]) {
        motion.play(name,time,dir);
        observer.mirror(motion);
        assert.equal(observer.slashSide,motion.slashSide);
        native.pose(.25,motion);
        for(const root of [arms,body]) {
          root.updateMatrixWorld(true);
          const fp=root===arms;
          const inverse=root.getObjectByName('Dagger').matrixWorld.clone().invert();
          // Check the skinned surfaces at impact and while the free hand
          // clears the blade on the cross-body cut and two-handed release.
          if(time===.30 || time===.29 || time===.62) {
            const surface=gripSurface(root.getObjectByName('Dagger'),'rear');
            for(const side of time===.30?'RL':'L') {
              const mesh=fp?root.getObjectByName(hero+'Glove'+side):
                body.userData.outfit.getObjectByName(hero==='Amore'?'AmorePart'+(side==='R'?10:9):hero);
              const {collisions,gap}=surface(mesh,side);
              assert.deepEqual(collisions,{},[hero,fp,name,time,side]);
              if(time===.30) {
                assert.equal(Object.keys(gap).length,6);
                assert(Math.max(...Object.values(gap))<.004);
              }
            }
          }
          for(const side of name==='Stab' && time<=.56?'RL':'R') {
            const hand=fp?root.getObjectByName(hero+'Glove'+side).skeleton.bones[1]:
              native.root.getObjectByName(side+'_Hand');
            const actual=hand.getWorldPosition(new Vector3()).applyMatrix4(inverse);
            const expected=new Vector3().fromArray((fp?viewGrips:bodyGrips)[hero][side]).multiplyScalar(.001);
            assert(actual.distanceTo(expected)<.0001,[hero,fp,name,time,side]);
          }
        }
      }
    }
  });
