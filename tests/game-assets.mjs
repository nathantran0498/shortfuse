import assert from 'node:assert/strict';
import test from 'node:test';
import {heroes} from '../agents.js';
import {agentCard,agentIcon} from '../avatars.js';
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

test('Scout body and shared weapon driver resolve to different assets',()=>{
  assert.match(modelURL('Scout'),/ScoutNative\.glb\?v=.+/);
  assert.match(modelURL('ScoutControl'),/Scout\.glb\?v=.+/);
});

let attempts=0;
const missing={async loadAsync() {
  attempts++;
  throw Object.assign(new Error('Not Found'),{response:{status:404}});
}};
await assert.rejects(loadModel(missing,renderer,'Scout'),/Scout\.glb.*404/);
assert.equal(attempts,2);
console.log('Hand visibility, stale animation and missing model checks passed');

test('Every agent has a full portrait, a transparent head icon and a rigged body',()=>{
  const asset=path=>readFileSync(new URL('../'+path,import.meta.url));
  const body=asset('models/Outfits.glb');
  const outfits=JSON.parse(body.toString('utf8',20,20+body.readUInt32LE(12)));
  for(const hero of heroes) {
    if(!['Scout','Coda','Vitra'].includes(hero)) assert(outfits.nodes.some(n=>n.name===hero && outfits.skins[n.skin]?.joints.length===(hero==='Amore'?67:61)),hero);
    const card=asset(agentCard(hero)),icon=asset(agentIcon(hero));
    assert.equal(card.toString('ascii',8,12),'WEBP');
    assert.equal(icon.toString('ascii',8,16),'WEBPVP8X');
    assert(icon[20]&0x10,hero+' icon needs an alpha channel');
    assert.equal(icon.readUIntLE(27,3)+1,224,hero);
  }
});

for(const hero of heroes) test(hero+' uses embedded textures and skinned UV charts on the character model',()=>{
  const bytes=readFileSync(new URL('../models/'+(hero==='Scout'?'ScoutNative':hero)+'.glb',import.meta.url));
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const body=gltf.nodes.find(n=>n.name===hero);
  assert.equal(gltf.skins[body.skin].joints.length,['Dune','Miro'].includes(hero)?84:hero==='Amore'?85:78);
  const charts=gltf.meshes[body.mesh].primitives;
  assert(charts.length>0);
  for(const {attributes,material} of charts) {
    const base=gltf.materials[material].pbrMetallicRoughness.baseColorTexture;
    const image=gltf.images[gltf.textures[base.index].source];
    assert(gltf.bufferViews[image.bufferView].byteLength>0);
    for(const key of ['TEXCOORD_0','NORMAL','JOINTS_0','WEIGHTS_0']) {
      assert.equal(gltf.accessors[attributes[key]].count,gltf.accessors[attributes.POSITION].count);
    }
  }
});

test('Speare facial and hair triangles have non-collapsed UVs',()=>{
  const data=readFileSync(new URL('../models/Outfits.glb',import.meta.url));
  const end=20+data.readUInt32LE(12);
  const doc=JSON.parse(data.toString('utf8',20,end));
  const mesh=doc.meshes[doc.nodes.find(n=>n.name==='Speare').mesh];
  const face=mesh.primitives.find(p=>doc.materials[p.material].name==='Speare Visage');
  assert(face);
  function values(id,components) {
    const a=doc.accessors[id],view=doc.bufferViews[a.bufferView];
    const Type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
    const start=data.byteOffset+end+8+(view.byteOffset??0)+(a.byteOffset??0);
    return new Type(data.buffer,start,a.count*components);
  }
  const uv=values(face.attributes.TEXCOORD_0,2),idx=values(face.indices,1);
  for(let i=0;i<idx.length;i+=3) {
    const a=2*idx[i],b=2*idx[i+1],c=2*idx[i+2];
    const area=(uv[b]-uv[a])*(uv[c+1]-uv[a+1])-(uv[b+1]-uv[a+1])*(uv[c]-uv[a]);
    assert(Math.abs(area)>1e-10,'No usable texture area on face triangle '+i/3);
  }
});
