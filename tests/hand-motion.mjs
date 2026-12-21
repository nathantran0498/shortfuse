import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {createHandMotion,strikes} from '../hand-motion.js';

// Load the skin hierarchy and weapon clips without the mesh buffers or WebGL.
function rig(model) {
  const file=readFileSync(new URL('../models/'+model+'.glb',import.meta.url));
  const end=20+file.readUInt32LE(12);
  const g=JSON.parse(file.toString('utf8',20,end));
  function values(id) {
    const a=g.accessors[id],view=g.bufferViews[a.bufferView];
    return new Float32Array(file.buffer,file.byteOffset+end+8+(view.byteOffset||0)+(a.byteOffset||0),
      a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
  }
  const scene=new T.Group();
  const nodes=g.nodes.map(n=>{
    const bone=new T.Object3D();
    bone.name=T.PropertyBinding.sanitizeNodeName(n.name||'');
    if(n.translation) bone.position.fromArray(n.translation);
    if(n.rotation) bone.quaternion.fromArray(n.rotation);
    if(n.scale) bone.scale.fromArray(n.scale);
    return bone;
  });
  g.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
  for(const node of nodes) if(!node.parent) scene.add(node);
  const animations=g.animations.map(a=>new T.AnimationClip(a.name,-1,a.channels.map(({target,sampler})=>{
    const {input,output}=a.samplers[sampler];
    const key={translation:'position',rotation:'quaternion',scale:'scale'}[target.path];
    const Track=key==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
    return new Track(nodes[target.node].name+'.'+key,values(input),values(output));
  })));
  return {scene,animations};
}

test('Paired equip, spectator and knife contact share a clock at uneven frame times',()=>{
  const bodyRig=rig('Scout'),handsRig=rig('Hands');
  const body=createHandMotion(bodyRig),hands=createHandMotion(handsRig,body);
  const observer=createHandMotion(rig('Hands'));
  const wrist=bodyRig.scene.getObjectByName('wristR');
  const contacts=[];
  function step(dt) {
    body.advance(dt);
    const hit=hands.advance(dt);
    if(hit) contacts.push(hit);
    observer.mirror(body);
    for(const other of [body,observer]) {
      assert.equal(hands.slot,other.slot);
      assert.equal(hands.active,other.active);
      assert(Math.abs(hands.time-other.time)<1e-5,hands.active+' '+hands.time+' '+other.time);
    }
  }
  for(const [slot,duration] of [[1,.81],[2,.78],[3,.59]]) {
    hands.equip(slot);
    step(.063);
    assert(hands.lowering && hands.busy);
    step(.07199);
    const before=wrist.getWorldPosition(new T.Vector3());
    step(.00002);
    assert(wrist.getWorldPosition(new T.Vector3()).distanceTo(before)<.001);
    assert(!hands.lowering && hands.busy);
    step(duration-.13601);
    assert(hands.busy);
    step(.002);
    assert(!hands.busy);
  }
  for(const [n,heavy] of [false,true].entries()) {
    const strike=heavy?strikes.Stab:strikes.Slash;
    const length=wrist.position.length();
    assert(hands.attack(heavy));
    step(strike.impact-.001);
    assert.equal(contacts.length,n);
    step(.002);
    assert.equal(contacts[n],strike);
    for(let i=0;i<60;i++){
      assert(Math.abs(wrist.position.length()-length)<1e-5);
      step(.017);
    }
    assert.equal(contacts.length,n+1);
  }
});
