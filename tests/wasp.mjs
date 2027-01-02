import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {createWaspEffects,waspImpacts} from '../src/modes/campaign/echo-wasp.js';

const timing={hit:.2,crash:1.1,scan:[.46,3.44],lock:[.8,1.83],shot:[.75,53/60],ports:['Port_L','Port_R']};
function setup(){
  const scene=new T.Scene(),model=new T.Group();scene.add(model);
  for(const name of ['Hull','Eye','Port_L','Port_R']){
    const g=new T.Group();g.name=name;model.add(g);
  }
  const eye=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  eye.name='Wasp_Eye';model.add(eye);
  model.getObjectByName('Port_L').position.x=.07;
  model.getObjectByName('Port_R').position.x=-.07;
  model.rotation.set(.5,1.1,.75);
  return {scene,model,eye,fx:createWaspEffects(scene,model,timing)};
}
test('Wasp alternates emitters, follows bank and cancels effects on a new clip',()=>{
  const {scene,model,eye,fx}=setup();
  const bolts=()=>scene.getObjectsByProperty('isMesh',true).filter(o=>!o.isInstancedMesh&&o!==eye&&o.visible);
  for(const [i,time] of timing.shot.entries()){
    fx.sample('Fire',time+.02);
    const port=model.getObjectByName(timing.ports[i]);
    const pos=port.getWorldPosition(new T.Vector3()),dir=port.getWorldDirection(new T.Vector3());
    assert.equal(bolts().length,3);
    for(const bolt of bolts())assert.ok(bolt.position.clone().sub(pos).normalize().dot(dir)>.999999);
    fx.sample('Rest',0);assert.equal(bolts().length,0);
  }
  fx.sample('Lock',1);assert.ok(eye.material.emissiveIntensity>1);
  fx.sample('Fall',2.3);assert.equal(eye.material.emissiveIntensity,0);
  fx.sample('Hover',.25);assert.equal(eye.material.emissiveIntensity,1);
  fx.dispose();assert.deepEqual(scene.children,[model]);
});
test('Wasp replays both floor impacts and clears spark history when scrubbing',()=>{
  const {scene,fx}=setup();
  const sparks=scene.getObjectByProperty('isInstancedMesh',true);
  for(const k of ['Hit_Body','Hit_Rotor','Fall']){
    const samples=[];fx.prepare(k,t=>samples.push(t));
    assert.deepEqual(samples,k==='Fall'?[.2,1.1,1.42]:[.2]);
    for(const {at} of waspImpacts(k,timing)){
      fx.sample(k,at+.01);assert.ok(sparks.count>0);
      const m=sparks.instanceMatrix.array.slice();
      fx.sample(k,.1);assert.equal(sparks.count,0);
      fx.sample(k,at+.01);assert.deepEqual(sparks.instanceMatrix.array,m);
    }
  }
  fx.dispose();
});
