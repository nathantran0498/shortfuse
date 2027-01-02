import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {engineerImpacts,createEngineerEffects} from '../src/modes/campaign/echo-engineer.js';

const cues={shot:[.6,44/60,52/60,94/60,1.7,110/60],activate:.75,repair:[2.1,158/60,190/60],hit:.2};
const fixture=()=>{
  const scene=new T.Scene(), model=new T.Group();
  for(const key of ['Head','Chest','Shin_R','Muzzle','Socket','Scanner','Engineer_Helmet']){
    const obj=new T.Group();obj.name=key;model.add(obj);
  }
  scene.add(model);
  return {scene,model,fx:createEngineerEffects(scene,model,cues)};
};

test('Engineer replays head, torso and leg sparks when seeking in reverse',()=>{
  const {scene,model,fx}=fixture();
  const mesh=scene.getObjectByProperty('isInstancedMesh',true);
  for(const [name,zone,count] of [['Hit_Body','body',7],['Hit_Leg','legs',5],['Hit_Head','head',17],['Fall','body',7]]){
    const [cue]=engineerImpacts(name,cues);
    assert.equal(cue.zone,zone);
    fx.prepare(name,t=>assert.equal(t,cues.hit));
    fx.sample(name,.238);
    assert.equal(mesh.count,count);
    const first=mesh.instanceMatrix.array.slice();
    fx.sample(name,.08);assert.equal(mesh.count,0);
    fx.sample(name,.238);assert.deepEqual(mesh.instanceMatrix.array,first);
  }
  fx.dispose();
  assert.deepEqual(scene.children,[model]);
});

test('Sentry firing, repair and wrist controls follow their respective sockets',()=>{
  const {scene,model,fx}=fixture();
  const visible=()=>scene.getObjectsByProperty('isMesh',true).filter(m=>!m.isInstancedMesh && m.visible);
  for(const [clip,events,key,n] of [['Fire',cues.shot,'Muzzle',3],['Repair',cues.repair,'Socket',1],['Deploy',[cues.activate],'Scanner',1],['Retract',[cues.activate],'Scanner',1]]){
    assert.deepEqual(engineerImpacts(clip,cues),[]);
    const socket=model.getObjectByName(key);
    for(const t of events){
      socket.position.set(t,t*2,1);
      fx.sample(clip,t);
      assert.equal(visible().length,n);
      for(const m of visible())assert.equal(m.position.x,t);
    }
    fx.sample(clip,0);
    assert.equal(visible().length,0);
  }
  fx.dispose();
  assert.equal(scene.children.length,1);
});
