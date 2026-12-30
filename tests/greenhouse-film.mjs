import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {descentSeconds} from '../src/modes/campaign/greenhouse-mission.js';
import {heroes} from '../src/agents/agents.js';
import {synthesize} from '../src/audio/weapon-audio.js';

test('GREENHOUSE · lift descent, native hand contact, camera orbit and reusable Hive rig',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hooks.deregister();delete globalThis.self;delete globalThis.createImageBitmap;delete globalThis.document;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {descent,descentCues}=await import('../src/modes/campaign/greenhouse-film.js');
  const {createScout}=await import('../src/agents/scout.js');
  const {dress}=await import('../src/agents/uniforms.js');
  const {bindArsenal}=await import('../src/weapons/armory-models.js');
  const loader=new GLTFLoader(),assets={};
  async function load(name){
    const buf=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    const asset=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
    assets[name.split('/').at(-1)]=asset;
  }
  for(const name of ['WeaponDriver','Scout','Arsenal','outbreak/hive'])await load(name);
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const world=new T.Scene(),model=createScout(assets.WeaponDriver);
  const p={hero:'Scout',model,motion:model.motion,guns:{1:{id:'ak'},2:{id:'usp'}}};
  const library={stock:assets.Arsenal.scene,variants:new Map()};
  dress(model.scene,assets.Scout,p.hero);
  bindArsenal(p,library,model.scene);
  world.add(model.scene);
  const liveSound=()=>assert.fail('Live weapon audio during cutscene');
  model.motion.onInterval=liveSound;

  const film=descent(assets,library,[p]);
  let scene,view;
  const screen={clear(){},render(s,c){scene=s;view=c;}};
  const frame=t=>film.render(screen,t,1/30,16/9);
  frame(0);
  const deck=scene.getObjectByName('Freight lift'),grip=scene.getObjectByName('Release grip');
  const left=scene.getObjectByName('Blast door L'),right=scene.getObjectByName('Blast door R');
  const boss=scene.getObjectByName('The Hive • prologue');
  const point=obj=>obj.getWorldPosition(new T.Vector3());
  const framed=obj=>{
    const v=point(obj).project(view);
    assert(Math.abs(v.x)<.94&&Math.abs(v.y)<.87&&Math.abs(v.z)<1);
  };
  const rig=model.scene.userData.deform.root;
  assert.equal(model.scene.parent,scene);
  assert(deck.position.y>10);
  assert(!boss.visible);
  frame(4.5);assert(Math.abs(deck.position.y)<.01);
  const high=point(grip).y;
  for(const t of [9.4,9.63,9.78,10.1]){
    frame(t);framed(grip);
    const knuckle=point(rig.getObjectByName('L_Mid1'));
    assert(knuckle.distanceTo(point(grip))<.043);
    assert.equal(right.position.x-left.position.x,0);
  }
  assert(high-point(grip).y>.29);
  frame(12.3);framed(rig.getObjectByName('Head'));
  assert(left.position.x<0&&right.position.x>0);
  frame(14.7);assert(right.position.x-left.position.x>8.5);
  frame(16.9);assert(view.position.z<20&&view.position.y>7);
  assert(!boss.visible);
  frame(21.1);assert(boss.visible);framed(boss.getObjectByName('Spine02'));
  frame(22.6);
  assert(descentCues.every(([at],i)=>at<descentSeconds&&(!i||at>descentCues[i-1][0])));
  for(const name of new Set(descentCues.map(c=>c[1]))){
    const audio=synthesize(name);
    assert(audio.every(Number.isFinite)&&audio.some(x=>x!==0),name);
  }
  film.dispose();
  assert.equal(scene.children.length,0);assert.equal(model.scene.parent,world);
  assert.equal(model.motion.onInterval,liveSound);
  assert(assets.hive.scene.getObjectByName('Spine02'));
  assert(!assets.hive.scene.parent);

  // Any hero can be the only survivor. Exercise the local player's full
  // body as well as the borrowed bot above, across different arm lengths.
  for(const hero of heroes){
    if(!assets[hero])await load(hero);
    const solo=descent(assets,library,[{hero,guns:p.guns}]);
    const seek=t=>solo.render(screen,t,.04,4/3);
    seek(8.7);
    const body=scene.children.find(o=>o.userData.deform).userData.deform.root;
    const handle=scene.getObjectByName('Release grip');
    for(const t of [9.4,9.63,9.78,10.1]){
      seek(t);framed(handle);
      const joint=name=>point(body.getObjectByName('L_'+name));
      const mid=joint('Mid1'),wrist=joint('Hand');
      const bend=wrist.clone().sub(joint('Forearm')).angleTo(mid.clone().sub(wrist));
      assert(mid.distanceTo(point(handle))<.043,hero+' lost contact at '+t);
      assert(bend<Math.PI/3,hero+' overextended the wrist at '+t);
    }
    seek(12);framed(body.getObjectByName('Head'));
    solo.dispose();
  }
});
