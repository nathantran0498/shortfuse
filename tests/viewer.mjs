import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as module from 'node:module';
import {voiceLibrary,createAbilityVoices} from '../ability-voices.js';
import {heroes,keys} from '../agents.js';

test('The gallery lists each active voice take exactly once, including both ultimate calls',()=>{
  const all=[];
  for(const hero of heroes) {
    const p={hero,team:0},live=['lock/'+hero.toLowerCase()];
    createAbilityVoices({preloadAnnouncement:name=>live.push(name)},p).preload([p,{hero,team:1}]);
    const clips=voiceLibrary(hero).flatMap(group=>group.clips);
    assert.deepEqual(clips.sort(),live.sort());
    all.push(...clips.map(name=>name+'.mp3'));
  }
  const files=readdirSync(new URL('../audio/',import.meta.url),{recursive:true})
    .map(name=>name.replaceAll('\\','/')).filter(name=>name.includes('/') && name.endsWith('.mp3'));
  assert.deepEqual(all.sort(),files.sort());
});

test('Switching agent rigs and rehearsing all skill holds and casts in both views',
  {skip:!module.registerHooks && 'Node 22.15+ required for the Three.js import map'},async t=>{
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){return next(id==='three'?three:id,context);}});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{hook.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
    const {Scene}=await import('three');
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {skillStage,rehearsal}=await import('../viewer-motion.js');
    const {dress,sleeves}=await import('../uniforms.js');
    const loader=new GLTFLoader();
    const load=name=>{
      const b=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    };
    const body=(await load('WeaponDriver')).scene,hands=(await load('Hands')).scene;
    const scene=new Scene();
    scene.add(body,hands);
    const studio=skillStage(scene,body,hands);
    for(const hero of heroes) {
      dress(body,await load(hero),hero);
      sleeves(hands,hero);
      for(const key of keys) for(const first of [true,false]) {
        const id=hero+'_'+key;
        const hold=rehearsal(hero,key,false);
        if(hold.gesture) {
          for(let i=0;i<80;i++) assert(!hold.advance(.05));
          assert(!hold.gesture.spent && !hold.finished);
        }
        const act=rehearsal(hero,key,true);
        body.visible=!first;hands.visible=first;body.userData.deform.reset();
        let loop=false;
        for(let i=0;i<145;i++) {
          if(act.advance(.04)) {loop=true;break;}
          studio.show(act,hero,first,.04);
          if(i===24 || i===30 || i===42) {
            scene.updateMatrixWorld(true);
            scene.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id+' '+o.name));
            if(i===24 && act.gesture && !first && hero!=='Coda') {
              assert(body.getObjectByName(id).visible,id);
              assert(!body.getObjectByName('WeaponMount').visible,id);
            }
          }
        }
        assert(loop && act.finished,id);
        studio.clear();
      }
    }
  });
