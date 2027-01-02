import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Vector3} from '../vendor/three.module.min.js';
import {heroes} from '../src/agents/agents.js';
import {finishes,outbreakPreviews} from '../src/weapons/skin-choice.js';
import {gripSurface} from './grip-surface.js';

test('Primary gloves clear moving parts between hold, reload and inspect',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hook=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {fitWeapon}=await import('../src/weapons/armory-models.js');
  const {orreryDial}=await import('../src/weapons/orrery.js');
  const {rewindInspect}=await import('../src/weapons/rewind-inspect.js');
  const {createHandMotion}=await import('../src/agents/hand-motion.js');
  const {sleeves}=await import('../src/agents/uniforms.js');
  const loader=new GLTFLoader();
  function load(name){
    const raw=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  }
  const hands=await load('Hands'),motion=createHandMotion(hands),rig=hands.scene;
  const gun=rig.getObjectByName('AK47'),inspect=rewindInspect(rig);
  const stock=(await load('Arsenal')).scene;
  const variants=[];
  for(const weapon of ['ak','mp5','acr','m1a','m700']){
    for(const item of [...finishes,...outbreakPreviews].filter(f=>f.weapon===weapon)){
      const skin=(await load(item.model)).scene.getObjectByName('AK47');
      variants.push([weapon,item.id,{skins:{[weapon]:skin}}]);
    }
    // Reuse the same mount after removing each finish.
    variants.push([weapon,'stock',stock]);
  }
  for(const hero of heroes){
    sleeves(rig,hero,await load(hero+'Arms'));
    for(const [weapon,id,parts] of variants){
      motion.reset();
      const dial=id.startsWith('orrery-')?orreryDial(weapon):null;
      fitWeapon(rig,weapon,parts,dial);
      motion.weaponId=weapon;
      assert.equal(gun.userData.orrery,!!dial);
      const label=[hero,weapon,id].join(' ');
      function clear(clip,time,side,part=gun){
        motion.play(clip==='Inspect'?'AKHold':clip,time);
        const restore=clip==='Inspect' && inspect.pose(time,weapon);
        rig.updateMatrixWorld(true);
        if(clip==='Inspect'){
          assert(restore);
          // The luminous ring is a transparent shader plane, not a solid.
          gun.traverse(m=>{if(m.name==='Sunlight'||m.name==='Moonlight') m.visible=false;});
        }
        const glove=rig.getObjectByName(hero+'Glove'+side);
        const {collisions,gap}=gripSurface(part,'device')(glove,side);
        if(restore){
          const upper=glove.skeleton.getBoneByName('Glove_upperSleeve'+side);
          if(upper){
            const p=new Vector3(0,-.2,0).applyMatrix4(upper.matrixWorld);
            assert(p.z>.055 || p.y<.58*p.z-.07 || Math.abs(p.x)>-1.03*p.z+.09,label+' sleeve end in view');
          }
          restore();
        }
        assert.deepEqual(collisions,{},label+' '+clip+' '+time);
        return gap;
      }
      if(dial){
        clear('Inspect',2.4,'R');
        if(hero==='Bruma') clear('Inspect',.75,'L');
        if(hero==='Miro') clear('AKReload',1.72,'R');
      }
      if(weapon==='acr'){
        clear('AKDraw',.46,'L');
        clear('AKReload',1.94,'L');
        clear('AKReload',2.04,'L');
      }
      if(weapon==='mp5' && hero==='Vitra') clear('AKReload',1.975,'L');
      if(weapon==='ak' || weapon==='m700'){
        if(weapon==='ak') clear('AKReload',209/120,'L');
        else for(const time of [458/240,459/240]) clear('AKReload',time,'R');
        if(hero==='Myth'||hero==='Bastion'){
          const gap=clear('AKReload',1.54,'L',gun.getObjectByName('AKFreshMagazine'));
          // On the short M700 box the last two fingers curl underneath.
          for(const digit of weapon==='ak'?['index','middle','ring']:['middle'])
            assert(gap[digit]<.002,label+' '+digit+' not on magazine');
        }
      }
    }
  }
});
