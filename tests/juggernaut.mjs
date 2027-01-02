import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {juggernautImpacts,createJuggernautEffects} from '../src/modes/campaign/echo-juggernaut.js';

const timing={shot:Array.from({length:11},(_,i)=>.8+i*8/60),launch:1.45,hit:.2};
function fixture(){
  const scene=new T.Scene(), model=new T.Group();
  for(const key of ['Head','Chest','Shin_R','Muzzle','Port']){
    const obj=new T.Group();obj.name=key;model.add(obj);
  }
  model.rotation.set(.26,.78,.1);
  scene.add(model);
  return {scene,model,fx:createJuggernautEffects(scene,model,timing)};
}

test('Juggernaut uses the arm port for Launch and the HMG muzzle for Fire while scrubbing',()=>{
  const {scene,model,fx}=fixture();
  const visible=()=>scene.getObjectsByProperty('isMesh',true).filter(m=>!m.isInstancedMesh&&m.visible);
  for(const [key,clip,times,axis,count] of [
    ['Port','Launch',[timing.launch],[55,-126,0],2],
    ['Muzzle','Fire',timing.shot,[0,0,1],3]
  ]){
    const anchor=model.getObjectByName(key);
    for(const t of times){
      anchor.rotation.set(t,.65,.1);
      anchor.position.set(.2,t,1);
      fx.sample(clip,t+.02);
      const origin=anchor.getWorldPosition(new T.Vector3());
      const forward=new T.Vector3(...axis).transformDirection(anchor.matrixWorld);
      assert.equal(visible().length,count);
      for(const obj of visible()){
        assert.ok(obj.position.clone().sub(origin).normalize().dot(forward)>.999999);
        assert.ok(obj.getWorldDirection(new T.Vector3()).dot(forward)>.999999);
      }
      fx.sample(clip,.45);assert.equal(visible().length,0);
    }
    assert.deepEqual(juggernautImpacts(clip,timing),[]);
  }
  fx.dispose();assert.deepEqual(scene.children,[model]);
});

test('Juggernaut hit reactions reconstruct the same impact when seeking backwards',()=>{
  const {scene,model,fx}=fixture();
  const mesh=scene.getObjectByProperty('isInstancedMesh',true);
  for(const [name,zone,count] of [['Hit_Body','body',7],['Hit_Leg','legs',5],['Hit_Head','head',17],['Fall','body',7]]){
    const [cue]=juggernautImpacts(name,timing);
    assert.equal(cue.zone,zone);
    fx.prepare(name,t=>assert.equal(t,timing.hit));
    fx.sample(name,.238);
    assert.equal(mesh.count,count);
    const first=mesh.instanceMatrix.array.slice();
    fx.sample(name,.08);assert.equal(mesh.count,0);
    fx.sample(name,.238);assert.deepEqual(mesh.instanceMatrix.array,first);
  }
  fx.dispose();assert.deepEqual(scene.children,[model]);
});
