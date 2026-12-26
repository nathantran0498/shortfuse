import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as module from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {guns,freshGun} from '../loadout.js';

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
    const {createDrops}=await import('../drops.js');
    const loader=new GLTFLoader();
    async function load(name) {
      const bytes=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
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

    await t.test('Bot rolls survive swaps, drops and spectating independently of player ownership',async t=>{
      const {prepareMatchSkins}=await import('../match-skins.js');
      const {bindArsenal,followArsenal}=await import('../armory-models.js');
      const {newWallet,walletKey,hasGoldsmith}=await import('../skin-choice.js');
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
      const loader={loadAsync:async()=>{loads++;return {scene:await load('Goldsmith-Desert-Eagle')};}};
      const player={x:0,z:0},bot={x:0,z:0,team:0},opponent={x:0,z:0,team:1};
      const rolls=[.95,.05];
      const library=await prepareMatchSkins(loader,arsenal,player,[bot,opponent],()=>rolls.shift());
      assert.equal(hasGoldsmith(),false);
      const loose=createDrops(scene,hands,{open:()=>true,clear:()=>true,dropPoint:()=>null},()=>{},library);
      const driver=await load('WeaponDriver');
      for(const actor of [player,bot,opponent]) {
        const rig=driver.clone();
        actor.motion={slot:2};
        actor.guns={};
        bindArsenal(actor,library,rig);
        for(const id of ['deagle','usp','deagle']) {
          actor.guns[2]=freshGun(id);
          actor.motion.onEquip(2);
          const plate=rig.getObjectByName('USP').getObjectByName('Magazine_plate');
          assert.equal(plate.material.name.startsWith('24K'),actor===bot && id==='deagle');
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
      assert.equal(loads,1);
      wallet={coins:0,owned:['goldsmith'],equipped:null};
      await prepareMatchSkins(loader,arsenal,player,[bot,opponent],()=>0);
      assert.deepEqual(player.skinLoadout,{});
      wallet.equipped='goldsmith';
      await prepareMatchSkins(loader,arsenal,player,[bot,opponent],()=>.99);
      assert.equal(player.skinLoadout.deagle,'goldsmith');
      assert.equal(loads,3);
      const fallback=await prepareMatchSkins({loadAsync:async()=>{throw Error('offline');}},arsenal,player,[bot]);
      assert.equal(fallback.variants.size,0);
    });

    await t.test('Goldsmith coats both magazines, preserves animation nodes and restores shared pistol finishes',async()=>{
      const {goldsmithLibrary}=await import('../goldsmith.js');
      const {fitWeapon}=await import('../armory-models.js');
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
