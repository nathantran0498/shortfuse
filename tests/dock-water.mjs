import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.min.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
const hook=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
const {waterLevel,waterStrike,flotation,berth,harbourWater}=await import('../src/modes/campaign/dock-water.js');
const {impact,dives}=await import('../src/modes/campaign/dock-film.js');
const {harbour}=await import('../src/modes/campaign/dock-harbour.js');
const {scenery}=await import('../src/modes/campaign/scenario-scenery.js');
hook.deregister();

test('DOCK 07 · shots clear the actual pier edge before contacting a moving crest',()=>{
  const ray=angle=>new T.Ray(new T.Vector3(25,1.63,-26),new T.Vector3(0,angle,-1).normalize());
  for(const t of [0,.04,.2,1,7,43]){
    const hit=waterStrike(ray(-.31),62,t);
    assert(hit&&hit.z< -28);
    assert(Math.abs(hit.y+1-waterLevel(hit.x,hit.z,t))<.001);
    assert(!waterStrike(ray(-1.52),64,t));
    assert(!waterStrike(ray(-.33),3,t));
    assert(!waterStrike(ray(.33),64,t));
  }
  for(const d of dives){
    const {at,x,z}=impact(d),airtime=at-d.at;
    assert(Math.abs(1+airtime*(d.vy-4.905*airtime)-waterLevel(x+berth.x,z+berth.z,at))<.001);
  }
});

test('DOCK 07 · heave and trim follow the water, a stopped boat loses thrust and foam decays',()=>{
  const s=new T.Scene(),boat=new T.Group(),water=harbourWater(s,true);
  const u=water.mesh.material.uniforms;
  for(let i=0;i<120;i++){
    const t=i/30;
    water.update(t,boat,berth.x+t,berth.z,.1,6);
    assert.equal(boat.position.y,flotation(berth.x+t,berth.z,t,.1).heave);
    assert(Math.abs(boat.rotation.x)<.135&&Math.abs(boat.rotation.z)<.071);
    assert.equal(u.drive.value,1);
  }
  assert.equal(u.trail.value,1);
  water.update(4,boat,29,berth.z,.1,0);
  assert.equal(u.drive.value,0);assert(u.trail.value>.85);
  water.update(10,boat,29,berth.z,.1,0);
  assert(u.trail.value<.01);
  water.mesh.material.dispose();
});

test('DOCK 07 · the bow, rails and fenders stay clear of the quay throughout docking',t=>{
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document;});
  const scene=new T.Scene(),sail=harbour(scene,scenery(scene),()=>.4);
  const m={wave:3,active:true,device:{hp:90},elapsed:0,duration:60};
  let minGap=Infinity;
  for(let i=0;i<=120;i++){
    m.elapsed=i/2;sail(100+m.elapsed,m);
    for(const part of sail.launch.children)if(part.isMesh){
      const box=new T.Box3().setFromObject(part,true);
      minGap=Math.min(minGap,-28-box.max.z);
    }
  }
  assert(minGap>0,'Hull clearance '+minGap);
  assert.equal(sail.launch.position.x,berth.x);
  assert.equal(sail.launch.position.z,berth.z);
  const stop=sail.water.mesh.material.uniforms;
  assert.equal(stop.drive.value,0);
  sail.water.mesh.material.dispose();
});

test('Dock reflections reuse stationary views and restore scene updates after a failed draw',()=>{
  const scene=new T.Scene(),boat=new T.Group(),camera=new T.PerspectiveCamera();
  const water=harbourWater(scene,false);
  camera.position.set(20,1.63,-20);
  let draws=0,target=null;
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>target=t,clear(){},
    render(world){assert.equal(world.matrixWorldAutoUpdate,false);draws++;}
  };
  function draw(t,speed=0){
    water.update(t,boat,berth.x,berth.z,0,speed);
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    water.mesh.onBeforeRender(renderer,scene,camera);
    assert.equal(scene.matrixWorldAutoUpdate,true);
    assert.equal(target,null);
  }
  for(let i=0;i<60;i++)draw(i/60);
  assert.equal(draws,10);
  camera.rotation.y=.1;draw(.96);assert.equal(draws,11);
  draw(1,2);assert.equal(draws,12);
  renderer.render=()=>{throw Error('test draw');};
  assert.throws(()=>draw(1.2),/test draw/);
  assert.equal(scene.matrixWorldAutoUpdate,true);
  assert.equal(target,null);
  assert(water.mesh.visible);
  water.mesh.material.dispose();
});
