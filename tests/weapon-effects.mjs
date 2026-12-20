import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {bladePath,indexSurfaces,projectMark} from '../surface-marks.js';
import {cues,synthesize} from '../weapon-audio.js';

const bytes=readFileSync(new URL('../models/Hands.glb',import.meta.url));
const end=20+bytes.readUInt32LE(12);
const model=JSON.parse(bytes.toString('utf8',20,end));
const clip=name=>model.animations.find(a=>a.name===name);
const effects=new Set(['wall','ground','cut']);
for(const [name,markers] of Object.entries(cues)) {
  const duration=Math.max(...clip(name).samplers.map(s=>model.accessors[s.input].max[0]));
  let last=-1;
  for(const [time,effect] of markers) {
    assert(time>last && time<duration,name);
    last=time;
    effects.add(effect);
  }
}
for(const name of effects) {
  const signal=synthesize(name);
  assert(signal.every(v=>Math.abs(v)<=1),name);
  assert(signal.some(v=>Math.abs(v)>.04),name);
}
assert(synthesize('rifle').length>synthesize('pistol').length);
assert.notDeepEqual(synthesize('ground'),synthesize('wall'));

function floats(index) {
  const accessor=model.accessors[index],view=model.bufferViews[accessor.bufferView];
  return new Float32Array(bytes.buffer,bytes.byteOffset+end+8+(view.byteOffset||0)+(accessor.byteOffset||0),
    accessor.count*({SCALAR:1,VEC3:3,VEC4:4}[accessor.type]));
}
const slash=clip('Slash');
const tracks=slash.channels.filter(c=>model.nodes[c.target.node].name==='Dagger')
  .filter(c=>c.target.path!=='scale').map(({target,sampler})=>{
    const {input,output}=slash.samplers[sampler];
    return target.path==='translation'
      ?new T.VectorKeyframeTrack('Dagger.position',floats(input),floats(output))
      :new T.QuaternionKeyframeTrack('Dagger.quaternion',floats(input),floats(output));
  });
const path=bladePath([{name:'Slash',tracks}]);
assert(path[0].x>path.at(-1).x && path[0].y>path.at(-1).y);
assert(path[0].distanceTo(path.at(-1))>.65);

// Two raised panels separated by a gap and an unrelated wall behind them.
const panels=new T.Group();
for(const [x,z] of [[-.2,0],[.2,.02],[0,-.55]]) {
  const mesh=new T.Mesh(new T.PlaneGeometry(.34,.7));
  mesh.position.set(x,0,z);
  panels.add(mesh);
}
const nearby=indexSurfaces(panels);
const hit={object:panels.children[0],face:{normal:new T.Vector3(0,0,1)},point:new T.Vector3(-.04,0,0)};
const geo=projectMark(hit,new T.Vector3(1,0,0),.81,0,nearby);
const {position,uv}=geo.attributes;
assert(position.count>0);
assert(uv.array.every(n=>n>=-1e-6 && n<=1.000001));
const sides=new Set();
for(let i=0;i<position.count;i++) {
  assert(position.getZ(i)>=0 && Math.abs(position.getX(i))>.029);
  sides.add(Math.sign(position.getX(i)));
}
assert.equal(sides.size,2);
console.log('Weapon audio cues, blade direction and clipping across panels passed');
