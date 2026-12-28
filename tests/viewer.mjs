import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as module from 'node:module';
import {voiceLibrary,createAbilityVoices} from '../src/audio/ability-voices.js';
import {openingOptions} from '../src/audio/round-voices.js';
import {heroes,keys} from '../src/agents/agents.js';

test('The gallery lists each active voice take exactly once, including both ultimate calls',()=>{
  const all=[],speakers=heroes;
  for(const hero of speakers) {
    const p={hero,team:0},live=['lock/'+hero.toLowerCase()];
    createAbilityVoices({preloadAnnouncement:name=>live.push(name)},p).preload([p,{hero,team:1}]);
    // Opening clips are only fetched for the selected round. Exercise every
    // map and both sides so gallery-only or unreachable files fail the audit.
    const roster=[p,...speakers.flatMap(hero=>[0,1].map(team=>({hero,team})))];
    for(const [round,map] of [[1,'quay'],[1,'bank'],[1,'temple'],[1,'lab'],[2,'bank']]) {
      for(const line of openingOptions(roster,p.team,round,map)) if(line.p===p) live.push(line.name);
    }
    const clips=voiceLibrary(hero).flatMap(group=>group.clips);
    assert.deepEqual(clips.sort(),live.sort());
    all.push(...clips.map(name=>name+'.mp3'));
  }
  const files=readdirSync(new URL('../assets/voices/',import.meta.url),{recursive:true})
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
    const {skillStage,rehearsal}=await import('../src/ui/viewer/viewer-motion.js');
    const {dress,sleeves}=await import('../src/agents/uniforms.js');
    const {showMythHands}=await import('../src/modes/pvp/case-motion.js');
    const loader=new GLTFLoader();
    const load=name=>{
      const b=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    };
    const body=(await load('WeaponDriver')).scene,grip=await load('Hands'),hands=grip.scene;
    const {armModel}=await import('../src/core/game-assets.js');
    const scene=new Scene();
    scene.add(body,hands);
    const studio=skillStage(scene,body,hands,grip.animations);
    for(const hero of heroes) {
      dress(body,await load(hero),hero);
      const arms=armModel(hero)?await load(armModel(hero)):null;
      sleeves(hands,hero,arms);
      if(hero==='Speare') studio.setDashArms(arms);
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
        for(let i=0;i<(act.kind==='armor'?175:145);i++) {
          if(act.advance(.04)) {loop=true;break;}
          studio.show(act,hero,first,.04);
          if(act.kind==='warp' && act.gesture.spent) {
            const flight=scene.getObjectByName('WarpFlight');
            assert(flight);
            if(i===33) assert(flight.visible && flight.getObjectByName('WarpTrail').visible);
            if(i===44) assert(!flight.visible);
          }
          if(hero==='Speare' && key==='E' && first && i===2) {
            const gloves=[];
            scene.traverseVisible(o=>{if(o.name.startsWith('SpeareGlove')) gloves.push(o.name);});
            assert.deepEqual(gloves.sort(),['SpeareGloveL','SpeareGloveR']);
          }
          if(hero==='Speare' && key==='X' && i===59) {
            const rig=first?hands:body;
            rig.updateMatrixWorld(true);
            let visible=false;
            rig.traverseVisible(o=>{
              if(o.name==='Energy_surge') visible=o.matrixWorld.determinant()>.01;
            });
            assert(visible,'keep the core between both hands throughout charging');
          }
          if(hero==='Myth' && first && !act.gesture && i===4) {
            const wrist=hands.getObjectByName('wristR');
            const grip=wrist.quaternion.clone();
            const weapons=['USP','AK47','Dagger'].map(name=>hands.getObjectByName(name));
            const before=weapons.map(w=>w.visible);
            const restore=showMythHands(hands,act);
            assert(weapons.every(w=>!w.visible));
            assert(wrist.quaternion.angleTo(grip)>.1);
            hands.updateMatrixWorld(true);
            hands.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id+' '+o.name));
            restore();
            assert.deepEqual(weapons.map(w=>w.visible),before);
            assert(wrist.quaternion.equals(grip));
          }
          if(hero==='Miro' && key==='E' && !first && [24,65,113].includes(i)) {
            assert.equal(body.getObjectByName('MiroPhone').visible,i===65);
          }
          if(i===24 || i===30 || i===42) {
            scene.updateMatrixWorld(true);
            scene.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id+' '+o.name));
            if(i===24 && act.gesture && !first) {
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
