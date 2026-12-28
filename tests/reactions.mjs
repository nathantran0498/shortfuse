import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {createReaction,createSparks,incoming} from '../src/core/reactions.js';

const target={x:3,z:-5};
const directions={Front:[0,-1],Back:[0,1],Left:[-1,0],Right:[1,0]};
for(const yaw of [0,.68,-Math.PI/2,Math.PI]) {
  for(const [name,[x,z]] of Object.entries(directions)) {
    const source={x:target.x+x*Math.cos(yaw)+z*Math.sin(yaw),
      z:target.z+z*Math.cos(yaw)-x*Math.sin(yaw)};
    assert.equal(incoming(target,source,yaw),name);
  }
}

// Read just the animation channels from the shipped GLB, without a WebGL context.
const bytes=readFileSync(new URL('../assets/models/WeaponDriver.glb',import.meta.url));
const end=20+bytes.readUInt32LE(12);
const gltf=JSON.parse(bytes.toString('utf8',20,end));
function floats(index) {
  const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView];
  assert.equal(a.componentType,5126);
  return new Float32Array(bytes.buffer,bytes.byteOffset+end+8+(view.byteOffset||0)+(a.byteOffset||0),
    a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
}
const scene=new T.Group();
const animations=gltf.animations.filter(a=>/^(Hit|Death)/.test(a.name)).map(a=>{
  const tracks=a.channels.map(({sampler,target})=>{
    const data=a.samplers[sampler];
    const name=T.PropertyBinding.sanitizeNodeName(gltf.nodes[target.node].name);
    if(!scene.getObjectByName(name)) {
      const node=new T.Group();
      node.name=name;
      scene.add(node);
    }
    const key={translation:'position',rotation:'quaternion',scale:'scale'}[target.path];
    const Track=key==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
    return new Track(name+'.'+key,floats(data.input),floats(data.output));
  });
  return new T.AnimationClip(a.name,-1,tracks);
});
const reaction=createReaction(scene,animations);
const hips=scene.getObjectByName('Hips'),weapon=scene.getObjectByName('Presentation');
hips.position.set(.02,.91,0);
const initial=hips.position.clone();
for(const [name,bone] of [['Head','Head'],['Body','Spine'],['LegL','ShinL'],['LegR','ShinR']]) {
  const q=scene.getObjectByName(bone).quaternion;
  const start=q.clone();
  reaction.play('Hit'+name);
  reaction.update(.1);
  reaction.apply();
  assert.ok(q.angleTo(start)>.12);
  reaction.restore();
  assert.ok(q.equals(start) && hips.position.equals(initial));
  reaction.update(.33);
  reaction.apply();
  assert.ok(q.equals(start));
}
for(const [name,[x,z]] of Object.entries(directions)) {
  reaction.play('HitBody',name);
  reaction.update(1.5);
  assert.ok(!weapon.visible && hips.position.y<.25);
  assert.ok(hips.position.x*x+hips.position.z*z<-.4);
  reaction.reset();
  assert.ok(weapon.visible && hips.position.equals(initial));
}
const pool=new T.Scene(),sparks=createSparks(pool),mesh=pool.children[0];
assert.equal(mesh.material.color.getHex(),0xffffff);
for(const [zone,count] of [['head',17],['body',7],['legs',5]]) {
  sparks.burst(new T.Vector3(),zone,0);
  sparks.update(.08);
  assert.equal(mesh.count,count);
  sparks.update(.15);
  assert.equal(mesh.count,zone==='head'?count:0);
  sparks.update(.12);
  assert.equal(mesh.count,0);
}
console.log('Scout hit overlays, directional falls, respawn and white bursts passed');
