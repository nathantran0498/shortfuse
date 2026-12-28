import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Bone,Group,Vector3,Skeleton} from '../vendor/three.module.min.js';
import {buildAgentRig} from '../src/agents/agent-rig.js';
import {heroes} from '../src/agents/agents.js';
import {fitSkeleton,createLocomotion,localTravel,strideCycle,swayWeapon,swayStrength} from '../src/agents/locomotion.js';
import {posture} from '../src/core/movement.js';


const bytes=readFileSync(new URL('../assets/models/WeaponDriver.glb',import.meta.url));
const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
const joints=doc.skins[0].joints;
function actor(hero) {
  const scene=new Group();
  const nodes=doc.nodes.map(n=>{
    const o=new Bone();
    o.name=n.name?.replaceAll('.','');
    if(n.translation) o.position.fromArray(n.translation);
    if(n.rotation) o.quaternion.fromArray(n.rotation);
    return o;
  });
  doc.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
  scene.add(nodes[joints[0]]);
  scene.updateMatrixWorld(true);
  const skeleton=new Skeleton(joints.map(i=>nodes[i]));
  const originals=skeleton.boneInverses.map(x=>x.clone());
  const asset=skeleton.boneInverses;
  fitSkeleton(scene,skeleton,hero);
  for(let i=0;i<asset.length;i++) assert(originals[i].equals(asset[i]));
  scene.updateMatrixWorld(true);
  skeleton.bones.forEach((bone,i)=>{
    const bind=bone.matrixWorld.clone().multiply(skeleton.boneInverses[i]);
    assert(bind.elements.every((v,i)=>Math.abs(v-Number(i%5===0))<1e-6));
  });
  const step=createLocomotion(scene);
  const at=name=>scene.getObjectByName(name).getWorldPosition(new Vector3());
  // During toe-off the ankle rises even though the front of the sole
  // still supports the body. Measure both ends of the foot in world space.
  function sole(side) {
    const foot=scene.getObjectByName('Foot'+side);
    const toe=hero==='Amore'?.122:.207;
    return Math.min(...[-toe,.073].map(z=>foot.localToWorld(new Vector3(0,-.108,z)).y));
  }
  return {step,at,sole,scene,skeleton};
}

test('All equipped rigs balance over their feet, with a support foot during low movement',()=>{
  for(const hero of heroes) {
    const {step,at,sole}=actor(hero);
    step(0,0);
    const head=at('Head');
    assert(Math.abs(head.z)<.115,hero);
    if(hero==='Amore') assert(Math.abs(head.z)<.065);
    for(let i=0;i<16;i++) step(1/60,1.95,1);
    for(let i=0;i<120;i++) {
      step(1/60,1.95,1);
      const a=at('FootL'),b=at('FootR');
      assert(Math.min(a.y,b.y)>=.107,hero);
      assert(Math.min(sole('L'),sole('R'))<.015,hero);
      assert(a.x<b.x,hero);
      assert(at('ShinL').y>.11 && at('ShinR').y>.11,hero);
      assert(Math.abs(head.y-at('Head').y-.44)<.06,hero);
    }
  }
});
test('Both feet alternate in a sprint and never swap sides during strafes or reversals',()=>{
  for(const hero of heroes) {
    const {step,at}=actor(hero);
    for(const x of [0,1,-1,0]) {
      let left=0,right=0;
      for(let i=0;i<80;i++) {
        step(1/60,6.45,0,{x,z:x?0:-1});
        const a=at('FootL'),b=at('FootR');
        assert(a.x<0 && b.x>0,hero);
        if(a.y<b.y-.1) left++;
        if(b.y<a.y-.1) right++;
      }
      assert(left>3 && right>3,hero);
    }
  }
});
test('Local stride follows movement independently of aim, including backwards',()=>{
  const dir=localTravel(1,0,Math.PI/2);
  assert(Math.abs(dir.x)<1e-6 && Math.abs(dir.z-1)<1e-6);
  const state={duck:0};
  posture(state,true,.05);assert.equal(state.duck,.15625);
  posture(state,false,.05);assert.equal(state.duck,0);
  posture(state,true,.2);assert.equal(state.duck,1);
});

