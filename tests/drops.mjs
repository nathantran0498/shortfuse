import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {guns,freshGun} from '../src/weapons/loadout.js';

test('Match setup builds dropped weapons from the shipped GLBs, including interleaved vertices',
  {skip:!module.registerHooks && 'Node 22.15+ required for the Three.js import map'},async t=>{
    // Resolve the same "three" specifier as the browser, without a GPU or image decoder.
    const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
    const hook=module.registerHooks({resolve(id,context,next){
      return next(id==='three'?three:id,context);
    }});
    globalThis.self=globalThis;
    globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>{
      hook.deregister();
      delete globalThis.self;
      delete globalThis.createImageBitmap;
    });
    const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
    const {createDrops}=await import('../src/weapons/drops.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
      return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
    }
    const [hands,arsenal]=await Promise.all([load('Hands'),load('Arsenal')]);
    const scene=new T.Scene();
    const impacts=[];
    const drops=createDrops(scene,hands,{clear:(x,z)=>z>-.5,dropPoint:()=>null},
      (name,slot,item,id)=>impacts.push([name,id]),arsenal);
    for(const id of Object.keys(guns)) {
      drops.toss({x:0,z:0},freshGun(id),0,1);
      const gun=scene.children.at(-1).children[0];
      const bounds=new T.Box3().setFromObject(gun);
      assert(!bounds.isEmpty() && Number.isFinite(bounds.getSize(new T.Vector3()).length()),id);
    }
    const ids=Object.keys(guns);
    for(let i=0;i<60;i++) drops.update(1/60,{hp:0},false);
    assert.deepEqual(impacts.splice(0),['wall','ground'].flatMap(name=>ids.map(id=>[name,id])));
    drops.toss({x:0,z:0},freshGun('usp'),0,.3);
    drops.update(1,{hp:0},false);
    assert.deepEqual(impacts,[['ground','usp']]);
    drops.clear();
    assert.equal(scene.children.length,0);

    await t.test('Both Oriental Pottery finishes glaze the porcelain and artwork only',async()=>{
      const {loadGoldsmith}=await import('../src/weapons/goldsmith.js');
      const assets={loadAsync:async url=>({scene:await load(url.split('/').pop().split('.glb')[0])})};
      for(const weapon of ['usp','acr']) {
        const model=await loadGoldsmith(assets,weapon);
        const coated=new Set();
        model.traverse(({material})=>{
          if(!material) return;
          if(material.name==='White porcelain' || material.name.startsWith('Cobalt glaze')) {
            assert(material.isMeshPhysicalMaterial && material.envMap);
            assert.equal(material.metalness,0);
            assert.equal(material.clearcoat,.88);
            assert.equal(material.clearcoatRoughness,.13);
            coated.add(material.name);
          } else assert(!material.clearcoat);
        });
        assert.equal(coated.size,2);
      }
    });

    await t.test('Bot rolls survive swaps, drops and spectating independently of player ownership',async t=>{
      const {prepareMatchSkins,matchSkins}=await import('../src/weapons/match-skins.js');
      const {bindArsenal,followArsenal}=await import('../src/weapons/armory-models.js');
      const {newWallet,walletKey,hasGoldsmith}=await import('../src/weapons/skin-choice.js');
      const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
      let wallet=newWallet();
      Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
        getItem:key=>key===walletKey?JSON.stringify(wallet):null
      }});
      t.after(()=>{
        if(previous) Object.defineProperty(globalThis,'localStorage',previous);
        else delete globalThis.localStorage;
      });
      let loads=0;
      const loader={loadAsync:async url=>{loads++;return {scene:await load(url.split('/').pop().split('.glb')[0])};}};
      const player={x:0,z:0},bot={x:0,z:0,team:0},opponent={x:0,z:0,team:1};
      const weapons=[...new Set(matchSkins.map(s=>s.weapon))];
      const rolls=weapons.flatMap(weapon=>['usp','ak'].includes(weapon)?[.05,.5]:[.5,.05]);
      const library=await prepareMatchSkins(loader,arsenal,player,[bot,opponent],()=>rolls.shift());
      assert.equal(hasGoldsmith(),false);
      const loose=createDrops(scene,hands,{open:()=>true,clear:()=>true,dropPoint:()=>null},()=>{},library);
      const driver=await load('WeaponDriver');
      for(const actor of [player,bot,opponent]) {
        const rig=driver.clone();
        actor.motion={slot:2};
        actor.guns={};
        if(actor===player) bindArsenal(actor,library,hands.clone(),rig);
        else bindArsenal(actor,library,rig);
        for(const id of ['deagle','usp','deagle']) {
          actor.guns[2]=freshGun(id);
          actor.motion.onEquip(2);
          const plate=rig.getObjectByName('USP').getObjectByName('Magazine_plate');
          assert.equal(plate.material.name.startsWith('24K'),actor===bot && id==='deagle');
          const pottery=actor===opponent && id==='usp';
          assert.equal(plate.material.name==='White porcelain',pottery);
          const pistol=rig.getObjectByName('USP');
          assert.equal(!!pistol.getObjectByName('uspBody'),pottery);
          assert.equal(!!pistol.getObjectByName('SlideAssembly').getObjectByName('uspSlide'),pottery);
          for(const part of ['Magazine','FreshMagazine'])
            assert.equal(!!pistol.getObjectByName(part).getObjectByName('uspRim'),pottery);
        }
        loose.toss(actor,actor.guns[2],0,1);
        const pieces=scene.children.at(-1).children[0].children;
        assert.equal(pieces.some(m=>m.material.clearcoat>.9 && m.material.map),actor===bot);
      }
      loose.clear();
      const observer={motion:{}},view=hands.clone();
      bindArsenal(observer,library,view);
      for(const actor of [bot,opponent,bot]) {
        followArsenal(observer,actor);
        if(!observer.motion.weaponId) observer.motion.onEquip(2);
        assert.equal(view.getObjectByName('Fresh_Magazine_plate').material.name.startsWith('24K'),actor===bot);
      }
      // Both teammates have an empty gun slot for melee, but different skins.
      for(const actor of [bot,opponent,bot]) {
        actor.motion.slot=3;
        followArsenal(observer,actor);
        const blade=view.getObjectByName('Dagger');
        assert.equal(blade.userData.hatchet,actor===bot);
        assert.equal(blade.children.filter(c=>c.name==='Hatchet').length,Number(actor===bot));
        assert.equal(blade.children[0].visible,actor!==bot);
        actor.motion.slot=2;
      }
      followArsenal(observer,bot);
      observer.motion.onEquip(2);
      // Trade two Deagles twice without changing the observer or either wallet.
      for(const actor of [bot,player]) {
        actor.hp=100;
        actor.motion.equip=actor.motion.onEquip;
      }
      const gold=()=>view.getObjectByName('Fresh_Magazine_plate').material.name.startsWith('24K');
      loose.onDeath(bot);
      loose.onDeath(player);
      assert(loose.update(1,player));
      followArsenal(observer,player);
      assert(gold());
      assert.equal(player.guns[2].skin,'goldsmith');
      assert.equal(hasGoldsmith(),false);
      assert.deepEqual(player.skinLoadout,{});
      assert(loose.update(1,bot));
      assert.equal(bot.guns[2].skin,null);
      loose.onDeath(player);
      loose.onDeath(bot);
      assert(loose.update(1,player));
      followArsenal(observer,player);
      assert(!gold());
      assert(loose.update(1,bot));
      assert.equal(bot.guns[2].skin,'goldsmith');
      assert.equal(scene.children.length,0);
      assert.equal(loads,weapons.length);
      assert.equal(bot.skinLoadout.bm93r,'rewind-bm93r');
      assert.equal(opponent.skinLoadout.bm93r,null);
      loose.toss(bot,freshGun('bm93r'),0,1);
      assert(scene.children.at(-1).children[0].children.some(m=>m.material.name==='Spectrum'));
      loose.clear();
      assert.equal(opponent.skinLoadout.ak,'goldsmith-ak');
      assert.equal(bot.skinLoadout.ak,null);
      const rifle=library.variants.get('goldsmith-ak');
      const {fitWeapon,restWeapon}=await import('../src/weapons/armory-models.js');
      for(const rig of [hands.clone(),driver.clone()]) {
        for(const [id,parts] of [['ak',rifle],['acr',arsenal],['ak',rifle],['m1a',arsenal],['ak',arsenal]]) {
          fitWeapon(rig,id,parts);
          for(const name of ['Rifle','AKCarrier','AKMagazine','AKFreshMagazine']) {
            const pivot=rig.getObjectByName(name);
            const finish=pivot.getObjectByName(name+'Finish');
            assert.equal(!!finish,parts===rifle);
            if(finish) {
              assert.equal(finish.position.length(),0);
              assert(pivot.children.every(c=>c.visible===(c===finish)));
              assert(finish.children.some(c=>c.material?.name.startsWith('24K') && c.material.envMap));
            }
          }
        }
        const rest=restWeapon(rig,'ak',rifle);
        assert(!rest.getObjectByName('AKFreshMagazine'));
        assert(rest.getObjectByName('AKMagazineFinish'));
      }
      const acr=library.variants.get('oriental-pottery-acr');
      for(const rig of [hands.clone(),driver.clone()]) {
        const pivot=name=>rig.getObjectByName(name);
        const mag=pivot('AKMagazine'),spare=pivot('AKFreshMagazine');
        for(const [id,parts] of [['ak',rifle],['acr',acr],['acr',arsenal],['acr',acr],['mp5',arsenal],['ak',arsenal]]) {
          fitWeapon(rig,id,parts);
          const active=parts===acr;
          assert.equal(pivot('AKMagazine'),mag);
          assert.equal(pivot('AKFreshMagazine'),spare);
          assert.equal(pivot('Rifle').visible,id==='ak');
          if(id==='acr') {
            assert.equal(pivot('acrBody').children.some(p=>p.material.map && p.material.envMap),active);
            assert.equal(!!pivot('leftHandle').children[0].material.envMap,active);
          }
          for(const socket of [mag,spare]) {
            const child=socket.children.find(c=>c.userData.variant);
            if(active) {
              assert.equal(child.position.length(),0);
              assert(child.children.some(c=>c.material.map && c.material.envMap));
            }
            assert.equal(socket.children.filter(c=>c.userData.variant).length,parts===arsenal && id==='ak'?0:1);
          }
        }
        const rest=restWeapon(rig,'acr',acr);
        assert(rest.getObjectByName('acrBody'));
        assert(!rest.getObjectByName('AKFreshMagazine'));
        assert(!rest.getObjectByName('Rifle'));
      }
      assert.equal(bot.skinLoadout.mp5,'rewind-mp5');
      assert.equal(opponent.skinLoadout.mp5,null);
      loose.toss(bot,freshGun('mp5'),0,.3);
      assert(scene.children.at(-1).children[0].children.some(m=>m.material.name==='Spectrum'));
      assert(loose.update(1,player));
      assert.equal(player.guns[1].skin,'rewind-mp5');
      assert.deepEqual(player.skinLoadout,{});
      player.motion.onEquip(1);
      assert(player.motion.rewind);
      loose.onDeath(player);
      loose.clear();
      loose.toss(bot,freshGun('acr'),0,.3);
      assert(loose.update(1,player));
      assert.equal(player.guns[1].skin,'oriental-pottery-acr');
      assert.deepEqual(player.skinLoadout,{});
      loose.onDeath(player);
      loose.clear();
      const porcelain=library.variants.get('oriental-pottery-usp');
      for(const rig of [hands.clone(),driver.clone()]) {
        const rest=restWeapon(rig,'usp',porcelain);
        assert(!rest.getObjectByName('FreshMagazine'));
        assert(!rest.getObjectByName('USP_frame'));
        assert(rest.getObjectByName('uspRim'));
        assert(rest.getObjectByName('uspBody').children.some(p=>p.material.map && p.material.envMap));
        assert(rest.getObjectByName('uspSlide').children.some(p=>p.material.map && p.material.envMap));
      }
      loose.onDeath(player);
      loose.clear();
      loose.toss(opponent,freshGun('usp'),0,.3);
      assert(loose.update(1,player));
      assert.equal(player.guns[2].skin,'oriental-pottery-usp');
      assert.deepEqual(player.skinLoadout,{});
      loose.clear();
      opponent.guns[1]=freshGun('ak');
      loose.toss(opponent,opponent.guns[1],0,.3);
      assert(loose.update(1,player));
      assert.equal(player.guns[1].skin,'goldsmith-ak');
      assert.deepEqual(player.skinLoadout,{});
      loose.clear();
      wallet={coins:0,owned:['goldsmith'],equipped:null};
      await prepareMatchSkins(loader,arsenal,player,[bot,opponent],()=>0);
      assert.deepEqual(player.skinLoadout,{});
      wallet.equipped='goldsmith';
      await prepareMatchSkins(loader,arsenal,player,[bot,opponent],()=>.99);
      assert.equal(player.skinLoadout.deagle,'goldsmith');
      // With a high roll the second bot takes the older alternative to each new finish.
      assert.equal(loads,2*weapons.length+matchSkins.length);
      const {gildedSpring}=await import('../src/weapons/skin-choice.js');
      const spring=gildedSpring.items.map(s=>s.id);
      wallet={coins:0,owned:spring,equipped:spring};
      const mixed=await prepareMatchSkins(loader,arsenal,player,[bot],()=>.5);
      assert.equal(mixed.variants.size,matchSkins.length);
      assert.equal(mixed.variants.get('goldsmith-hatchet').skins.dagger.name,'Hatchet');
      assert.equal(mixed.variants.get('gilded-spring-war-fan').skins.dagger.name,'WarFan');
      assert.equal(mixed.variants.get('gilded-spring-acr').skins.acr.userData.gripProfile,'firecracker');
      assert.equal(mixed.variants.get('gilded-spring-usp').skins.usp.userData.gripProfile,'cherry-blossom');
      for(const item of gildedSpring.items){
        assert.equal(player.skinLoadout[item.weapon],item.id);
        assert.notEqual(bot.skinLoadout[item.weapon],item.id);
      }
      const fallback=await prepareMatchSkins({loadAsync:async()=>{throw Error('offline');}},arsenal,player,[bot]);
      assert.equal(fallback.variants.size,0);
    });

    await t.test('Goldsmith coats both magazines, preserves animation nodes and restores shared pistol finishes',async()=>{
      const {goldsmithLibrary}=await import('../src/weapons/goldsmith.js');
      const {fitWeapon}=await import('../src/weapons/armory-models.js');
      const local=await goldsmithLibrary({loadAsync:async()=>({scene:await load('Goldsmith-Desert-Eagle')})},arsenal,true);
      assert.equal(await goldsmithLibrary({loadAsync:async()=>{throw Error('offline');}},arsenal,true),arsenal);
      for(const rig of [hands,await load('WeaponDriver')]) {
        const pistol=rig.getObjectByName('USP');
        const names=['Magazine_body','Magazine_plate','Fresh_Magazine_body','Fresh_Magazine_plate','Trigger','Hammer_1'];
        const parts=names.map(name=>pistol.getObjectByName(name));
        const stock=parts.map(mesh=>mesh.material);
        for(const id of ['deagle','bm93r','deagle','usp','bm93r','p228']) {
          fitWeapon(rig,id,local);
          for(const name of ['Magazine','FreshMagazine']) {
            const socket=pistol.getObjectByName(name);
            assert.equal(socket.children.filter(c=>c.name==='bm93rExtension').length,id==='bm93r'?1:0);
          }
          for(const [i,mesh] of parts.entries()) {
            assert.equal(pistol.getObjectByName(names[i]),mesh);
            if(id==='deagle') assert(mesh.material.metalness===1 && mesh.material.envMap);
            else assert.equal(mesh.material,stock[i]);
          }
        }
      }
    });
  });
