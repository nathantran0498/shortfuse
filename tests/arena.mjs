// Run with Node 22+ from the project root.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArena, distance} from '../src/maps/arena.js';

function metadata(name) {
  const bytes=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  return JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
}

const port=metadata('Port').nodes.find(n=>n.name==='Port').extras;
const arena=createArena(port);
const corner={x:4,z:4};
assert(!arena.open(corner,{x:-4,z:-4}));
assert(arena.open(corner,{x:4,z:-4}));
for(const [x,z,w,d,h] of port.walls) {
  assert(!arena.clear(x,z));
  assert(port.walls.some(([a,b,c,e,f])=>a===-x&&b===-z&&c===w&&e===d&&f===h));
}
for(let i=0;i<3;i++) {
  const spawn=arena.spawn(0,i);
  assert(arena.clear(spawn.x,spawn.z));
  assert.deepEqual(arena.spawn(1,i),{x:-spawn.x,z:-spawn.z});
  for(let j=0;j<3;j++) {
    const dest=arena.spawn(1,j);
    let p=spawn;
    for(let k=0;k<30&&distance(p,dest)>.001;k++) {
      const next=arena.next(p,dest);
      assert(next && arena.open(p,next,.33));
      p=next;
    }
    assert(distance(p,dest)<.001);
  }
}

const body=metadata('WeaponDriver'),hands=metadata('Hands');
assert.equal(body.skins[0].joints.length,61);
for(const asset of [body,hands]) {
  for(const weapon of ['AK47','AKMagazine','USP','Dagger']) assert(asset.nodes.some(n=>n.name===weapon));
  // Both magazines share one mesh. Its bend extends toward the muzzle
  // from the centered socket, so its Z extent must be greater on that side.
  const mag=asset.nodes.find(n=>n.name==='AKMagazine');
  const fresh=asset.nodes.find(n=>n.name==='AKFreshMagazine');
  const muzzle=asset.nodes.find(n=>n.name==='AKFlash');
  assert.equal(fresh.mesh,mag.mesh);
  // GLTFLoader groups multi-primitive meshes. fitWeapon hides these children
  // when it mounts a different magazine on either animated socket.
  assert(asset.meshes[mag.mesh].primitives.length>1, "AK magazine must be a replaceable group");
  const bounds=asset.meshes[mag.mesh].primitives.map(p=>asset.accessors[p.attributes.POSITION]);
  const centerZ=(Math.min(...bounds.map(b=>b.min[2]))+Math.max(...bounds.map(b=>b.max[2])))/2;
  assert(centerZ*(muzzle.translation[2]-mag.translation[2])>0,'AK magazine curves away from muzzle');
  for(const clip of ['AKHold','AKDraw','AKFire','AKReload','Draw','Fire','Reload','KnifeDraw','KnifeHold','Slash','Stab']) {
    const action=asset.animations.find(a=>a.name===clip);
    assert(action?.channels.length>0);
    const duration=Math.max(...action.samplers.map(s=>asset.accessors[s.input].max[0]));
    if(clip==='Slash') assert(Math.abs(duration-.45)<1e-5);
    if(clip==='Stab') assert(Math.abs(duration-.90)<1e-5);
  }
}
console.log('Port symmetry, navigation, weapon driver and weapon clips passed');