test('Weapon sway follows actual travel and settles when blocked',()=>{
  const {step}=actor('Amore'),hands=new Group();
  for(const [speed,low] of [[6.45,0],[1.95,1]]) {
    step(0,0);
    const dt=strideCycle(speed,low)/speed/60;
    let phase=0,bob=0;
    for(let i=1;i<=60;i++) {
      phase=step(dt,speed,low);
      bob=swayStrength(bob,speed,low,dt);
      swayWeapon(hands,phase,bob);
      assert(Math.abs(hands.position.x-Math.sin(i*Math.PI/30)*bob*.012)<1e-8);
    }
    assert(low?bob<.25:bob>.95);
    for(let i=0;i<60;i++) {
      assert.equal(step(1/60,0,low),phase);
      bob=swayStrength(bob,0,low,1/60);
    }
    swayWeapon(hands,phase,bob);
    assert(hands.position.length()<1e-6);
  }
});

test('Crouching at rest lowers one knee and preserves a planted lead foot',()=>{
  for(const hero of heroes) {
    const {step,at}=actor(hero);
    step(0,0);
    const standing=['ShinL','ShinR'].map(at);
    const p={duck:0};
    for(let i=0;i<60;i++) {
      posture(p,true,1/60);
      step(1/60,0,p.duck);
    }
    const low=at('ShinR'),high=at('ShinL'),front=at('FootL'),rear=at('FootR');
    assert(low.y>.035 && low.y<.11,hero);
    assert(high.y>low.y+.23,hero);
    assert(Math.abs(front.y-.108)<.005,hero);
    assert(front.z<-.25 && rear.z>.4 && rear.y>.14,hero);
    for(let i=0;i<60;i++) {
      posture(p,false,1/60);
      step(1/60,0,p.duck);
    }
    for(const [i,joint] of ['ShinL','ShinR'].entries()) assert(at(joint).distanceTo(standing[i])<.01,hero);
  }
});

test('Both knees can take support, with no change of lead while resting',()=>{
  for(const hero of heroes) {
    const support=new Set();
    for(const distance of [.12,.635]) {
      const {step,at}=actor(hero);
      const dt=1.03/1.95/120;
      for(let i=0;i<120+Math.round(120*distance/1.03);i++) step(dt,1.95,1);
      const rear=at('FootL').z>at('FootR').z?'L':'R';
      support.add(rear);
      for(let i=0;i<60;i++) step(1/60,0,1,{x:1,z:0});
      assert(at('Shin'+rear).y<.115,hero);
      assert(at('Foot'+rear).z>.40,hero);
    }
    assert.equal(support.size,2,hero);
  }
});

test('Lowering the body preserves arm lengths, neck support and the grip on both sides',()=>{
  for(const hero of heroes) {
    const {step,at}=actor(hero);
    const chain=['L','R'].flatMap(side=>[
      ['Clavicle'+side,'UpperArm'+side],
      ['UpperArm'+side,'forearm'+side],
      ['forearm'+side,'wrist'+side]
    ]);
    chain.push(['Chest','Neck'],['Neck','Head'],['wristL','wristR']);
    const measure=([a,b])=>at(a).distanceTo(at(b));
    const lengths=chain.map(measure);
    for(let i=0;i<=60;i++) {
      step(1/60,i<30?6.45:0,Math.min(1,i/30));
      chain.forEach((pair,k)=>assert(Math.abs(measure(pair)-lengths[k])<1e-6,hero+' '+pair));
    }
  }
});

test('Individual armatures preserve neutral skin and both grip frames throughout a stride',()=>{
  const sockets=new Set(),pelves=new Set();
  for(const hero of heroes) {
    const {scene,skeleton,step}=actor(hero);
    const body=buildAgentRig(scene,skeleton,hero);
    const skin=body.skeleton;
    scene.updateMatrixWorld(true);
    skin.bones.forEach((bone,i)=>{
      assert.notEqual(bone,skeleton.bones[i]);
      const bind=bone.matrixWorld.clone().multiply(skin.boneInverses[i]);
      assert(bind.elements.every((v,j)=>Math.abs(v-Number(j%5===0))<1e-6),bone.name);
    });
    sockets.add(skin.boneInverses[12].elements.join());
    pelves.add(skin.boneInverses[1].elements.join());
    for(let frame=0;frame<48;frame++) {
      step(.02,frame<24?6.4:0,Math.min(1,frame/24));
      for(const side of ['R','L']) {
        scene.getObjectByName('UpperArm'+side).rotation.x=Math.sin(frame/9);
        scene.getObjectByName('forearm'+side).rotation.z=.4*Math.cos(frame/8);
      }
      scene.updateMatrixWorld(true);
      for(const i of [14,41]) {
        const grip=skeleton.bones[i].matrixWorld.elements;
        assert(skin.bones[i].matrixWorld.elements.every((x,j)=>Math.abs(x-grip[j])<1e-6),hero);
      }
    }
    body.dispose();
  }
  assert.equal(sockets.size,heroes.length);
  assert.equal(pelves.size,heroes.length);
});
