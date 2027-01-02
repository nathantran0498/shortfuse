import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {createSentinelEffects,sentinelCues} from '../src/modes/campaign/echo-sentinel.js';

const order=['L0','R0','L5','R5','L2','R2','L3','R3','L1','R1','L4','R4'];
const rig={order,events:{Rockets:order.map((_,i)=>.8+i*.16),Intercept:[.92,1.84],Pod_Down:[.49],Destroyed:[.31,.69,1.08]}};
test('Sentinel launches once from each socket, alternating pods',()=>{
  const cues=sentinelCues('Rockets',rig);
  assert.deepEqual(cues.map(v=>v.mount),order.map(id=>'Cap_'+id));
  assert.deepEqual(sentinelCues('Intercept',rig).map(v=>v.mount),['Lens_L','Lens_R']);
  assert.deepEqual(sentinelCues('Drive',rig),[]);
});
test('Sentinel captures shot origin before recoil and restores materials when scrubbing',()=>{
  const scene=new T.Scene(),model=new T.Group();
  scene.add(model);
  for(const name of ['Turret','Pod_L','Pod_R','Cap_L0','Cap_R0']){
    const joint=new T.Group();joint.name=name;model.add(joint);
    const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
    mesh.name='Sentinel_'+name;model.add(mesh);
  }
  const left=model.getObjectByName('Sentinel_Pod_L'),right=model.getObjectByName('Sentinel_Pod_R');
  const a=left.material,b=right.material,fx=createSentinelEffects(scene,model,rig);
  const shots=fx.prepare('Pod_Down',t=>{model.getObjectByName('Pod_L').position.x=t;});
  assert.equal(shots[0].p.x,.49);
  model.getObjectByName('Pod_L').position.x=1;
  fx.sample('Pod_Down',.52);assert.notEqual(left.material,a);assert.equal(right.material,b);
  assert.equal(shots[0].p.x,.49);
  fx.sample('Pod_Down',0);assert.equal(left.material,a);
  fx.prepare('Destroyed',()=>{});fx.sample('Destroyed',1.4);
  assert.notEqual(right.material,b);
  fx.dispose();assert.equal(scene.children.length,1);
  assert.equal(left.material,a);assert.equal(right.material,b);
});

function damageScene() {
  const scene=new T.Scene(),model=new T.Group();
  scene.add(model);
  const failures=['Pod_L','Lens_R','Lens_L','Pod_R','Mantlet','Turret'];
  for(const n of [...failures,'Cap_L0','Cap_R0','Sensor_L','Sensor_R','Gun','Muzzle']){
    const bone=new T.Group();bone.name=n;model.add(bone);
    const piece=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
    piece.name='Sentinel_'+n;model.add(piece);
  }
  const fx=createSentinelEffects(scene,model,{...rig,failures,
    events:{...rig.events,Breakdown:[.95,3.25,5.28,7.43,9.8,12.8],Cannon:[.82]}});
  const plumes=()=>failures.filter(n=>scene.getObjectByName('Burn_'+n).visible);
  const pieces=()=>scene.children[1].children.filter(x=>x.name.startsWith('Splinters_')).reduce((s,x)=>s+x.count,0);
  return {scene,model,fx,plumes,pieces,failures};
}

test('Sentinel accumulates module damage across clip changes and follows moving mounts until defeat',()=>{
  const {scene,model,fx,plumes,pieces,failures}=damageScene();
  assert.equal(fx.breakModule('Pod_R',9),true);
  fx.sample('Watch',0,9.12);
  assert.ok(pieces()>0);
  assert.equal(model.getObjectByName('Sentinel_Cap_R0').visible,false);
  assert.equal(model.getObjectByName('Sentinel_Cap_L0').visible,true);
  assert.deepEqual(plumes(),['Pod_R']);
  const flame=scene.getObjectByName('Burn_Pod_R'),position=flame.position.clone();
  model.getObjectByName('Pod_R').position.x+=2;
  fx.prepare('Drive',()=>{});
  fx.sample('Drive',.07,300);
  assert.equal(pieces(),0);
  assert.equal(flame.position.x,position.x+2);
  assert.equal(fx.breakModule('Pod_R',300),false);
  for(const part of ['Sensor_L','Sensor_R','Pod_L','Turret'])assert.ok(fx.breakModule(part,301));
  fx.prepare('Cannon',()=>{});
  fx.sample('Cannon',.86,10000);
  assert.deepEqual(plumes(),failures.slice(0,5));
  assert.equal(pieces(),0);
  assert.equal(scene.getObjectByName('HotMetal').count,90);
  const size=scene.children[1].children.length;
  for(let i=0;i<256;i++)fx.sample('Cannon',.86,10001+i);
  assert.equal(scene.children[1].children.length,size);
  assert.ok(fx.defeat(10260));
  assert.equal(fx.defeat(10261),false);
  fx.sample('Watch',0,10260.01);
  assert.deepEqual(plumes(),['Turret']);
  assert.equal(scene.getObjectByName('HotMetal').count,0);
  fx.sample('Watch',0,10270);
  assert.equal(pieces(),0);assert.deepEqual(plumes(),[]);
  assert.equal(fx.breakModule('Lens_L',10271),false);
  fx.resetDamage();
  assert.equal(model.getObjectByName('Sentinel_Cap_R0').visible,true);
  assert.ok(fx.breakModule('Lens_L',0));fx.dispose();assert.equal(scene.children.length,1);
});

test('Sentinel only breaks at actual failure times, including reverse seek and replay',()=>{
  const {fx,plumes,pieces,failures}=damageScene();
  fx.prepare('Breakdown',()=>{});
  for(const [t,count] of [[.94,0],[.95,1],[3.25,2],[5.28,3],[7.43,4],[12.799,5],[15.5,0],[4.2,2],[0,0],[10,5]]){
    fx.sample('Breakdown',t);
    assert.deepEqual(plumes(),failures.slice(0,count));
    if(t===.95||t===10)assert.ok(pieces()>0);
    if(t===0||t===15.5||t===12.799)assert.equal(pieces(),0);
  }
  fx.dispose();
});
