import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Scene} from '../vendor/three.module.min.js';

test('Remote feeds show one equipped operator at the body, then return to hands only',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hooks.deregister();delete globalThis.self;delete globalThis.createImageBitmap;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {remoteOperator}=await import('../src/agents/remote-operator.js');
  const loader=new GLTFLoader(),assets={};
  for(const name of ['WeaponDriver','Scout','Miro']){
    const b=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    assets[name]=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  }
  const world=new Scene(),p={x:2,z:6,ground:1,height:.25,duck:0,lookYaw:.43,kit:{}};
  const operator=remoteOperator(world,p);
  operator.equip('Bastion');
  assert.equal(world.children.length,0);
  for(const hero of ['Scout','Miro','Scout']){
    p.hero=hero;p.hp=100;p.remote=null;
    operator.equip(hero,assets.WeaponDriver,assets[hero]);
    operator.update(.03);
    const root=p.model.scene;
    assert.equal(world.children.length,1);
    assert.equal(root.visible,false);
    p.remote={kind:hero==='Scout'?'drone':'camera',age:1,x:-7,z:-10,yaw:2};
    for(let i=0;i<10;i++)operator.update(.03);
    assert.deepEqual(root.position.toArray(),[2,1.25,6]);
    assert.equal(root.rotation.y,p.lookYaw);
    const visible=[];
    root.traverseVisible(o=>visible.push(o.name));
    assert.ok(visible.includes(hero));
    assert.ok(visible.includes(hero==='Scout'?'DroneTablet':'MiroPhone'));
    assert.ok(!visible.includes(hero==='Scout'?'Miro':'Scout'));
    p.hp=0;operator.update(.03);
    assert.equal(root.visible,false);
    p.hp=100;operator.update(.03);
    assert.equal(root.visible,true);
    p.remote=null;operator.update(.03);
    assert.equal(root.visible,false);
    operator.equip('Bastion');
    assert.equal(root.visible,false);
  }
});
