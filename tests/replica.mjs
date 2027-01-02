import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {replicaImpacts,createReplicaEffects} from '../src/modes/campaign/echo-replica.js';

const timing={hit:.2};
function fixture(){
  const scene=new T.Scene(), model=new T.Group();
  for(const key of ['Head','Chest','Shin_R']){
    const obj=new T.Group();obj.name=key;model.add(obj);
  }
  model.rotation.set(.26,.78,.1);
  scene.add(model);
  return {scene,model,fx:createReplicaEffects(scene,model,timing)};
}

test('Replica hit reactions reconstruct the same impact when seeking backwards',()=>{
  const {scene,model,fx}=fixture();
  const mesh=scene.getObjectByProperty('isInstancedMesh',true);
  for(const [name,zone,count] of [['Hit_Body','body',7],['Hit_Leg','legs',5],['Hit_Head','head',17],['Fall','body',7]]){
    const [cue]=replicaImpacts(name,timing);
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
