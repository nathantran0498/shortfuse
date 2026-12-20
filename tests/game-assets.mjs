import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadModel,modelURL} from '../game-assets.js';

const bytes=readFileSync(new URL('../models/Hands.glb',import.meta.url));
const current=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
// Grip and support hand are skinned. The rigid weapon still uses its own bounds.
const meshes=current.nodes.filter(n=>n.mesh!==undefined).map(n=>({
  isSkinnedMesh:n.skin!==undefined,frustumCulled:true
}));
current.scene={traverse:visit=>meshes.forEach(visit)};
const stale={animations:current.animations.filter(clip=>clip.name!=='Draw')};
const renderer={capabilities:{isWebGL2:true}};
const requests=[];
const loader={async loadAsync(url) {
  requests.push(url);
  return requests.length===1 ? stale : current;
}};
assert.equal(await loadModel(loader,renderer,'Hands'),current);
assert.equal(meshes.filter(m=>m.isSkinnedMesh).length,2);
for(const mesh of meshes) assert.equal(mesh.frustumCulled,!mesh.isSkinnedMesh);
assert.equal(requests.length,2);
assert.equal(requests[0],modelURL('Hands'));
assert.match(requests[0],/Hands\.glb\?v=.+/);
assert.notEqual(requests[0],requests[1]);

let attempts=0;
const missing={async loadAsync() {
  attempts++;
  throw Object.assign(new Error('Not Found'),{response:{status:404}});
}};
await assert.rejects(loadModel(missing,renderer,'Scout'),/Scout\.glb.*404/);
assert.equal(attempts,2);
console.log('Hand visibility, stale animation and missing model checks passed');
