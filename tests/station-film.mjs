import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {marks,filmDuration} from '../src/modes/campaign/station-boarding.js';

test('STATION · closing doors, framing the last survivor, pursuit and returning the live rig',async t=>{
  const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
  const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{hooks.deregister();delete globalThis.self;delete globalThis.createImageBitmap;delete globalThis.document;});
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
  const {dockDeparture,dives,impact}=await import('../src/modes/campaign/dock-film.js');
  const {departure,departureCues}=await import('../src/modes/campaign/station-film.js');
  const {createScout}=await import('../src/agents/scout.js');
  const {dress}=await import('../src/agents/uniforms.js');
  const {bindArsenal}=await import('../src/weapons/armory-models.js');
  const loader=new GLTFLoader(),assets={};
  for(const name of ['WeaponDriver','Scout','Arsenal','outbreak/runner','outbreak/walker']){
    const buf=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    const asset=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
    if(name.startsWith('outbreak/'))asset.userData.speed=asset.parser.json.animations.find(c=>c.name==='Run').extras.speedMps;
    assets[name.split('/').at(-1)]=asset;
  }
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
  const film=departure(assets,library,[{p,mark:marks[0]}]);
  let scene,view;
  const screen={clear(){},render(s,c){scene=s;view=c;}};
  const frame=t=>film.render(screen,t,1/30,16/9);
  frame(0);
  const left=scene.getObjectByName('Door L'),right=scene.getObjectByName('Door R');
  assert(right.position.z-left.position.z>3);
  assert.equal(model.scene.parent,scene);
  frame(1.15);
  assert(right.position.z-left.position.z<1.01);
  for(const t of [1.5,2.8,3.34,4.9]){
    frame(t);
    const point=model.scene.position.clone().add(new T.Vector3(0,1.32,0)).project(view);
    assert(Math.abs(point.x)<.85&&Math.abs(point.y)<.85&&point.z<1);
    assert(model.scene.visible);
  }
  frame(7);
  const track=scene.children.find(o=>o.position.z<-.5&&o.isGroup);
  const initial=track.position.z;
  const crowd=track.children.filter(o=>o.isGroup);
  assert(crowd.length>=8&&crowd.some(o=>o.visible));
  const pos=crowd[0].position.z;
  frame(9.5);
  assert(track.position.z<initial-9&&crowd[0].position.z>pos);
  assert(departureCues.every(([time],i)=>time<filmDuration&&(!i||time>departureCues[i-1][0])));
  film.dispose();
  assert.equal(model.scene.parent,world);
  assert.equal(model.motion.onInterval,liveSound);
  assert.equal(scene.children.length,0);

  // The same bot can appear on either evacuation, even if it is alone.
  const dock=dockDeparture(assets,library,[p]);
  const shots=dock.cues.filter(([,name])=>name==='plunge');
  assert.equal(shots.length,2);
  for(const [i,d] of dives.entries()){
    assert(impact(d).z<.65); // Both land at least 1.64 m past the quay edge.
    assert.equal(impact(d).at,shots[i][0]);
  }
  dock.render(screen,0,.05,16/9);
  const boat=scene.getObjectByName('DOCK 07 • Rescue launch');
  assert(boat&&boat.children.some(o=>o.material?.name==='Rescue launch glass'&&o.material.transparent));
  assert(model.scene.position.z>2.14);
  dock.render(screen,6.5,.05,16/9);
  assert(Math.abs(model.scene.position.z)<1.7);
  const start=boat.position.clone();
  for(let i=0;i<23;i++){
    dock.render(screen,6.54+.09*i,.09,16/9);
    for(const part of boat.children)if(part.isMesh){
      assert(new T.Box3().setFromObject(part,true).max.z<2.295,'Clears quay during cast-off');
    }
  }
  dock.render(screen,9.5,.05,16/9);
  assert(boat.position.x>start.x+6&&boat.position.z<start.z);
  assert(scene.children.some(o=>o.isInstancedMesh&&o.count>414));
  dock.dispose();
  assert.equal(model.scene.parent,world);
  assert.equal(model.motion.onInterval,liveSound);
  assert.equal(scene.children.length,0);
});
